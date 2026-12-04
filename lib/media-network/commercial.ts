import { channelAction, type ChannelKey, type CommercialModel } from './types.ts';
import type { Campaign, CampaignData, Quote, RateCard } from './records.ts';
import { channelStatus } from './inventory.ts';
import { audit, type Actor } from './audit.ts';
import { base, nowIso, type Tx } from './store.ts';
import { newId } from './security.ts';

/**
 * Commercial logic. NO prices or revenue percentages live in code: they are RateCard records that
 * administrators create. If a campaign cannot be priced from them, it becomes a quotation request.
 */
export type Estimate = { priced: boolean; lines: Quote['lines']; currency?: string; totalCents: number; reasons: string[] };

/** Models whose cost cannot be known until delivery, so they can only be quoted by a person. */
const needsHumanQuote: CommercialModel[] = ['cpm', 'cost_per_verified_playback', 'share_of_time', 'revenue_share', 'managed_private_network', 'custom_quotation'];

const days = (a: string, b: string) => Math.max(1, Math.ceil((Date.parse(b) - Date.parse(a)) / 86_400_000));

function pickRateCard(tx: Tx, placementId: string, channel: ChannelKey): RateCard | undefined {
  const cards = tx.list('rateCards');
  return cards.find((r) => r.placementId === placementId) ?? cards.find((r) => !r.placementId && r.channelKey === channel);
}

export function unitsFor(model: CommercialModel, startUtc: string, endUtc: string): number | null {
  const d = days(startUtc, endUtc);
  if (model === 'fixed_campaign' || model === 'fixed_placement_rental') return 1;
  if (model === 'daily') return d;
  if (model === 'weekly') return Math.ceil(d / 7);
  if (model === 'monthly') return Math.ceil(d / 30);
  return null;
}

/** An INDICATIVE estimate. It is a draft: a person must still issue and the advertiser must accept a quotation. */
export function estimate(tx: Tx, campaign: Campaign): Estimate {
  const reasons: string[] = [];
  const lines: Quote['lines'] = [];
  let currency: string | undefined;
  if (!campaign.startUtc || !campaign.endUtc) return { priced: false, lines, totalCents: 0, reasons: ['No campaign window.'] };
  if (campaign.placementIds.length === 0) reasons.push('No specific placements are available for the chosen channels and city yet.');
  for (const pid of campaign.placementIds) {
    const p = tx.get('placements', pid);
    if (!p) continue;
    const card = pickRateCard(tx, pid, p.channelKey);
    if (!card) { reasons.push(`No rate card for ${p.name}.`); continue; }
    if (needsHumanQuote.includes(card.model)) { reasons.push(`${p.name}: ${card.model} pricing requires a custom quotation.`); continue; }
    const quantity = unitsFor(card.model, campaign.startUtc, campaign.endUtc)!;
    if (currency && currency !== card.currency) { reasons.push('Rate cards use different currencies.'); continue; }
    currency = card.currency;
    lines.push({ placementId: pid, description: `${p.name} (${card.model})`, model: card.model, quantity, unitCents: card.amountCents, totalCents: quantity * card.amountCents });
  }
  return { priced: reasons.length === 0 && lines.length > 0, lines, currency, totalCents: lines.reduce((s, l) => s + l.totalCents, 0), reasons };
}

/** Decides what kind of request a campaign is, from live channel status + pricing — never a confirmed booking. */
export function classifySubmission(tx: Tx, campaign: Campaign, channels: ChannelKey[]): { kind: 'booking_request' | 'quotation_request'; reasons: string[] } {
  const reasons: string[] = [];
  for (const ch of channels) {
    const action = channelAction(channelStatus(tx, ch));
    if (action === 'none' || action === 'interest') reasons.push(`${ch} is not open for campaigns (${channelStatus(tx, ch)}).`);
    else if (action === 'quotation') reasons.push(`${ch} has no onboarded inventory yet; handled as a quotation request.`);
  }
  const est = estimate(tx, campaign);
  if (!est.priced) reasons.push(...est.reasons);
  const blocked = channels.some((ch) => ['none', 'interest'].includes(channelAction(channelStatus(tx, ch))));
  if (blocked) throw new Error('channel_closed');
  return { kind: reasons.length === 0 ? 'booking_request' : 'quotation_request', reasons };
}

export function createQuote(tx: Tx, actor: Actor, campaign: Campaign, input: { lines: Quote['lines']; currency: string; validUntil?: string; note?: string }): Quote {
  const totalCents = input.lines.reduce((s, l) => s + l.totalCents, 0);
  const quote: Quote = { ...base(campaign.tenantId, newId('quo')), campaignId: campaign.id, ownerOrgId: campaign.ownerOrgId, status: 'draft', currency: input.currency, lines: input.lines, totalCents, validUntil: input.validUntil, note: input.note };
  tx.put('quotes', quote);
  tx.put('campaigns', { ...campaign, quoteId: quote.id, status: 'quoted', updatedAt: nowIso() });
  audit(tx, actor, 'quote.created', quote.id, { campaignId: campaign.id, totalCents });
  return quote;
}

