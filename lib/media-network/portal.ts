import { adCategories } from './catalog.ts';
import { marketplaceView } from './marketplace-report.ts';
import { audit, type Actor } from './audit.ts';
import { partnerStatement } from './commercial.ts';
import { buildTree, capacityIssues,channelDefinition, pruneTreeToPartner } from './inventory.ts';
import type { Campaign, Creative, Placement, Quote } from './records.ts';
import { registerCreative } from './service.ts';
import { hmac, safeEqual, sha256, signToken } from './security.ts';
import { base, nowIso, type Tx } from './store.ts';

import type { ChannelKey } from './types.ts';

/**
 * Self-service portals for advertisers and media partners.
 *
 * Identity is a VERIFIED EMAIL ADDRESS, proven by a one-time code (no passwords, no new user table):
 *  - an advertiser is whoever verified the email on one or more submitted campaigns;
 *  - a partner is whoever verified the email on an application that staff approved into a partner organisation.
 * Every function takes the email (from the signed session) and refuses anything not owned by it, so one customer can never
 * see another's campaigns, prices, placements or statements. Partners never see advertisers; advertisers never see partners.
 */

/* ---------------- session ---------------- */
export const SESSION_TTL_MS = 8 * 3600_000;
const b64 = (s: string) => Buffer.from(s).toString('base64url');

/** `base64url(email).expiry.signature` — signed with the server secret, carried in an HttpOnly cookie. */
export function createSession(email: string, now = Date.now()): string {
  const payload = `${b64(email.toLowerCase())}.${now + SESSION_TTL_MS}`;
  return `${payload}.${hmac(`portal-session|${payload}`)}`;
}
export function readSession(token: string | undefined, now = Date.now()): string | null {
  const [emailPart, exp, sig] = (token ?? '').split('.');
  if (!emailPart || !exp || !sig || Number(exp) < now) return null;
  if (!safeEqual(sig, hmac(`portal-session|${emailPart}.${exp}`))) return null;
  try { return Buffer.from(emailPart, 'base64url').toString('utf8'); } catch { return null; }
}
/** Stable, non-reversible id used as the verification subject and as the audit actor (never the address itself). */
export const portalSubject = (email: string) => `portal_${sha256(email.trim().toLowerCase()).slice(0, 24)}`;
const actorFor = (email: string, role: 'advertiser' | 'media_partner'): Actor => ({ id: portalSubject(email), role });

export function identityFor(tx: Tx, email: string): { advertiser: boolean; partnerIds: string[] } {
  const e = email.trim().toLowerCase();
  const advertiser = tx.list('campaigns', (c) => c.emailVerified && c.resumeEmail === e).length > 0;
  const partnerIds = tx.list('partners', (p) => {
    const a = p.applicationId ? tx.get('applications', p.applicationId) : undefined;
    return Boolean(a && a.emailVerified && a.contactEmail === e);
  }).map((p) => p.id);
  return { advertiser, partnerIds };
}

/* ---------------- advertiser ---------------- */
const owns = (c: Campaign | undefined, email: string): c is Campaign => Boolean(c && c.emailVerified && c.resumeEmail === email.toLowerCase());

export type NextStep =
  | 'awaiting_review' | 'changes_requested' | 'rejected' | 'preparing_quote' | 'review_quote' | 'awaiting_payment'
  | 'awaiting_activation' | 'scheduled' | 'live' | 'paused' | 'suspended' | 'ended' | 'cancelled';

export function nextStep(c: Campaign, q: Quote | undefined): NextStep {
  switch (c.status) {
    case 'submitted': case 'in_review': case 'draft': return 'awaiting_review';
    case 'changes_requested': return 'changes_requested';
    case 'rejected': return 'rejected';
    case 'quoted': return q?.status === 'sent' ? 'review_quote' : 'preparing_quote';
    case 'approved': case 'accepted':
      if (!c.quoteId && !c.quoteAccepted) return 'preparing_quote';
      if (!c.quoteAccepted) return q?.status === 'sent' ? 'review_quote' : 'preparing_quote';
      return c.paymentVerified ? 'awaiting_activation' : 'awaiting_payment';
    case 'scheduled': return 'scheduled';
    case 'active': return 'live';
    case 'paused': return 'paused';
    case 'suspended': return 'suspended';
    case 'expired': return 'ended';
    default: return 'cancelled';
  }
}

export type CampaignView = ReturnType<typeof campaignView>;

