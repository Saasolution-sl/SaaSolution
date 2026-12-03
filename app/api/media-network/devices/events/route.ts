import { z } from 'zod';
import { rateLimited, safeEqual, sha256, clientAddress } from '@/lib/media-network/security';
import { transaction } from '@/lib/media-network/store';
import { recordPlay } from '@/lib/media-network/playback-events';
import { fail, json, readJson } from '@/lib/media-network/http';

export const runtime = 'nodejs';

const schema = z.object({ plays: z.array(z.object({ placementId: z.string().max(60), campaignId: z.string().max(60), creativeId: z.string().max(60).optional(),
  at:z.string().datetime(),endedAt:z.string().datetime().optional(),bookingSlot:z.string().datetime().optional(),mediaHash:z.string().regex(/^[a-f0-9]{64}$/).optional() })).max(200) });

/**
 * Proof-of-play. Only devices that can really report playback should call this (see adapter capabilities). Each accepted
 * event is a VERIFIED PLAYBACK: it must come from the screen's own placement, for a campaign that was assigned to it,
 * inside that campaign's window. Anything else is dropped and counted as rejected.
 */
export async function POST(request: Request) {
  if (rateLimited(`mn-play:${clientAddress(request)}`, 120, 15 * 60_000)) return fail('rateLimit', 429);
  const token = /^Bearer (.{20,100})$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return fail('unauthorized', 401);
  const body = await readJson(request, schema, 256 * 1024);
  if (!body.ok) return body.response;
  const hash = sha256(token);
  const out = await transaction((tx) => {
    const screen = tx.list('screens', (s) => Boolean(s.deviceTokenHash) && safeEqual(s.deviceTokenHash!, hash))[0];
    if (!screen) return null;
    let accepted = 0;
    let rejected = 0;
    const now = Date.now();
    for (const p of body.data.plays) {
      if(recordPlay(tx,screen,p,now)) accepted++;
      else rejected++;
    }
    return { accepted, rejected };
  });
  return out ? json(out) : fail('unauthorized', 401);
}
