/*
 * SaaSolution Media Network — browser signage player (v1).
 * Runs full-screen in any modern browser/WebView (Android TV, kiosk Chrome/Edge, signage PCs, Raspberry Pi Chromium).
 *
 *   PAIR     Open  …/media-network-player/index.html#token=<device token>&key=<manifest key>  once (the Admin console
 *            "Pair screen" button produces this link and a QR code). The credentials move to localStorage and are removed
 *            from the address bar; they are never sent anywhere except as the Bearer token to this site's API.
 *   SYNC     Every minute: fetch the signed manifest, VERIFY its signature, store it, and download any new media into the
 *            Cache API. A manifest that fails verification is ignored and the previous one keeps governing.
 *   PLAY     Only items that are valid now, inside their hour windows, not revoked, fully cached, and inside the lease.
 *            Offline? Keep playing the stored manifest — until the lease or the campaign ends, whichever is first.
 *   PROVE    Each fully completed item is queued as a verified playback and uploaded in batches, with retry/backoff.
 *   CLOCK    All decisions use server time (manifest.generatedAt) so a wrong device clock cannot extend a lease.
 * Add ?debug to the URL for an on-screen status line. Add #reset to forget the pairing.
 */
import { PLAYER_VERSION, absoluteUrl, batches, clockOffset, createScheduler, isPlayable, playableItems, pruneQueue, slotMs, verifyManifest } from './core.js';