function campaignView(tx: Tx, c: Campaign, withDetail: boolean) {
  const q = c.quoteId ? tx.get('quotes', c.quoteId) : undefined;
  const placements = c.placementIds.map((id) => tx.get('placements', id)).filter((p): p is Placement => Boolean(p));
  const events = tx.list('events', (e) => e.campaignId === c.id);
  const quoteVisible = q && q.status !== 'draft';
  return {
    id: c.id, name: c.data.campaignName ?? c.id, status: c.status, nextStep: nextStep(c, q), kind: c.kind,
    startUtc: c.startUtc, endUtc: c.endUtc, timeZone: c.data.timeZone, channels: c.data.channels ?? [],
    // Reasons are only shown when they were written for the advertiser (change requests and rejections).
    reviewNotes: c.status === 'changes_requested' || c.status === 'rejected' ? c.reviewNotes : undefined,
    paymentVerified: c.paymentVerified, pausedByYou: Boolean(c.pausedByAdvertiser),
    quote: quoteVisible ? { id: q.id, status: q.status, currency: q.currency, totalCents: q.totalCents, validUntil: q.validUntil, note: q.note, lines: q.lines.map((l) => ({ description: l.description, quantity: l.quantity, unitCents: l.unitCents, totalCents: l.totalCents })) } : undefined,
    // Three measurement tiers stay separate. A tier is only offered if some placement of this campaign can produce it.
    measurement: {
      verifiedPlaybacks: placements.some((p) => p.measurement.proofOfPlay) ? events.filter((e) => e.kind === 'verified_playback').length : null,
      measuredImpressions: placements.some((p) => p.measurement.impressions) ? events.filter((e) => e.kind === 'measured_impression').length : null,
      clicks: placements.some((p) => p.measurement.clicks) ? events.filter((e) => e.kind === 'click').length : null,
    },
    ...(withDetail ? {
      marketplace:marketplaceView(tx,c),
      placements: placements.map((p) => ({ name: p.name, status: p.status })),
      creatives: c.creativeIds.map((id) => tx.get('creatives', id)).filter((x): x is Creative => Boolean(x)).map((cr) => ({
        id: cr.id, filename: cr.filename, mime: cr.mime, bytes: cr.bytes, width: cr.width, height: cr.height, issues: cr.issues, scan: cr.scan, review: cr.review,
        url: `/api/media-network/media/${cr.id}?sig=${encodeURIComponent(signToken('media', cr.id, Date.now() + 10 * 60_000))}`,
      })),
      channelLabels: (c.data.channels ?? []).map(k => channelDefinition(tx, k as ChannelKey)?.name ?? {en: k, es: k}),
      channelNames: (c.data.channels ?? []).map((k) => channelDefinition(tx,k as ChannelKey)?.name.en ?? k),
    } : {}),
  };
}

export function advertiserCampaigns(tx: Tx, email: string) {
  return tx.list('campaigns', (c) => owns(c, email) && c.status !== 'draft')
    .sort((a, b) => (b.submittedAt ?? b.createdAt).localeCompare(a.submittedAt ?? a.createdAt)).map((c) => campaignView(tx, c, false));
}
export function advertiserCampaign(tx: Tx, email: string, id: string) {
  const c = tx.get('campaigns', id);
  return owns(c, email) && c.status !== 'draft' ? campaignView(tx, c, true) : null;
}

export type PortalResult = { ok: true } | { ok: false; error: 'notFound' | 'badState' | 'expired' | 'noQuote' };

export function acceptQuote(tx: Tx, email: string, id: string, now = Date.now()): PortalResult {
  const c = tx.get('campaigns', id);
  if (!owns(c, email)) return { ok: false, error: 'notFound' };
  const q = c.quoteId ? tx.get('quotes', c.quoteId) : undefined;
  if (!q) return { ok: false, error: 'noQuote' };
  if (tx.get('bookings',q.id)) return { ok:false,error:'badState' };
  if (c.status !== 'quoted' || q.status !== 'sent') return { ok: false, error: 'badState' };
  if(capacityIssues(tx,c).length) return {ok:false,error:'badState'};
  if (q.validUntil && Date.parse(q.validUntil) < now) {
    tx.put('quotes', { ...q, status: 'expired', updatedAt: nowIso() });
    return { ok: false, error: 'expired' };
  }
  tx.put('quotes', { ...q, status: 'accepted', updatedAt: nowIso() });
  tx.put('campaigns', { ...c, status: 'approved', quoteAccepted: true, updatedAt: nowIso() });
  tx.put('invoices', { ...base(c.tenantId, `inv_${q.id.slice(4)}`), quoteId: q.id, campaignId: c.id, ownerOrgId: c.ownerOrgId, status: 'issued', totalCents: q.totalCents, currency: q.currency });
  audit(tx, actorFor(email, 'advertiser'), 'quote.accepted', q.id, { by: 'advertiser', totalCents: q.totalCents });
  return { ok: true };
}

