import { runOperations } from '@/lib/media-network/marketplace-operations';
import { audit } from '@/lib/media-network/audit';
import { authenticateJob } from '@/lib/media-network/auth';
import { scanBuffer } from '@/lib/media-network/creatives';
import { mailerReady, sendMail, staffInbox } from '@/lib/media-network/mailer';
import { applyRetention } from '@/lib/media-network/privacy';
import { sweep } from '@/lib/media-network/scheduling';
import { transaction, nowIso } from '@/lib/media-network/store';
import { readStored } from '@/lib/media-network/uploads';
import { fail, json } from '@/lib/media-network/http';

export const runtime = 'nodejs';
export const maxDuration = 60;

const staleMinutes = () => Number(process.env.MEDIA_NETWORK_DEVICE_STALE_MINUTES) || 30;

/**
 * Scheduled job — call every minute from cron (Authorization: Bearer $MEDIA_NETWORK_JOB_SECRET).
 *  1. Re-scan creatives still pending a malware scan.
 *  2. Lifecycle sweep: schedule / activate / pause / expire (idempotent).
 *  3. Retention purge.
 *  4. Device health: alert staff once per 6 h about screens that have stopped syncing.
 * Each step retries up to 3 times; a step that still fails raises an email alert and is reported in the response.
 */
async function withRetry<T>(name: string, fn: () => Promise<T>, failures: string[]): Promise<T | undefined> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { return await fn(); } catch (e) {
      if (attempt === 3) failures.push(`${name}: ${(e as Error).message}`);
      else await new Promise((r) => setTimeout(r, 250 * attempt));
    }
  }
}

export async function POST(request: Request) {
  if (!authenticateJob(request)) return fail('unauthorized', 401);
  const failures: string[] = [];

  const pending = await transaction((tx) => tx.list('creatives', (c) => c.scan === 'pending_scan' || c.scan === 'scan_failed').filter((c) => c.scanAttempts < 10).map((c) => ({ id: c.id, key: c.storageKey })));
  let scanned = 0;
  for (const p of pending) {
    await withRetry(`scan ${p.id}`, async () => {
      const result = await scanBuffer(await readStored(p.key));
      if (result === 'pending_scan') return; // scanner not configured: stays pending, fails closed
      await transaction((tx) => { const c = tx.get('creatives', p.id); if (c) { tx.put('creatives', { ...c, scan: result, scanAttempts: c.scanAttempts + 1, updatedAt: nowIso() }); audit(tx, { id: 'scanner', role: 'system' }, 'creative.scanned', p.id, { result }); } });
      scanned++;
    }, failures);
  }

  const lifecycle = await withRetry('lifecycle', () => transaction((tx) => sweep(tx)), failures);
  const retention = await withRetry('retention', () => transaction((tx) => applyRetention(tx)), failures);

  const offline = await withRetry('health', () => transaction((tx) => {
    const cutoff = Date.now() - staleMinutes() * 60_000;
    const out: string[] = [];
    for (const s of tx.list('screens', (x) => (x.status === 'available' || x.status === 'pilot') && Boolean(x.lastSeenAt) && Date.parse(x.lastSeenAt!) < cutoff)) {
      const recent = tx.list('audit', (a) => a.action === 'device.offline' && a.target === s.id).sort((a, b) => b.seq - a.seq)[0];
      if (recent && Date.now() - Date.parse(recent.at) < 6 * 3600_000) continue;
      audit(tx, { id: 'monitor', role: 'system' }, 'device.offline', s.id, { lastSeenAt: s.lastSeenAt });
      out.push(s.name);
    }
    return out;
  }), failures);

  const marketplace = await withRetry('marketplace', () => runOperations(), failures);

  if ((offline?.length || failures.length) && mailerReady()) {
    try { await sendMail({ to: staffInbox(), subject: `[Media Network] ${failures.length ? 'Job failure' : 'Screens offline'}`, text: `Offline screens: ${offline?.join(', ') || 'none'}\nFailures: ${failures.join(' | ') || 'none'}` }); } catch { /* alert delivery is best-effort */ }
  }
  return json({ ok: failures.length === 0, scanned, lifecycle, retention, offline, marketplace, failures }, failures.length ? 500 : 200);
}