/** Makes a draft quotation visible to the advertiser in their portal (they can then accept or decline). */
export function sendQuote(tx: Tx, actor: Actor, campaignId: string): Quote | null {
  const c = tx.get('campaigns', campaignId);
  const q = c?.quoteId ? tx.get('quotes', c.quoteId) : undefined;
  if (!c || !q || (q.status !== 'draft' && q.status !== 'sent')) return null;
  const sent = tx.put('quotes', { ...q, status: 'sent', updatedAt: nowIso() });
  audit(tx, actor, 'quote.sent', q.id, { campaignId });
  return sent;
}

/* ---------------- partner revenue statement ---------------- */

export type Statement = {
  partnerId: string; period: { from: string; to: string };
  lines: { campaignId: string; placementId: string; invoiceCents: number; currency: string; partnerSharePct: number; partnerCents: number }[];
  partnerTotalCents: number | null;
  byCurrency: { currency: string; periodEarnedMinor: number; pendingMinor: number }[];
  /** Three measurement tiers, never merged. */
  measurement: { estimatedAudience: number; measuredImpressions: number; verifiedPlaybacks: number };
  note: string;
};

/** Partner share = paid invoice line × the share % on the rate card agreed for that placement. Percentages are data, not code. */
export function partnerStatement(tx: Tx, partnerId: string, from: string, to: string): Statement {
  const locIds = new Set(tx.list('locations', (l) => l.partnerId === partnerId).map((l) => l.id));
  const placements = tx.list('placements', (p) => locIds.has(p.locationId));
  const placementIds = new Set(placements.map((p) => p.id));
  const lines: Statement['lines'] = [];
  for (const inv of tx.list('invoices', (i) => i.status === 'paid' && (i.paymentVerifiedAt ?? '') >= from && (i.paymentVerifiedAt ?? '') < to)) {
    if(tx.get('bookings',inv.quoteId)) continue;
    const quote = tx.get('quotes', inv.quoteId);
    for (const l of quote?.lines ?? []) {
      if (!l.placementId || !placementIds.has(l.placementId)) continue;
      const placement = placements.find((p) => p.id === l.placementId)!;
      const card = pickRateCard(tx, l.placementId, placement.channelKey);
      const pct = card?.partnerSharePct ?? 0;
      lines.push({ campaignId: inv.campaignId, placementId: l.placementId, invoiceCents: l.totalCents, currency: inv.currency, partnerSharePct: pct, partnerCents: Math.round((l.totalCents * pct) / 100) });
    }
  }
  const events = tx.list('events', (e) => placementIds.has(e.placementId) && e.at >= from && e.at < to);
  const entries=tx.list('ledger',e=>e.partnerId===partnerId && e.createdAt>=from && e.createdAt<to);
  for(const entry of entries.filter(e=>e.kind!=='pending')) {
    const b=tx.get('bookings',entry.quoteId);
    const l=b?.lines.find(x=>x.placementId===entry.placementId);
    if(b && l) lines.push({campaignId:b.campaignId,placementId:l.placementId,currency:entry.currency,
      invoiceCents:l.subtotal,partnerSharePct:l.partnerBps/100,partnerCents:entry.amount});
  }
  const outstanding = tx.list('ledger', entry => entry.partnerId === partnerId && entry.kind === 'pending' && entry.createdAt < to);
  const currencies = new Set([...lines.map(line => line.currency), ...outstanding.map(entry => entry.currency)]);
  const byCurrency = [...currencies].sort().map(currency => ({
    currency,
    periodEarnedMinor: lines.filter(line => line.currency === currency).reduce((sum, line) => sum + line.partnerCents, 0),
    pendingMinor: outstanding.filter(entry => entry.currency === currency).reduce((sum, entry) => sum + entry.amount, 0)
  }));
  return {
    partnerId, period: { from, to }, lines, byCurrency,
    partnerTotalCents: byCurrency.length > 1 ? null : byCurrency[0]?.periodEarnedMinor ?? 0,
    measurement: {
      estimatedAudience: placements.reduce((s, p) => s + (p.estimatedWeeklyAudience ?? 0), 0),
      measuredImpressions: events.filter((e) => e.kind === 'measured_impression').length,
      verifiedPlaybacks: events.filter((e) => e.kind === 'verified_playback').length,
    },
    note: 'Estimated audience is a planning figure. Measured impressions (web) and verified playbacks (device proof-of-play) are counted separately and are never converted into one another.',
  };
}

export const campaignSummaryForQuote = (d: Partial<CampaignData>) => `${d.campaignName ?? ''} · ${(d.channels ?? []).join(', ')}`;
