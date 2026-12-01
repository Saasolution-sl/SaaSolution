import { audit, type Actor } from './audit.ts';
import { emailHash } from './outreach.ts';
import { nowIso, type Tx } from './store.ts';
import { newId } from './security.ts';
import { NETWORK_TENANT } from './types.ts';

/** Retention periods, all configurable (days). Defaults are conservative starting points to be confirmed by the DPO/counsel. */
export const retention = () => ({
  unverifiedDraftDays: Number(process.env.MEDIA_NETWORK_RETAIN_UNVERIFIED_DAYS) || 14,
  abandonedDraftDays: Number(process.env.MEDIA_NETWORK_RETAIN_DRAFT_DAYS) || 60,
  rejectedDays: Number(process.env.MEDIA_NETWORK_RETAIN_REJECTED_DAYS) || 180,
  eventDays: Number(process.env.MEDIA_NETWORK_RETAIN_EVENT_DAYS) || 400,
  verificationDays: 2,
});

const daysAgo = (n: number, now: Date) => new Date(now.getTime() - n * 86_400_000).toISOString();

/** Purges data past its retention period. Idempotent. Financial records (quotes/invoices) follow legal retention and are NOT purged here. */
export function applyRetention(tx: Tx, now = new Date()) {
  const r = retention();
  const removed = { campaigns: 0, applications: 0, verifications: 0, events: 0, creatives: 0 };
  for (const c of tx.list('campaigns', (x) => x.status === 'draft' || x.status === 'rejected')) {
    const limit = !c.emailVerified ? r.unverifiedDraftDays : c.status === 'draft' ? r.abandonedDraftDays : r.rejectedDays;
    if (c.updatedAt < daysAgo(limit, now)) {
      for (const id of c.creativeIds) { tx.remove('creatives', id); removed.creatives++; }
      tx.remove('campaigns', c.id); removed.campaigns++;
    }
  }
  for (const a of tx.list('applications', (x) => (x.status === 'pending_verification' && x.updatedAt < daysAgo(r.unverifiedDraftDays, now)) || (x.status === 'rejected' && x.updatedAt < daysAgo(r.rejectedDays, now)))) { tx.remove('applications', a.id); removed.applications++; }
  for (const v of tx.list('verifications', (x) => x.createdAt < daysAgo(r.verificationDays, now))) { tx.remove('verifications', v.id); removed.verifications++; }
  for (const e of tx.list('events', (x) => x.at < daysAgo(r.eventDays, now))) { tx.remove('events', e.id); removed.events++; }
  if (Object.values(removed).some(Boolean)) audit(tx, { id: 'retention', role: 'system' }, 'privacy.retention_applied', undefined, removed);
  return removed;
}

/** Everything held about a person, found by email (data access request). Returned to staff to review, never auto-sent. */
export function exportSubject(tx: Tx, email: string) {
  const e = email.trim().toLowerCase();
  const match = (v?: string) => v?.toLowerCase() === e;
  return {
    email: e,
    campaigns: tx.list('campaigns', (c) => match(c.resumeEmail) || match(c.data.contact?.email)).map((c) => ({ id: c.id, status: c.status, data: c.data, createdAt: c.createdAt })),
    applications: tx.list('applications', (a) => match(a.contactEmail)).map((a) => ({ id: a.id, status: a.status, data: a.data, createdAt: a.createdAt })),
    interests: tx.list('interests', (i) => match(i.email)),
    leads: tx.list('leads', (l) => match(l.email)),
    suppressed: tx.list('suppression', (s) => s.emailHash === emailHash(e)).length > 0,
  };
}

/**
 * Erasure: removes drafts, applications, interests and leads; anonymises submitted campaigns that must be retained
 * for accounting; and adds the address to the suppression list (as a hash) so it is never contacted again.
 */
export function eraseSubject(tx: Tx, actor: Actor, email: string) {
  const e = email.trim().toLowerCase();
  const match = (v?: string) => v?.toLowerCase() === e;
  const out = { campaignsRemoved: 0, campaignsAnonymised: 0, applications: 0, interests: 0, leads: 0 };
  for (const c of tx.list('campaigns', (x) => match(x.resumeEmail) || match(x.data.contact?.email))) {
    const financial = Boolean(c.quoteId) || c.paymentVerified;
    if (financial) {
      tx.put('campaigns', { ...c, resumeEmail: 'erased@invalid', data: { ...c.data, contact: { name: 'Erased', email: 'erased@invalid', phone: '' }, instructions: undefined, audience: undefined }, updatedAt: nowIso() });
      out.campaignsAnonymised++;
    } else {
      for (const id of c.creativeIds) tx.remove('creatives', id);
      tx.remove('campaigns', c.id); out.campaignsRemoved++;
    }
  }
  for (const a of tx.list('applications', (x) => match(x.contactEmail))) { tx.remove('applications', a.id); out.applications++; }
  for (const i of tx.list('interests', (x) => match(x.email))) { tx.remove('interests', i.id); out.interests++; }
  for (const l of tx.list('leads', (x) => match(x.email))) { tx.remove('leads', l.id); out.leads++; }
  if (!tx.list('suppression', (s) => s.emailHash === emailHash(e)).length) {
    tx.put('suppression', { id: newId('sup'), tenantId: NETWORK_TENANT, createdAt: nowIso(), updatedAt: nowIso(), emailHash: emailHash(e), reason: 'erasure' });
  }
  audit(tx, actor, 'privacy.subject_erased', undefined, out); // never log the address itself
  return out;
}