export function declineQuote(tx: Tx, email: string, id: string): PortalResult {
  const c = tx.get('campaigns', id);
  if (!owns(c, email)) return { ok: false, error: 'notFound' };
  const q = c.quoteId ? tx.get('quotes', c.quoteId) : undefined;
  if (!q) return { ok: false, error: 'noQuote' };
  if (tx.get('bookings',q.id)) return { ok:false,error:'badState' };
  if (c.status !== 'quoted' || q.status !== 'sent') return { ok: false, error: 'badState' };
  tx.put('quotes', { ...q, status: 'declined', updatedAt: nowIso() });
  audit(tx, actorFor(email, 'advertiser'), 'quote.declined', q.id);
  return { ok: true };
}

export function pauseCampaign(tx: Tx, email: string, id: string): PortalResult {
  const c = tx.get('campaigns', id);
  if (!owns(c, email)) return { ok: false, error: 'notFound' };
  if (c.status !== 'active' && c.status !== 'scheduled') return { ok: false, error: 'badState' };
  tx.put('campaigns', { ...c, status: 'paused', pausedByAdvertiser: true, lifecycleAt: nowIso(), updatedAt: nowIso() });
  audit(tx, actorFor(email, 'advertiser'), 'campaign.paused_by_advertiser', c.id);
  return { ok: true };
}

/** Back to `approved`: the scheduler then re-derives scheduled/active, re-checking every activation condition. */
export function resumeCampaign(tx: Tx, email: string, id: string): PortalResult {
  const c = tx.get('campaigns', id);
  if (!owns(c, email)) return { ok: false, error: 'notFound' };
  if (c.status !== 'paused' || !c.pausedByAdvertiser) return { ok: false, error: 'badState' };
  tx.put('campaigns', { ...c, status: 'approved', pausedByAdvertiser: false, updatedAt: nowIso() });
  audit(tx, actorFor(email, 'advertiser'), 'campaign.resumed_by_advertiser', c.id);
  return { ok: true };
}

/** After a reviewer asked for changes, the advertiser sends the campaign back for review. */
export function resubmitCampaign(tx: Tx, email: string, id: string): PortalResult {
  const c = tx.get('campaigns', id);
  if (!owns(c, email)) return { ok: false, error: 'notFound' };
  if (c.status !== 'changes_requested') return { ok: false, error: 'badState' };
  tx.put('campaigns', { ...c, status: 'submitted', reviewNotes: undefined, submittedAt: nowIso(), updatedAt: nowIso() });
  audit(tx, actorFor(email, 'advertiser'), 'campaign.resubmitted', c.id);
  return { ok: true };
}

const uploadStates: Campaign['status'][] = ['submitted', 'in_review', 'changes_requested', 'quoted', 'approved', 'scheduled', 'active', 'paused'];
export function canUpload(tx: Tx, email: string, id: string): Campaign | null {
  const c = tx.get('campaigns', id);
  const booking = c?.quoteId ? tx.get('bookings',c.quoteId) : undefined;
  return owns(c,email) && uploadStates.includes(c.status) && (!booking || ['held','expired','failed'].includes(booking.status)) ? c : null;
}
export const addPortalCreative = registerCreative;

export function removePortalCreative(tx: Tx, email: string, id: string, creativeId: string): PortalResult {
  const c = tx.get('campaigns', id);
  const cr = tx.get('creatives', creativeId);
  if (!owns(c, email) || !cr || !c.creativeIds.includes(creativeId)) return { ok: false, error: 'notFound' };
  if (cr.review === 'approved') return { ok: false, error: 'badState' }; // an approved creative may be in use; ask the team to retire it
  tx.remove('creatives', creativeId);
  tx.put('campaigns', { ...c, creativeIds: c.creativeIds.filter((x) => x !== creativeId), updatedAt: nowIso() });
  return { ok: true };
}

/* ---------------- media partner ---------------- */
const STALE_MS = 30 * 60_000;