const NS = 'mnp.';
const store = {
  get(k, d = null) { try { const v = localStorage.getItem(NS + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
  del(k) { try { localStorage.removeItem(NS + k); } catch { /* ignore */ } },
};
const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const API = `${location.origin}/api/media-network`;
const CACHE = 'mn-media-v1';
const startedAt = Date.now();

if (new URLSearchParams(location.search).has('debug')) document.body.classList.add('debug');
const debug = (m) => { const el = $('debug'); if (el) el.textContent = `${PLAYER_VERSION} · ${m}`; };

/* ---------------- pairing ---------------- */
function readPairing() {
  const params = new URLSearchParams(location.hash.replace(/^#/, ''));
  if (params.has('reset')) { for (const k of ['token', 'key', 'manifest', 'queue', 'offset']) store.del(k); caches.delete(CACHE); }
  if (params.get('token') && params.get('key')) {
    if (store.get('token') !== params.get('token') || store.get('key') !== params.get('key')) {
      for (const field of ['manifest','queue','offset','lastServerTime']) store.del(field);
    }
    store.set('token', params.get('token'));
    store.set('key', params.get('key'));
  }
  if (location.hash) history.replaceState(null, '', location.pathname + location.search); // credentials never stay in the address bar
}
readPairing();

function notice(text) { $('notice-text').textContent = text; $('notice').style.display = text ? 'grid' : 'none'; $('stage').style.display = text ? 'none' : 'grid'; }

/* ---------------- state ---------------- */
let envelope = null; // Restore only after verification with the current device key.
let offset = store.get('offset', 0);       // server time − device time (ms)
let cached = new Set();
let queue = store.get('queue', []);
const scheduler = createScheduler();
let serverAnchor = Date.now() + offset;
let elapsedAnchor = performance.now();
const nowMs = () => Math.max(Date.now() + offset, serverAnchor + performance.now() - elapsedAnchor);

async function matchesDigest(blob, expected) {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('') === expected;
}

/* ---------------- media cache ---------------- */
const keyReq = (creativeId) => new Request(`${location.origin}/__mn-media/${creativeId}`);

async function refreshCacheIndex() {
  const cache = await caches.open(CACHE);
  cached = new Set((await cache.keys()).map((r) => new URL(r.url).pathname.split('/').pop()));
}

async function syncMedia(manifest) {
  const cache = await caches.open(CACHE);
  const wanted = new Map();
  for (const item of manifest.items) wanted.set(item.creativeId, item);
  for (const req of await cache.keys()) { if (!wanted.has(new URL(req.url).pathname.split('/').pop())) await cache.delete(req); }
  const digests = new Map();
  for (const [id, item] of wanted) {
    try {
      const existing = await cache.match(keyReq(id));
      if (existing && (!item.sha256 || await matchesDigest(await existing.blob(),item.sha256))) {
        if (item.sha256) digests.set(id,item.sha256);
        continue;
      }
      if (existing) await cache.delete(keyReq(id));
      const res = await fetch(absoluteUrl(API, item.mediaPath), { cache: 'no-store', referrerPolicy: 'no-referrer' });
      if (!res.ok) continue;
      if (item.sha256 && !(await matchesDigest(await res.clone().blob(), item.sha256))) continue;
      await cache.put(keyReq(id), res);
      if (item.sha256) digests.set(id,item.sha256);
    } catch { /* retry on the next sync */ }
  }
  await refreshCacheIndex();
  return digests;
}

async function acknowledgeCache(manifest, digests, token) {
  const receipts = (manifest.cacheReceipts ?? []).filter(r => digests.get(r.creative) === r.digest);
  for (const batch of batches(receipts,100)) {
    await fetch(API+'/devices/receipts',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({receipts:batch}),referrerPolicy:'no-referrer'});
  }
}

/* ---------------- sync ---------------- */
let syncDelay = 60_000;
async function sync() {
  const token = store.get('token');
  if (!token) return;
  try {
    const res = await fetch(`${API}/devices/manifest`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (res.status === 401) { debug('credentials rejected — re-pair this screen'); return; }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const env = await res.json();
    if (!(await verifyManifest(env, store.get('key')))) { debug('manifest signature INVALID — ignored'); return; }
    serverAnchor = Date.parse(env.manifest.generatedAt);
    elapsedAnchor = performance.now();
    offset = clockOffset(env.manifest, Date.now());
    store.set('lastServerTime', serverAnchor);
    store.set('offset', offset);
    const digests = await syncMedia(env.manifest);
    envelope = env;
    store.set('manifest', env);
    void acknowledgeCache(env.manifest,digests,token).catch(()=>{}); // Repeat verified cache receipts on the next sync.
    syncDelay = Math.max(15, env.manifest.syncSeconds || 60) * 1000;
    debug(`synced · ${env.manifest.items.length} items · lease until ${env.manifest.leaseExpiresAt}`);
  } catch (e) {
    syncDelay = Math.min(syncDelay * 2, 5 * 60_000); // back off while offline; playback continues from the stored manifest
    debug(`offline (${e.message}) — playing stored manifest`);
  }
}

/* ---------------- proof of play ---------------- */
let flushing = false;
let flushDelay = 30_000;
async function flush() {
  const token = store.get('token');
  if (!token || flushing) return;
  flushing = true;
  try {
    queue = pruneQueue(queue, nowMs());
    for (const batch of batches(queue, 200)) {
      const res = await fetch(`${API}/devices/events`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ plays: batch }), referrerPolicy: 'no-referrer' });
      if (res.status === 401) break; // keep them; credentials may be fixed by re-pairing
      if (res.ok || res.status === 400 || res.status === 413) queue = queue.filter((p) => !batch.includes(p)); // accepted, or malformed: never retry forever
      else throw new Error(`HTTP ${res.status}`);
    }
    store.set('queue', queue);
    flushDelay = 30_000;
  } catch { flushDelay = Math.min(flushDelay * 2, 10 * 60_000); } finally { flushing = false; }
}

/* ---------------- playback ---------------- */
function context() {
  const m = envelope?.manifest;
  return m ? { now: nowMs(), leaseExpiresAt: Date.parse(m.leaseExpiresAt), revoked: new Set(m.revoked), cached } : null;
}

let visibilityRevision = 0;
document.addEventListener('visibilitychange', () => {
  visibilityRevision++;
  if (document.hidden) $('stage').replaceChildren();
});

async function showItem(item) {
  const cache = await caches.open(CACHE);
  const res = await cache.match(keyReq(item.creativeId));
  if (!res) return false;
  const bytes = await res.blob();
  if (item.sha256 && !(await matchesDigest(bytes, item.sha256))) {
    await cache.delete(keyReq(item.creativeId));
    cached.delete(item.creativeId);
    return false;
  }
  const url = URL.createObjectURL(bytes);
  const stage = $('stage');
  const isVideo = item.mime === 'video/mp4';
  const el = document.createElement(isVideo ? 'video' : 'img');
  el.src = url;
  if (isVideo) { el.muted = true; el.playsInline = true; el.autoplay = true; }
  const ready = await new Promise((resolve) => { el.onerror = () => resolve(false); if (isVideo) el.onloadedmetadata = () => resolve(true); else el.onload = () => resolve(true); });
  if (!ready || document.hidden) { URL.revokeObjectURL(url); return false; }
  const visibleSince = visibilityRevision;
  notice('');
  stage.replaceChildren(el);
  const startedMs = nowMs();
  if (isVideo) { try { await el.play(); } catch { URL.revokeObjectURL(url); return false; } }
  const duration = slotMs(item, isVideo ? el.duration : undefined);
  // Wait for the slot, but stop the instant the item stops being playable (lease over, revoked, hours ended).
  const until = Date.now() + duration;
  let completed = true;
  while (Date.now() < until) {
    await sleep(Math.min(500, until - Date.now()));
    const ctx = context();
    if (!ctx || document.hidden || visibleSince !== visibilityRevision || !isPlayable(item, ctx)) {
      completed = false;
      break;
    }
    if (isVideo && el.ended) break;
  }
  stage.replaceChildren();
  URL.revokeObjectURL(url);
  if (completed) {
    queue.push({ placementId: item.placementId, campaignId: item.campaignId, creativeId: item.creativeId, at: new Date(startedMs).toISOString(),
      endedAt:new Date(nowMs()).toISOString(),bookingSlot:item.bookingSlot,mediaHash:item.sha256 });
    queue = pruneQueue(queue, nowMs());
    store.set('queue', queue);
    void flush();
  }
  return completed;
}

async function playLoop() {
  for (;;) {
    if (Date.now() - startedAt > 24 * 3600_000) { location.reload(); return; } // daily refresh keeps long-running kiosks healthy
    const ctx = context();
    const items = !document.hidden && ctx && envelope ? playableItems(envelope.manifest, ctx).filter(item=>!item.bookingSlot ||
      ctx.now+item.slotSeconds*1000<=Date.parse(item.validUntil)) : [];
    const item = scheduler.pick(items);
    if (!item) { $('stage').replaceChildren(); notice(store.get('token') ? '' : 'This screen is not paired yet. In the Media Network admin console choose “Pair screen” and open the link on this device.'); await sleep(envelope?.manifest.items.some(i=>i.bookingSlot)?250:3000); continue; }
    const ok = await showItem(item).catch(() => false);
    if (!ok) await sleep(1000); // never spin on a broken item
  }
}

/* ---------------- housekeeping ---------------- */
async function keepAwake() { try { if ('wakeLock' in navigator) await navigator.wakeLock.request('screen'); } catch { /* optional */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void keepAwake(); });
document.addEventListener('click', () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

(async function main() {
  await refreshCacheIndex();
  const saved = store.get('manifest');
  if (saved && nowMs() >= store.get('lastServerTime',0) && await verifyManifest(saved, store.get('key'))) {
    envelope = saved;
  }
  setInterval(() => { if (envelope) store.set('lastServerTime', nowMs()); }, 30000);
  void keepAwake();
  void playLoop();
  (async () => { for (;;) { await sync(); await flush(); await sleep(syncDelay); } })();
  (async () => { for (;;) { await sleep(flushDelay); await flush(); } })();
})();
