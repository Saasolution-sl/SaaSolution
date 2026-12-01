import { audit } from '@/lib/media-network/audit';
import { buildManifest } from '@/lib/media-network/scheduling';
import { rateLimited, safeEqual, sha256 } from '@/lib/media-network/security';
import { clientAddress } from '@/lib/media-network/security';
import { nowIso, transaction } from '@/lib/media-network/store';
import { fail, json } from '@/lib/media-network/http';

export const runtime = 'nodejs';

/**
 * Player sync endpoint (Android TV / browser signage). Authenticated by a per-screen device token (stored hashed).
 * Returns a signed manifest with a lease: the player must stop playing anything at leaseExpiresAt if it cannot re-sync.
 */
export async function GET(request: Request) {
  if (rateLimited(`mn-dev:${clientAddress(request)}`, 240, 15 * 60_000)) return fail('rateLimit', 429);
  const token = /^Bearer (.{20,100})$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return fail('unauthorized', 401);
  const hash = sha256(token);
  const out = await transaction((tx) => {
    const screen = tx.list('screens', (s) => Boolean(s.deviceTokenHash) && safeEqual(s.deviceTokenHash!, hash))[0];
    if (!screen) return null;
    const previous = screen.lastSeenAt;
    tx.put('screens', { ...screen, lastSeenAt: nowIso() });
    if (previous && Date.now() - Date.parse(previous) > 6 * 3600_000) audit(tx, { id: screen.id, role: 'device' }, 'device.back_online', screen.id);
    return buildManifest(tx, screen.id);
  });
  return out ? json(out) : fail('unauthorized', 401);
}
