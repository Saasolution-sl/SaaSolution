import { audit, type Actor } from './audit.ts';
import { classifySubmission } from './commercial.ts';
import { type CreativeMeta, validateAgainstSpec, safeDisplayName } from './creatives.ts';
import { categoryBlocked, channelDefinition, channelStatus, networkKilled, placementBlockers, sameCountry } from './inventory.ts';
import type { Campaign, CampaignData, Creative, PartnerApplication, Verification } from './records.ts';
import { campaignSchema, type PartnerInput } from './schemas.ts';
import { computeWindow } from './scheduling.ts';
import { newId, randomCode, randomToken, safeEqual, sha256 } from './security.ts';
import { base, nowIso, type Tx } from './store.ts';
import { channelAction, NETWORK_TENANT, type ChannelKey } from './types.ts';
import { manualReviewCategories, type AdCategory } from './catalog.ts';

/* ---------------- email verification (6-digit code, hashed, expiring, attempt-limited) ---------------- */
export const CODE_TTL_MS = 15 * 60_000;
export const MAX_ATTEMPTS = 5;
export const MAX_CODES_PER_HOUR = 5;

export function issueVerification(tx: Tx, kind: Verification['subjectKind'], subjectId: string, email: string, now = Date.now()): { code: string } | { error: 'too_many_codes' } {
  const hourAgo = new Date(now - 3600_000).toISOString();
  const recent = tx.list('verifications', (v) => v.subjectId === subjectId && v.createdAt >= hourAgo);
  if (recent.length >= MAX_CODES_PER_HOUR) return { error: 'too_many_codes' };
  // A new code invalidates any earlier one.
  for (const v of tx.list('verifications', (x) => x.subjectId === subjectId && !x.consumed)) tx.put('verifications', { ...v, consumed: true });
  const code = randomCode();
  tx.put('verifications', {
    ...base(NETWORK_TENANT, newId('ver')), subjectKind: kind, subjectId, email: email.toLowerCase(),
    codeHash: sha256(`${subjectId}:${code}`), expiresAt: new Date(now + CODE_TTL_MS).toISOString(), attempts: 0, consumed: false,
  });
  return { code };
}

export function confirmVerification(tx: Tx, subjectId: string, code: string, now = Date.now()): 'ok' | 'invalid' | 'expired' | 'locked' {
  const v = tx.list('verifications', (x) => x.subjectId === subjectId && !x.consumed).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!v) return 'invalid';
  if (v.attempts >= MAX_ATTEMPTS) return 'locked';
  if (Date.parse(v.expiresAt) < now) return 'expired';
  const ok = /^\d{6}$/.test(code) && safeEqual(v.codeHash, sha256(`${subjectId}:${code}`));
  if (!ok) { tx.put('verifications', { ...v, attempts: v.attempts + 1, updatedAt: nowIso() }); return 'invalid'; }
  tx.put('verifications', { ...v, consumed: true, updatedAt: nowIso() });
  const campaign = tx.get('campaigns', subjectId);
  if (campaign) tx.put('campaigns', { ...campaign, emailVerified: true, updatedAt: nowIso() });
  const app = tx.get('applications', subjectId);
  if (app) tx.put('applications', { ...app, emailVerified: true, status: app.status === 'pending_verification' ? 'submitted' : app.status, updatedAt: nowIso() });
  return 'ok';
}

/* ---------------- advertiser drafts ---------------- */
const manualReviewNote = 'Regulated or restricted advertising category: requires manual compliance review before any approval.';
const PUBLIC: Actor = { id: 'public', role: 'public' };

export function createDraft(tx: Tx, email: string, data: Partial<CampaignData>): { campaign: Campaign; draftToken: string } {
  const draftToken = randomToken(32);
  const id = newId('cmp');
  const campaign: Campaign = {
    ...base(NETWORK_TENANT, id), ownerOrgId: newId('org'), status: 'draft', draftTokenHash: sha256(draftToken), resumeEmail: email.toLowerCase(),
    emailVerified: false, data, creativeIds: [], placementIds: [], priority: 5, quoteAccepted: false, paymentVerified: false,
  };
  tx.put('campaigns', campaign);
  audit(tx, PUBLIC, 'campaign.draft_created', id);
  return { campaign, draftToken };
}

