/*
 * SaaSolution Media Network player — core rules (pure, no DOM, no network).
 * Runs in browsers (ES module) and in Node (unit tests). Everything a screen must DECIDE lives here:
 *   - is the manifest authentic?            verifyManifest
 *   - may this item be shown right now?     isPlayable
 *   - which item is next?                   createScheduler (smooth weighted round-robin, weight × priority)
 *   - which proof-of-play records to keep?  pruneQueue / batches
 * The offline rule of the whole network is implemented in isPlayable:
 *   play an item only while  now < min(item.validUntil, manifest.leaseExpiresAt),
 *   never play anything listed in `revoked`, and only inside the configured hour windows.
 */
export const PLAYER_VERSION = '1.0.0';

const toMinutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/** Local weekday (0 = Sunday), hour and minute of `ms` in IANA zone `tz`. */
function localParts(ms, tz) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', weekday: 'short' });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), minute: Number(p.hour) * 60 + Number(p.minute) };
}

/** Same semantics as the server (lib/media-network/time.ts): windows may wrap midnight; an empty list means "always". */
export function inHourWindows(at, tz, windows) {
  if (!windows || windows.length === 0) return true;
  const { wd, minute } = localParts(+at, tz);
  return windows.some((w) => {
    const s = toMinutes(w.start);
    const e = toMinutes(w.end);
    const dayOk = (d) => !w.days || w.days.length === 0 || w.days.includes(d);
    if (s === e) return dayOk(wd);
    if (s < e) return dayOk(wd) && minute >= s && minute < e;
    return (minute >= s && dayOk(wd)) || (minute < e && dayOk((wd + 6) % 7));
  });
}

/* ---------------- authenticity ---------------- */
const b64url = (bytes) => {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export async function hmacBase64Url(key, text, subtle = globalThis.crypto.subtle) {
  const k = await subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await subtle.sign('HMAC', k, new TextEncoder().encode(text)));
}

/** The server signs JSON.stringify(manifest) with this screen's key. A manifest that fails this check must be ignored. */
export async function verifyManifest(envelope, key, subtle) {
  if (!envelope || !envelope.manifest || typeof envelope.signature !== 'string' || !key) return false;
  const expected = await hmacBase64Url(key, JSON.stringify(envelope.manifest), subtle);
  if (expected.length !== envelope.signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ envelope.signature.charCodeAt(i);
  return diff === 0;
}

/** Server time minus local time, from the manifest. Applied to every decision so a wrong device clock cannot extend a lease. */
export const clockOffset = (manifest, localNow) => (Number.isFinite(Date.parse(manifest.generatedAt)) ? Date.parse(manifest.generatedAt) - localNow : 0);

/* ---------------- what may be shown ---------------- */
/** ctx: { now (ms, already corrected by clockOffset), leaseExpiresAt (ms), revoked: Set<string>, cached?: Set<string> } */
export function isPlayable(item, ctx) {
  if (ctx.revoked.has(item.campaignId)) return false;
  const from = Date.parse(item.validFrom);
  const until = Math.min(Date.parse(item.validUntil),ctx.leaseExpiresAt);
  if (!Number.isFinite(ctx.now) || !(from <= ctx.now && ctx.now < until)) return false;
  if (ctx.cached && !ctx.cached.has(item.creativeId)) return false; // never stream-and-hope: only what is safely stored
  if (!inHourWindows(ctx.now, item.timeZone, item.hours)) return false;
  return item.mime === 'video/mp4' || item.mime.startsWith('image/');
}

export const playableItems = (manifest, ctx) => manifest.items.filter((i) => isPlayable(i, ctx));

/* ---------------- rotation ---------------- */
/** Priority and frequency both raise an item's share of airtime; nothing is starved. */
export const effectiveWeight = (item) => Math.max(1, item.weight || 1) * Math.max(1, item.priority || 1);
const keyOf = (item) => `${item.campaignId}:${item.creativeId}`;

/** Smooth weighted round-robin: deterministic, exactly proportional over time, and evenly spread (a heavy item is interleaved, not bunched). */
export function createScheduler() {
  const current = new Map();
  return {
    pick(items) {
      if (items.length === 0) return null;
      const keys = new Set(items.map(keyOf));
      for (const k of [...current.keys()]) if (!keys.has(k)) current.delete(k);
      let total = 0;
      for (const it of items) { const w = effectiveWeight(it); total += w; current.set(keyOf(it), (current.get(keyOf(it)) ?? 0) + w); }
      const chosen = items.reduce((best, it) => (current.get(keyOf(it)) > current.get(keyOf(best)) ? it : best));
      current.set(keyOf(chosen), current.get(keyOf(chosen)) - total);
      return chosen;
    },
  };
}

/** How long to show an item: videos run to their natural end (capped), stills use the manifest's share of the loop. */
export const slotMs = (item, videoDurationSec) => (item.mime === 'video/mp4' && videoDurationSec > 0 ? Math.min(videoDurationSec, 120) * 1000 : Math.max(5, item.slotSeconds || 10) * 1000);

/* ---------------- proof-of-play queue ---------------- */
export const MAX_PLAY_AGE_MS = 6.5 * 24 * 3600_000; // the server rejects plays older than 7 days
export const MAX_QUEUE = 5000;

/** Drops plays the server would refuse anyway and keeps the newest MAX_QUEUE. `now` is device time corrected by clockOffset. */
export function pruneQueue(queue, now) {
  return queue.filter((p) => now - Date.parse(p.at) < MAX_PLAY_AGE_MS && Date.parse(p.at) <= now + 60_000).slice(-MAX_QUEUE);
}
export function batches(queue, size = 200) {
  const out = [];
  for (let i = 0; i < queue.length; i += size) out.push(queue.slice(i, i + size));
  return out;
}

export const absoluteUrl = (base, path) => new URL(path, base).toString();