export function partnerMonthlyStatement(tx:Tx,email:string,partnerId:string,month:string) {
  if (!identityFor(tx,email).partnerIds.includes(partnerId) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null;
  const from = month + '-01T00:00:00.000Z';
  const until = new Date(from);
  until.setUTCMonth(until.getUTCMonth()+1);
  const statement = partnerStatement(tx,partnerId,from,until.toISOString());
  return {
    period:statement.period, byCurrency:statement.byCurrency, measurement:statement.measurement,
    lines:statement.lines.map(({placementId,currency,partnerCents,partnerSharePct})=>({placementId,currency,partnerCents,partnerSharePct}))
  };
}

export function partnerOverview(tx: Tx, email: string, partnerId: string, now = Date.now()) {
  const partner = tx.get('partners', partnerId);
  if (!partner || !identityFor(tx, email).partnerIds.includes(partnerId)) return null;
  const locations = tx.list('locations', (l) => l.partnerId === partnerId);
  const locIds = new Set(locations.map((l) => l.id));
  const placements = tx.list('placements', (p) => locIds.has(p.locationId));
  const screens = tx.list('screens', (s) => locIds.has(s.locationId));
  const cards = tx.list('rateCards');
  const from = new Date(now - 30 * 86_400_000).toISOString();
  const statement = partnerStatement(tx, partnerId, from, new Date(now).toISOString());
  return {
    partner: { id: partner.id, name: partner.name, industry: partner.industry, status: partner.status },
    tree: pruneTreeToPartner(buildTree(tx), partnerId),
    placements: placements.map((p) => {
      // The partner sees ITS OWN share and model — not the advertiser price list.
      const card = cards.find((r) => r.placementId === p.id) ?? cards.find((r) => !r.placementId && r.channelKey === p.channelKey);
      const live = tx.list('campaigns', (c) => c.status === 'active' && c.placementIds.includes(p.id)).length;
      return {
        id: p.id, name: p.name, channelKey: p.channelKey, channelLabel: channelDefinition(tx, p.channelKey)?.name, status: p.status, hold: Boolean(p.partnerHold),
        location: locations.find((l) => l.id === p.locationId)?.name, screen: screens.find((s) => s.id === p.screenId)?.name,
        allowedCategories: p.allowedCategories, restrictedCategories: p.restrictedCategories,
        sharePct: card?.partnerSharePct ?? null, model: card?.model ?? null, liveCampaigns: live,
        estimatedWeeklyAudience: p.estimatedWeeklyAudience ?? null, measurement: p.measurement,
      };
    }),
    devices: screens.map((s) => ({ id: s.id, name: s.name, status: s.status, lastSeenAt: s.lastSeenAt ?? null, online: Boolean(s.lastSeenAt && now - Date.parse(s.lastSeenAt) < STALE_MS) })),
    // Statement lines carry no advertiser or campaign identity.
    statement: { period: statement.period, byCurrency: statement.byCurrency, lines: statement.lines.map(({ placementId, invoiceCents, currency, partnerSharePct, partnerCents }) => ({ placementId, invoiceCents, currency, partnerSharePct, partnerCents })), partnerTotalCents: statement.partnerTotalCents, measurement: statement.measurement, note: statement.note },
  };
}

export type PartnerPatch = { allowedCategories?: string[]; restrictedCategories?: string[]; hold?: boolean };
export function partnerUpdatePlacement(tx: Tx, email: string, partnerId: string, placementId: string, patch: PartnerPatch): PortalResult | { ok: false; error: 'invalid' } {
  if (!identityFor(tx, email).partnerIds.includes(partnerId)) return { ok: false, error: 'notFound' };
  const p = tx.get('placements', placementId);
  const loc = p && tx.get('locations', p.locationId);
  if (!p || !loc || loc.partnerId !== partnerId) return { ok: false, error: 'notFound' };
  const valid = (list?: string[]) => !list || list.every((c) => (adCategories as readonly string[]).includes(c));
  const allowed = patch.allowedCategories ?? p.allowedCategories;
  const restricted = patch.restrictedCategories ?? p.restrictedCategories;
  if (!valid(patch.allowedCategories) || !valid(patch.restrictedCategories) || allowed.some((c) => restricted.includes(c))) return { ok: false, error: 'invalid' };
  tx.put('placements', { ...p, allowedCategories: [...new Set(allowed)], restrictedCategories: [...new Set(restricted)], partnerHold: patch.hold ?? Boolean(p.partnerHold), updatedAt: nowIso() });
  // Live campaigns that no longer fit are paused by the next scheduler sweep; nothing is deleted.
  audit(tx, actorFor(email, 'media_partner'), 'partner.placement_policy_changed', p.id, { hold: patch.hold, allowed: allowed.length, restricted: restricted.length });
  return { ok: true };
}
