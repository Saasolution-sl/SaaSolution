import { rateLimited, signToken, clientAddress } from '@/lib/media-network/security';
import { placementBlockers } from '@/lib/media-network/inventory';
import { read } from '@/lib/media-network/store';
import { corsFor, originAllowed, withinShowingHours } from '@/lib/media-network/web';
import { fail, json } from '@/lib/media-network/http';

export const runtime = 'nodejs';

/**
 * Website placement delivery (used by /embed/v1.js). The response carries the creative, a mandatory "Sponsored" label and
 * short-lived signed tokens for the impression/click beacons (so counts cannot be inflated by guessing ids). No cookies, no
 * identifiers, no IP storage. Only the placement's REGISTERED domain may request it, and only inside the placement's
 * opening hours and the advertiser's preferred hours.
 */
export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: corsFor(request.headers.get('origin')) });
}

export async function GET(request: Request) {
  if (rateLimited(`mn-serve:${clientAddress(request)}`, 300, 60_000)) return fail('rateLimit', 429);
  const origin = request.headers.get('origin');
  const placementId = new URL(request.url).searchParams.get('placement') ?? '';
  const result = await read((tx) => {
    const p = tx.get('placements', placementId);
    const screen = p && tx.get('screens', p.screenId);
    if (!p || !screen || screen.kind !== 'website') return null;
    if (!originAllowed(screen.domain, origin)) return 'origin' as const;
    if (placementBlockers(tx, p).length > 0) return null;
    const now = new Date();
    const at=now.toISOString();
    const campaigns = tx.list('campaigns', (c) => c.status === 'active' && c.paymentVerified && c.quoteAccepted &&
      !!c.startUtc && !!c.endUtc && c.startUtc<=at && at<c.endUtc && c.placementIds.includes(p.id) && withinShowingHours(c, p, now)).sort((a, b) => b.priority - a.priority);
    const pick = campaigns[Math.floor(Date.now() / 60_000) % Math.max(1, campaigns.length)]; // simple rotation, one step per minute
    const creative = pick?.creativeIds.map((id) => tx.get('creatives', id)).find((c) => c && c.mime.startsWith('image/') && c.scan === 'clean' && c.review === 'approved');
    if (!pick || !creative) return null;
    return { campaign: pick, creative, placement: p };
  });
  const headers = corsFor(origin);
  if (result === 'origin') return fail('origin', 403);
  if (!result) return json({ ad: null }, 200, headers);
  const exp = Date.now() + 15 * 60_000;
  const subject = `${result.placement.id}|${result.campaign.id}`;
  return json({
    ad: {
      sponsoredLabel: { en: 'Sponsored', es: 'Patrocinado' },
      advertiser: result.campaign.data.company?.name ?? '',
      creativeUrl: `/api/media-network/media/${result.creative.id}?sig=${encodeURIComponent(signToken('media', result.creative.id, exp))}`,
      width: result.creative.width, height: result.creative.height,
      destinationUrl: result.campaign.data.destinationUrl ?? null,
      campaignId: result.campaign.id, placementId: result.placement.id,
      impressionToken: signToken('imp', subject, exp), clickToken: signToken('clk', subject, exp),
    },
  }, 200, headers);
}