/** Returns the campaign only for the holder of the draft token. Constant-time compare; no hint on failure. */
export function authDraft(tx: Tx, id: string, token: string): Campaign | null {
  const c = tx.get('campaigns', id);
  if (!c || !token || !safeEqual(c.draftTokenHash, sha256(token))) return null;
  return c;
}

export function saveDraft(tx: Tx, c: Campaign, data: Partial<CampaignData>): Campaign {
  if (c.status !== 'draft') throw new Error('not_editable');
  const merged = { ...c.data, ...data };
  const next = { ...c, data: merged, updatedAt: nowIso() };
  // Changing the contact email invalidates verification.
  if (merged.contact?.email && merged.contact.email.toLowerCase() !== c.resumeEmail) next.emailVerified = false;
  tx.put('campaigns', next);
  return next;
}

/* ---------------- creatives ---------------- */
function draftMediaIssues(tx:Tx,c:Campaign,meta:CreativeMeta) {
  const channels = c.data.channels ?? [];
  if (process.env.MEDIA_MARKETPLACE_MODE==='sandbox') {
    const matches=tx.list('placements',p=>p.demo===true && p.tenantId===c.tenantId && channels.includes(p.channelKey)
      && !!p.marketplaceTariff && !!p.spec && placementBlockers(tx,p).length===0 && !categoryBlocked(p,c.data.category));
    const local=matches.filter(p=>{
      const venue=tx.get('locations',p.locationId);
      return venue?.city.toLowerCase()===c.data.city?.toLowerCase() && sameCountry(venue?.country,c.data.country);
    });
    if (local.length) {
      const results=local.map(p=>validateAgainstSpec(meta,p.spec!).map(issue=>p.name+' · '+issue));
      return results.some(issues=>issues.length===0) ? [] : [...new Set(results.flat())];
    }
  }
  return channels.flatMap((ch) => {
    const spec = channelDefinition(tx,ch)?.spec;
    return spec ? validateAgainstSpec(meta, spec).map((i) => `${ch}: ${i}`) : [];
  });
}
export function registerCreative(tx: Tx, c: Campaign, file: { filename: string; storageKey: string; sha256: string; meta: CreativeMeta; scan: Creative['scan'] }): Creative {
  const issues = draftMediaIssues(tx,c,file.meta);
  const creative: Creative = {
    ...base(c.tenantId, newId('crt')), campaignId: c.id, ownerOrgId: c.ownerOrgId, filename: safeDisplayName(file.filename), mime: file.meta.mime,
    bytes: file.meta.bytes, sha256: file.sha256, storageKey: file.storageKey, width: file.meta.width, height: file.meta.height, durationSec: file.meta.durationSec,
    scan: file.scan, review: 'pending', issues, scanAttempts: file.scan === 'pending_scan' ? 0 : 1,
  };
  tx.put('creatives', creative);
  tx.put('campaigns', { ...c, creativeIds: [...c.creativeIds, creative.id], updatedAt: nowIso() });
  audit(tx, PUBLIC, 'creative.uploaded', creative.id, { campaignId: c.id, mime: creative.mime, bytes: creative.bytes, issues: issues.length });
  return creative;
}

/* ---------------- submission ---------------- */
export type SubmitResult =
  | { ok: true; reference: string; kind: 'booking_request' | 'quotation_request'; reasons: string[]; manualReview: boolean }
  | { ok: false; error: 'not_editable' | 'unverified' | 'validation' | 'channel_closed' | 'killed' | 'no_creative' | 'bad_creative'; fields?: Record<string, string> };

