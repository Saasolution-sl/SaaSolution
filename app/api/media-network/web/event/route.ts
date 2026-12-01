import { z } from 'zod';
import { clientAddress, rateLimited, verifyToken } from '@/lib/media-network/security';
import { base, nowIso, read, transaction } from '@/lib/media-network/store';
import { corsFor, originAllowed } from '@/lib/media-network/web';
import { fail, json, readJson } from '@/lib/media-network/http';

export const runtime = 'nodejs';

const schema = z.object({ kind: z.enum(['impression', 'click']), placementId: z.string().max(60), campaignId: z.string().max(60), token: z.string().max(200) });

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: corsFor(request.headers.get('origin')) });
}

/**
 * Impression / click beacon. Counted only with a valid signed token from /web/serve, only from the placement's registered
 * domain, and one token → one event. Stores no IP, cookie or user identifier. The embed sends the JSON as text/plain so the
 * browser makes a simple cross-site request (no preflight).
 */
export async function POST(request: Request) {
  if (rateLimited(`mn-evt:${clientAddress(request)}`, 120, 60_000)) return fail('rateLimit', 429);
  const origin = request.headers.get('origin');
  const headers = corsFor(origin);
  const body = await readJson(request, schema, 4 * 1024);
  if (!body.ok) return body.response;
  const d = body.data;
  const purpose = d.kind === 'impression' ? 'imp' : 'clk';
  if (!verifyToken(purpose, `${d.placementId}|${d.campaignId}`, d.token)) return fail('forbidden', 403);
  const domain = await read((tx) => { const p = tx.get('placements', d.placementId); return p ? tx.get('screens', p.screenId)?.domain : undefined; });
  if (!originAllowed(domain, origin)) return fail('origin', 403);
  const counted = await transaction((tx) => {
    const marker = `tok_${d.token.replace(/[^\w]/g, '').slice(-24)}_${purpose}`;
    if (tx.get('events', marker)) return false; // replay
    const campaign = tx.get('campaigns', d.campaignId);
    if (!campaign || campaign.status !== 'active' || !campaign.placementIds.includes(d.placementId)) return false;
    tx.put('events', { ...base(campaign.tenantId, marker), kind: d.kind === 'impression' ? 'measured_impression' : 'click', placementId: d.placementId, campaignId: d.campaignId, at: nowIso() });
    return true;
  });
  return json({ counted }, 200, headers);
}