export function reference(prefix: string, now = new Date()) {
  return `${prefix}-${now.toISOString().slice(0, 10).replaceAll('-', '')}-${randomToken(4).replace(/[^A-Za-z0-9]/g, 'x').slice(0, 5).toUpperCase()}`;
}

/** Nothing is published or booked here. The outcome is always a request for human review. */
export function submitCampaign(tx: Tx, c: Campaign, fieldErrors: (e: import('zod').ZodError) => Record<string, string>, now = new Date()): SubmitResult {
  if (networkKilled()) return { ok: false, error: 'killed' };
  if (c.status !== 'draft') return { ok: false, error: 'not_editable' };
  if (!c.emailVerified) return { ok: false, error: 'unverified' };
  const parsed = campaignSchema.safeParse({ ...c.data, privacyAccepted: (c.data as Record<string, unknown>).privacyAccepted });
  if (!parsed.success) return { ok: false, error: 'validation', fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (d.contact.email.toLowerCase() !== c.resumeEmail) return { ok: false, error: 'unverified' };

  const creatives = c.creativeIds.map((id) => tx.get('creatives', id)).filter((x): x is Creative => Boolean(x));
  const display = creatives.filter((x) => x.mime !== 'application/pdf');
  if (display.length === 0 && !d.designAssistance) return { ok: false, error: 'no_creative' };
  // Technical problems must be fixed or the advertiser must request design help.
  if (!d.designAssistance && display.every(x => draftMediaIssues(tx,c,{...x,mime:x.mime as CreativeMeta['mime']}).length>0)) {
    return {ok:false,error:'bad_creative'};
  }

  const window = computeWindow(d);
  // Placements of the selected channels in the selected country/city that can actually take a campaign today.
  const placementIds = tx.list('placements', (p) =>
    d.channels.includes(p.channelKey) && placementBlockers(tx, p).length === 0 && !categoryBlocked(p, d.category) &&
    (tx.get('locations', p.locationId)?.city.toLowerCase() === d.city.toLowerCase()) &&
    sameCountry(tx.get('locations',p.locationId)?.country,d.country)).map((p) => p.id);

  const draft: Campaign = { ...c, data: d as CampaignData, startUtc: window.startUtc, endUtc: window.endUtc, placementIds };
  let classification;
  try { classification = classifySubmission(tx, draft, d.channels); } catch { return { ok: false, error: 'channel_closed' }; }

  const manualReview = manualReviewCategories.includes(d.category as AdCategory);
  const ref = reference('MN', now);
  tx.put('campaigns', {
    ...draft, status: 'submitted', kind: classification.kind, submittedAt: now.toISOString(), updatedAt: now.toISOString(),
    reviewNotes: manualReview ? manualReviewNote : undefined,
  });
  audit(tx, PUBLIC, 'campaign.submitted', c.id, { kind: classification.kind, channels: d.channels, manualReview });
  return { ok: true, reference: ref, kind: classification.kind, reasons: classification.reasons, manualReview };
}

/* ---------------- interest in channels that are not open ---------------- */
export function interestAllowed(tx: Tx, channel: ChannelKey) {
  return channelAction(channelStatus(tx, channel)) !== 'none';
}

/* ---------------- partner applications ---------------- */
export function createApplication(tx: Tx, input: PartnerInput): { application: PartnerApplication; resumeToken: string } {
  const resumeToken = randomToken(24);
  const { privacyAccepted: _p, website_hp: _h, startedAt: _s, ...data } = input;
  void _p; void _h; void _s;
  const application: PartnerApplication = {
    ...base(NETWORK_TENANT, newId('app')), industry: input.industry, emailVerified: false, contactEmail: input.email.toLowerCase(),
    status: 'pending_verification', data: data as Record<string, unknown>, fileIds: [], resumeTokenHash: sha256(resumeToken),
  };
  tx.put('applications', application);
  audit(tx, PUBLIC, 'partner.application_created', application.id, { industry: input.industry });
  return { application, resumeToken };
}
