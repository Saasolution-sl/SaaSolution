import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { audit } from '@/lib/media-network/audit';
import { verifyAuditChain } from '@/lib/media-network/audit';
import { authenticate } from '@/lib/media-network/auth';
import { channelByKey } from '@/lib/media-network/catalog';
import { createQuote, estimate, partnerStatement, sendQuote } from '@/lib/media-network/commercial';
import { seedDemo } from '@/lib/media-network/demo';
import { applyInventoryBatch, inventoryBatch, InvalidInventoryBatch } from '@/lib/media-network/inventory-batch';
import { createRateCard, createRecord, deleteRateCard, deleteRecord, kinds, recordView, updateRateCard, updateRecord, type Fail, type Kind, type Ok } from '@/lib/media-network/inventory-admin';
import { allChannelStatuses, buildTree, channelDefinition,channelDirectory,issueDeviceCredentials, pruneTreeToPartner, setChannelStatus } from '@/lib/media-network/inventory';
import { mailerReady, sendMail } from '@/lib/media-network/mailer';
import { evaluateOutreach, emailHash, lawfulBasisText, renderTemplate, templateFor } from '@/lib/media-network/outreach';
import { applyRetention, eraseSubject, exportSubject } from '@/lib/media-network/privacy';
import { can, canAccessRecord, staffRoles, type Permission, type Principal } from '@/lib/media-network/rbac';
import type { Campaign } from '@/lib/media-network/records';
import { leadSchema } from '@/lib/media-network/schemas';
import { suspendCampaign } from '@/lib/media-network/scheduling';
import { newId, signToken } from '@/lib/media-network/security';
import { base, nowIso, read, transaction, type Tx } from '@/lib/media-network/store';
import {
  availabilityStatuses, channelKeys, commercialModels, NETWORK_TENANT, type ChannelKey,
} from '@/lib/media-network/types';
import { fail, json, readJson } from '@/lib/media-network/http';

export const runtime = 'nodejs';
import {configurePackage,configureTariff,observationSchema,observe,packageChange,tariffChange} from '@/lib/media-network/marketplace-admin';
import {BookingError,marketplaceEnabled} from '@/lib/media-network/marketplace';

/**
 * Administrative API. Every route declares the permission it needs; the principal comes from a scoped API credential
 * (+ TOTP for administrative roles). Staff act network-wide; organisation roles only ever see their own records.
 * Responses never include secrets, token hashes or other tenants' data.
 */
type Ctx = { request: Request; principal: Principal; params: string[]; sp: URLSearchParams };
type Handler = (c: Ctx) => Promise<Response>;
type RouteDef = { method: string; path: string; permission: Permission; handler: Handler };

const staff = (p: Principal) => staffRoles.includes(p.role);
const publicBase = () => process.env.MEDIA_NETWORK_PUBLIC_URL || 'https://saasolution.es';
const actorOf = (p: Principal) => ({ id: p.id, role: p.role });
const bodyOf = <T,>(c: Ctx, schema: z.ZodType<T>) => readJson(c.request, schema);
const refresh = () => { try { revalidatePath('/media-network', 'layout'); revalidatePath('/es/media-network', 'layout'); } catch { /* not in a request scope (tests) */ } };

/** Best-effort bilingual notice that something changed; the details live in the portal, not in the e-mail. */
async function notifyAdvertiser(campaignId: string, en: string, es: string) {
  try {
    if (!mailerReady()) return;
    const c = await read((tx) => tx.get('campaigns', campaignId));
    if (!c?.emailVerified) return;
    const url = `${publicBase()}/media-network/portal`;
    await sendMail({ to: c.resumeEmail, subject: `SaaSolution Media Network — ${en}`, text: `${en}\n${es}\n\n${url}\n\nSaaSolutions SL, Ceuta, Spain` });
  } catch { /* the portal shows the new state regardless */ }
}

const isKind = (k: string): k is Kind => (kinds as string[]).includes(k);
function inventoryResponse(r: Ok | Fail, successStatus: number) {
  if (r.ok) return json({ id: r.id }, successStatus);
  if (r.error === 'validation') return fail('validation', 400, { fields: r.fields ?? {} });
  if (r.error === 'conflict') return fail('conflict', 409, { detail: r.detail });
  return fail('notFound', 404);
}

const campaignView = (tx: Tx, c: Campaign, withDetail = false) => ({
  id: c.id, status: c.status, kind: c.kind, ownerOrgId: c.ownerOrgId, emailVerified: c.emailVerified, createdAt: c.createdAt, submittedAt: c.submittedAt,
  startUtc: c.startUtc, endUtc: c.endUtc, timeZone: c.data.timeZone, placementIds: c.placementIds, priority: c.priority,
  quoteAccepted: c.quoteAccepted, paymentVerified: c.paymentVerified, reviewNotes: c.reviewNotes, suspendedReason: c.suspendedReason,
  summary: { company: c.data.company?.name, name: c.data.campaignName, channels: c.data.channels, city: c.data.city, category: c.data.category },
  ...(withDetail ? {
    data: c.data,
    creatives: c.creativeIds.map((id) => tx.get('creatives', id)).filter(Boolean).map((cr) => ({
      id: cr!.id, filename: cr!.filename, mime: cr!.mime, bytes: cr!.bytes, width: cr!.width, height: cr!.height, durationSec: cr!.durationSec, issues: cr!.issues, scan: cr!.scan, review: cr!.review,
      url: `/api/media-network/media/${cr!.id}?sig=${encodeURIComponent(signToken('media', cr!.id, Date.now() + 10 * 60_000))}`,
    })),
    quote: c.quoteId ? tx.get('quotes', c.quoteId) : undefined,
    estimate: estimate(tx, c),
  } : {}),
});

const routes: RouteDef[] = [
  {method:'POST',path:'v1/channels',permission:'channels:write',handler:async c=>{
    if(!staff(c.principal)) return fail('forbidden',403);
    const body=await bodyOf(c,z.strictObject({key:z.string().regex(/^custom-[a-z0-9][a-z0-9-]{0,40}$/),
      name:z.strictObject({en:z.string().trim().min(1).max(100),es:z.string().trim().min(1).max(100)}),
      template:z.enum(channelKeys),sizes:z.array(z.tuple([z.number().int().min(1).max(8192),z.number().int().min(1).max(8192)])).min(1).max(12)}));
    if(!body.ok) return body.response;
    const d=body.data,key=d.key as ChannelKey;
    const ok=await transaction(tx=>{
      if(channelDefinition(tx,key)) return false;
      const source=channelByKey(d.template)!;
      tx.put('channelConfig',{...base(NETWORK_TENANT,'channel_'+key),channelKey:key,status:'planned',
        definition:{name:d.name,template:d.template,spec:{...source.spec,sizes:d.sizes}},changedBy:c.principal.id});
      audit(tx,actorOf(c.principal),'channel.created',key,{template:d.template});return true;
    });if(ok) refresh();return ok?json({key,status:'planned'},201):fail('duplicate',409);
  }},
  {method:'GET',path:'v1/marketplace',permission:'pricing:read',handler:async c=>{
    if(!staff(c.principal) || !marketplaceEnabled()) return fail('forbidden',403);
    return json(await read(tx=>({
      placements:tx.list('placements',p=>!!p.demo).map(p=>({id:p.id,name:p.name,tariff:p.marketplaceTariff})),
      packages:tx.list('packages').map(group=>({id:group.id,...group.definition})),
      exceptions:tx.list('bookings',b=>['exception','disputed'].includes(b.status)).map(b=>({id:b.id,status:b.status})),
      deadLetters:tx.list('automation',e=>e.state==='dead').map(e=>({id:e.id,topic:e.topic})),
      observations:tx.list('observations').map(o=>({placementId:o.placementId,...o.measurement}))
    })));
  }},
  {method:'POST',path:'v1/packages/:id',permission:'pricing:write',handler:async c=>{
    if(!staff(c.principal)) return fail('forbidden',403);
    const body=await bodyOf(c,packageChange);if(!body.ok) return body.response;
    return json(await transaction(tx=>configurePackage(tx,actorOf(c.principal),c.params[0],body.data)));
  }},
  {method:'POST',path:'v1/placements/:id/tariff',permission:'pricing:write',handler:async c=>{
    if(!staff(c.principal)) return fail('forbidden',403);
    const body=await bodyOf(c,tariffChange);if(!body.ok) return body.response;
    return json(await transaction(tx=>configureTariff(tx,actorOf(c.principal),c.params[0],body.data)));
  }},
  {method:'POST',path:'v1/placements/:id/observations',permission:'inventory:write',handler:async c=>{
    if(!staff(c.principal) || !marketplaceEnabled()) return fail('forbidden',403);
    const body=await bodyOf(c,observationSchema);if(!body.ok) return body.response;
    return json(await transaction(tx=>observe(tx,actorOf(c.principal),c.params[0],body.data)),201);
  }},
  { method: 'GET', path: 'me', permission: 'reports:read', handler: async (c) => json({ id: c.principal.id, name: c.principal.name, role: c.principal.role }) },

  { method: 'POST', path: 'v1/inventory/batch', permission: 'inventory:write', handler: async c => {
    if (!staff(c.principal)) return fail('forbidden', 403);
    const body = await bodyOf(c, inventoryBatch);
    if (!body.ok) return body.response;
    try {
      const ids = await transaction(tx => applyInventoryBatch(tx, actorOf(c.principal), body.data));
      refresh();
      return json({ids});
    } catch (error) {
      if (!(error instanceof InvalidInventoryBatch)) throw error;
      return fail(error.detail.error, error.detail.error === 'conflict' ? 409 : 422, {row:error.row, fields:error.detail.fields});
    }
  } },
  /* ---- channel availability ---- */
  { method: 'GET', path: 'channels', permission: 'inventory:read', handler: async () => json({ channels: await read((tx) => { const s = allChannelStatuses(tx); return channelDirectory(tx).map((ch) => ({ key: ch.key, name: ch.name.en, phase: ch.phase, status: s[ch.key], defaultStatus: ch.defaultStatus })); }), statuses: availabilityStatuses }) },
  { method: 'PUT', path: 'channels/:key', permission: 'channels:write', handler: async (c) => {
    const key = c.params[0] as ChannelKey;
    const definition=await read(tx=>channelDefinition(tx,key));
    if (!definition) return fail('notFound', 404);
    const b = await bodyOf(c, z.object({ status: z.enum(availabilityStatuses), note: z.string().max(300).optional() }));
    if (!b.ok) return b.response;
    // Public/third-party infrastructure may not be switched live without its permissions recorded.
    if ((b.data.status === 'available' || b.data.status === 'pilot') && definition.permissionNote) {
      const ok = await read((tx) => tx.list('locations', (l) => tx.list('placements', (p) => p.locationId === l.id && p.channelKey === key).length > 0 && l.ownerPermission && l.regulatoryPermission !== 'pending').length > 0);
      if (!ok) return fail('permissionsMissing', 409, { detail: 'Record owner (and regulatory) permission on at least one location of this channel first.' });
    }
    const record = await transaction((tx) => setChannelStatus(tx, actorOf(c.principal), key, b.data.status, b.data.note));
    refresh();
    return json({ key, status: record.status });
  } },

  /* ---- campaigns ---- */
  { method: 'GET', path: 'campaigns', permission: 'campaigns:read', handler: async (c) => json({ campaigns: await read((tx) =>
    tx.list('campaigns', (x) => x.status !== 'draft' && (staff(c.principal) || x.ownerOrgId === c.principal.orgId))
      .sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? '')).map((x) => campaignView(tx, x))) }) },
  { method: 'GET', path: 'campaigns/:id', permission: 'campaigns:read', handler: async (c) => {
    const out = await read((tx) => { const x = tx.get('campaigns', c.params[0]); return x && canAccessRecord(c.principal, 'campaigns:read', { tenantId: x.tenantId, ownerOrgId: x.ownerOrgId }) ? campaignView(tx, x, true) : null; });
    return out ? json(out) : fail('notFound', 404);
  } },
  { method: 'POST', path: 'campaigns/:id/review', permission: 'campaigns:review', handler: async (c) => {
    const b = await bodyOf(c, z.object({ decision: z.enum(['approve', 'request_changes', 'reject']), notes: z.string().max(1000).optional(), priority: z.number().int().min(1).max(10).optional() }));
    if (!b.ok) return b.response;
    const res = await transaction((tx) => {
      const x = tx.get('campaigns', c.params[0]);
      if (!x || !['submitted', 'in_review', 'changes_requested', 'quoted'].includes(x.status)) return 'state' as const;
      if (b.data.decision === 'approve') {
        // Sensitive categories need a super admin or network manager (manual compliance review).
        if (x.data.category && ['gambling', 'political', 'adult', 'tobacco-vaping'].includes(x.data.category) && !['super_admin', 'network_manager'].includes(c.principal.role)) return 'compliance' as const;
        const unmoderated = x.creativeIds.map((id) => tx.get('creatives', id)).filter((cr) => cr && cr.mime !== 'application/pdf' && cr.review !== 'approved');
        if (unmoderated.length > 0) return 'creatives' as const;
      }
      const status = b.data.decision === 'approve' ? 'approved' : b.data.decision === 'reject' ? 'rejected' : 'changes_requested';
      tx.put('campaigns', { ...x, status, reviewNotes: b.data.notes, priority: b.data.priority ?? x.priority, updatedAt: nowIso() });
      audit(tx, actorOf(c.principal), `campaign.${b.data.decision}`, x.id);
      return 'ok' as const;
    });
    if (res === 'state') return fail('badState', 409);
    if (res === 'compliance') return fail('complianceReviewRequired', 403);
    if (res === 'creatives') return fail('creativesNotApproved', 409);
    void notifyAdvertiser(c.params[0], 'Your campaign has been reviewed', 'Su campaña ha sido revisada');
    return json({ ok: true });
  } },
  { method: 'POST', path: 'campaigns/:id/placements', permission: 'campaigns:manage', handler: async (c) => {
    const b = await bodyOf(c, z.object({ placementIds: z.array(z.string().max(60)).max(50) }));
    if (!b.ok) return b.response;
    const res = await transaction((tx) => {
      const x = tx.get('campaigns', c.params[0]);
      if (!x || b.data.placementIds.some((id) => !tx.get('placements', id))) return false;
      tx.put('campaigns', { ...x, placementIds: b.data.placementIds, updatedAt: nowIso() });
      audit(tx, actorOf(c.principal), 'campaign.placements_set', x.id, { count: b.data.placementIds.length });
      return true;
    });
    return res ? json({ ok: true }) : fail('notFound', 404);
  } },
  { method: 'POST', path: 'campaigns/:id/quote', permission: 'pricing:write', handler: async (c) => {
    const b = await bodyOf(c, z.object({ lines: z.array(z.object({ placementId: z.string().optional(), description: z.string().max(200), model: z.enum(commercialModels), quantity: z.number().positive(), unitCents: z.number().int().nonnegative() })).optional(), currency: z.string().regex(/^[A-Z]{3}$/).optional(), validUntil: z.string().datetime().optional(), note: z.string().max(500).optional() }));
    if (!b.ok) return b.response;
    const res = await transaction((tx) => {
      const x = tx.get('campaigns', c.params[0]);
      if (!x || !['approved', 'quoted'].includes(x.status)) return null;
      const est = estimate(tx, x);
      const lines = b.data.lines?.map((l) => ({ ...l, totalCents: Math.round(l.quantity * l.unitCents) })) ?? est.lines;
      const currency = b.data.currency ?? est.currency;
      if (lines.length === 0 || !currency) return 'nolines' as const;
      return createQuote(tx, actorOf(c.principal), x, { lines, currency, validUntil: b.data.validUntil, note: b.data.note });
    });
    if (res === null) return fail('badState', 409);
    if (res === 'nolines') return fail('noPricing', 422, { detail: 'No rate cards apply; supply explicit lines and a currency.' });
    return json({ quoteId: res.id, totalCents: res.totalCents, currency: res.currency }, 201);
  } },
  { method: 'POST', path: 'campaigns/:id/quote/send', permission: 'pricing:write', handler: async (c) => {
    // Publishes the draft quotation to the advertiser's portal, where they can accept or decline it.
    const q = await transaction((tx) => sendQuote(tx, actorOf(c.principal), c.params[0]));
    if (!q) return fail('noQuote', 409);
    void notifyAdvertiser(c.params[0], 'A quotation is ready for your review', 'Tiene un presupuesto listo para revisar');
    return json({ sent: true, quoteId: q.id });
  } },
  { method: 'POST', path: 'campaigns/:id/accept-quote', permission: 'campaigns:manage', handler: async (c) => {
    const res = await transaction((tx) => {
      const x = tx.get('campaigns', c.params[0]);
      const q = x?.quoteId ? tx.get('quotes', x.quoteId) : undefined;
      if (!x || !q || tx.get('bookings',q.id)) return false;
      tx.put('quotes', { ...q, status: 'accepted', updatedAt: nowIso() });
      tx.put('campaigns', { ...x, status: 'approved', quoteAccepted: true, updatedAt: nowIso() });
      tx.put('invoices', { ...base(x.tenantId, newId('inv')), quoteId: q.id, campaignId: x.id, ownerOrgId: x.ownerOrgId, status: 'issued', totalCents: q.totalCents, currency: q.currency });
      audit(tx, actorOf(c.principal), 'quote.accepted', q.id, { recordedBy: 'staff' });
      return true;
    });
    return res ? json({ ok: true }) : fail('noQuote', 409);
  } },
  { method: 'POST', path: 'campaigns/:id/verify-payment', permission: 'finance:write', handler: async (c) => {
    // Recording a payment received OUTSIDE this system (bank transfer, etc.). No payment is collected here.
    const b = await bodyOf(c, z.object({ reference: z.string().max(100).optional() }));
    if (!b.ok) return b.response;
    const res = await transaction((tx) => {
      const x = tx.get('campaigns', c.params[0]);
      const inv = tx.list('invoices', (i) => i.campaignId === c.params[0] && i.status === 'issued')[0];
      if (!x || !inv || tx.get('bookings',inv.quoteId)) return false;
      tx.put('invoices', { ...inv, status: 'paid', paymentVerifiedBy: c.principal.id, paymentVerifiedAt: nowIso(), reference: b.data.reference, updatedAt: nowIso() });
      tx.put('campaigns', { ...x, paymentVerified: true, updatedAt: nowIso() });
      audit(tx, actorOf(c.principal), 'payment.verified', inv.id, { totalCents: inv.totalCents });
      return true;
    });
    return res ? json({ ok: true }) : fail('noInvoice', 409);
  } },
  { method: 'POST', path: 'campaigns/:id/suspend', permission: 'campaigns:suspend', handler: async (c) => {
    const b = await bodyOf(c, z.object({ reason: z.string().min(3).max(300) }));
    if (!b.ok) return b.response;
    try { await transaction((tx) => suspendCampaign(tx, actorOf(c.principal), c.params[0], b.data.reason)); } catch { return fail('notFound', 404); }
    return json({ suspended: true });
  } },
  { method: 'POST', path: 'campaigns/:id/reinstate', permission: 'campaigns:suspend', handler: async (c) => {
    const res = await transaction((tx) => { const x = tx.get('campaigns', c.params[0]); if (!x || x.status !== 'suspended') return false; tx.put('campaigns', { ...x, status: 'approved', suspendedReason: undefined, updatedAt: nowIso() }); audit(tx, actorOf(c.principal), 'campaign.reinstated', x.id); return true; });
    return res ? json({ ok: true }) : fail('badState', 409);
  } },
  { method: 'POST', path: 'creatives/:id/moderate', permission: 'creatives:moderate', handler: async (c) => {
    const b = await bodyOf(c, z.object({ decision: z.enum(['approved', 'rejected']), notes: z.string().max(500).optional() }));
    if (!b.ok) return b.response;
    const res = await transaction((tx) => {
      const cr = tx.get('creatives', c.params[0]);
      if (!cr) return 'missing' as const;
      if (b.data.decision === 'approved' && cr.scan !== 'clean') return 'scan' as const;
      tx.put('creatives', { ...cr, review: b.data.decision, reviewNotes: b.data.notes, updatedAt: nowIso() });
      audit(tx, actorOf(c.principal), `creative.${b.data.decision}`, cr.id);
      return 'ok' as const;
    });
    if (res === 'missing') return fail('notFound', 404);
    if (res === 'scan') return fail('scanRequired', 409, { detail: 'A creative cannot be approved until it has passed the malware scan.' });
    return json({ ok: true });
  } },

  /* ---- media partners ---- */
  { method: 'GET', path: 'partners/applications', permission: 'partners:read', handler: async () => json({ applications: await read((tx) => tx.list('applications', (a) => a.status !== 'pending_verification').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((a) => ({ id: a.id, industry: a.industry, status: a.status, createdAt: a.createdAt, data: a.data, files: a.fileIds.length }))) }) },
  { method: 'POST', path: 'partners/applications/:id/review', permission: 'partners:review', handler: async (c) => {
    const b = await bodyOf(c, z.object({ decision: z.enum(['in_review', 'approved', 'rejected']) }));
    if (!b.ok) return b.response;
    const res = await transaction((tx) => {
      const a = tx.get('applications', c.params[0]);
      if (!a || !a.emailVerified) return null;
      tx.put('applications', { ...a, status: b.data.decision, updatedAt: nowIso() });
      let partnerId: string | undefined;
      if (b.data.decision === 'approved' && !tx.list('partners', (p) => p.applicationId === a.id).length) {
        const d = a.data as Record<string, string>;
        partnerId = newId('par');
        tx.put('partners', { ...base(NETWORK_TENANT, partnerId), name: String(d.company), industry: a.industry, country: String(d.countries), cities: String(d.cities).split(',').map((s) => s.trim()).filter(Boolean), status: 'onboarding', applicationId: a.id });
      }
      audit(tx, actorOf(c.principal), `partner.${b.data.decision}`, a.id);
      return { partnerId };
    });
    return res ? json(res) : fail('notFound', 404);
  } },

  /* ---- inventory ---- */
  { method: 'GET', path: 'inventory/tree', permission: 'inventory:read', handler: async (c) => json({ tree: await read((tx) => (staff(c.principal) ? buildTree(tx) : pruneTreeToPartner(buildTree(tx), c.principal.orgId ?? ''))) }) },
  { method: 'GET', path: 'inventory/:kind/:id', permission: 'inventory:read', handler: async (c) => {
    if (!staff(c.principal) || !isKind(c.params[0])) return fail('notFound', 404);
    const v = await read((tx) => recordView(tx, c.params[0] as Kind, c.params[1]));
    return v ? json(v) : fail('notFound', 404);
  } },
  { method: 'POST', path: 'inventory/:kind', permission: 'inventory:write', handler: async (c) => {
    if (!isKind(c.params[0])) return fail('notFound', 404);
    const b = await readJson<unknown>(c.request);
    if (!b.ok) return b.response;
    const r = await transaction((tx) => createRecord(tx, actorOf(c.principal), c.params[0] as Kind, b.data));
    if (r.ok) refresh();
    return inventoryResponse(r, 201);
  } },
  { method: 'PATCH', path: 'inventory/:kind/:id', permission: 'inventory:write', handler: async (c) => {
    if (!isKind(c.params[0])) return fail('notFound', 404);
    const b = await readJson<unknown>(c.request);
    if (!b.ok) return b.response;
    const r = await transaction((tx) => updateRecord(tx, actorOf(c.principal), c.params[0] as Kind, c.params[1], b.data));
    if (r.ok) refresh();
    return inventoryResponse(r, 200);
  } },
  { method: 'DELETE', path: 'inventory/:kind/:id', permission: 'inventory:write', handler: async (c) => {
    if (!isKind(c.params[0])) return fail('notFound', 404);
    const r = await transaction((tx) => deleteRecord(tx, actorOf(c.principal), c.params[0] as Kind, c.params[1]));
    if (r.ok) refresh();
    return inventoryResponse(r, 200);
  } },
  { method: 'POST', path: 'inventory/screens/:id/credentials', permission: 'inventory:write', handler: async (c) => {
    const res = await transaction((tx) => { const s = tx.get('screens', c.params[0]); return s ? issueDeviceCredentials(tx, actorOf(c.principal), s) : null; });
    // Shown once; only a hash is stored.
    return res ? json({ deviceToken: res.token, manifestKey: res.manifestKey, note: 'Store these now; they cannot be shown again.' }, 201) : fail('notFound', 404);
  } },

  /* ---- pricing (data, never code) ---- */
  { method: 'GET', path: 'rate-cards', permission: 'pricing:read', handler: async () => json({ rateCards: await read((tx) => tx.list('rateCards')) }) },
  { method: 'POST', path: 'rate-cards', permission: 'pricing:write', handler: async (c) => {
    const b = await readJson<unknown>(c.request);
    if (!b.ok) return b.response;
    return inventoryResponse(await transaction((tx) => createRateCard(tx, actorOf(c.principal), b.data)), 201);
  } },
  { method: 'PATCH', path: 'rate-cards/:id', permission: 'pricing:write', handler: async (c) => {
    const b = await readJson<unknown>(c.request);
    if (!b.ok) return b.response;
    return inventoryResponse(await transaction((tx) => updateRateCard(tx, actorOf(c.principal), c.params[0], b.data)), 200);
  } },
  { method: 'DELETE', path: 'rate-cards/:id', permission: 'pricing:write', handler: async (c) => inventoryResponse(await transaction((tx) => deleteRateCard(tx, actorOf(c.principal), c.params[0])), 200) },
  { method: 'GET', path: 'statements/:partnerId', permission: 'finance:read', handler: async (c) => {
    // A partner may only read its own statement; staff with finance access may read any.
    if (!staff(c.principal) && c.params[0] !== c.principal.orgId) return fail('notFound', 404);
    const from = c.sp.get('from') ?? new Date(Date.now() - 30 * 86_400_000).toISOString();
    const to = c.sp.get('to') ?? nowIso();
    return json(await read((tx) => partnerStatement(tx, c.params[0], from, to)));
  } },

  /* ---- CRM & outreach ---- */
  { method: 'GET', path: 'leads', permission: 'leads:read', handler: async (c) => {
    const segment = c.sp.get('segment');
    return json({ leads: await read((tx) => tx.list('leads', (l) => !segment || l.segment === segment).sort((a, b) => b.createdAt.localeCompare(a.createdAt))) });
  } },
  { method: 'POST', path: 'leads', permission: 'leads:write', handler: async (c) => {
    const b = await bodyOf(c, leadSchema);
    if (!b.ok) return b.response;
    const rec = await transaction((tx) => { const l = tx.put('leads', { ...base(NETWORK_TENANT, newId('led')), ...b.data, notes: [] }); audit(tx, actorOf(c.principal), 'lead.created', l.id, { segment: l.segment }); return l; });
    return json({ id: rec.id }, 201);
  } },
  { method: 'PATCH', path: 'leads/:id', permission: 'leads:write', handler: async (c) => {
    const b = await bodyOf(c, leadSchema.partial());
    if (!b.ok) return b.response;
    const res = await transaction((tx) => { const l = tx.get('leads', c.params[0]); if (!l) return false; tx.put('leads', { ...l, ...b.data, updatedAt: nowIso() }); audit(tx, actorOf(c.principal), 'lead.updated', l.id); return true; });
    return res ? json({ ok: true }) : fail('notFound', 404);
  } },
  { method: 'POST', path: 'leads/:id/notes', permission: 'leads:write', handler: async (c) => {
    const b = await bodyOf(c, z.object({ text: z.string().min(1).max(1000) }));
    if (!b.ok) return b.response;
    const res = await transaction((tx) => { const l = tx.get('leads', c.params[0]); if (!l) return false; tx.put('leads', { ...l, notes: [...l.notes, { at: nowIso(), by: c.principal.id, text: b.data.text }], updatedAt: nowIso() }); return true; });
    return res ? json({ ok: true }) : fail('notFound', 404);
  } },
  { method: 'POST', path: 'leads/:id/outreach', permission: 'leads:write', handler: async (c) => {
    // Creates a DRAFT from the segment template. Nothing is sent.
    const res = await transaction((tx) => {
      const l = tx.get('leads', c.params[0]);
      const t = l && templateFor(l.segment as never);
      if (!l || !t) return null;
      const h = emailHash(l.email ?? '');
      const url = `${publicBase()}/api/media-network/unsubscribe?h=${h}&t=${encodeURIComponent(signToken('unsubscribe', h, Date.now() + 10 * 365 * 86_400_000))}`;
      const msg = renderTemplate(t, l.language, { contact_name: l.contactName, organisation: l.organisation, lawful_basis: lawfulBasisText(l), unsubscribe_url: url });
      const o = tx.put('outreach', { ...base(NETWORK_TENANT, newId('out')), leadId: l.id, templateKey: t.key, language: l.language, ...msg, status: 'draft' });
      audit(tx, actorOf(c.principal), 'outreach.drafted', o.id, { template: t.key });
      return o;
    });
    return res ? json({ id: res.id, subject: res.subject, body: res.body, status: res.status }, 201) : fail('notFound', 404);
  } },
  { method: 'GET', path: 'outreach', permission: 'leads:read', handler: async () => json({ outreach: await read((tx) => tx.list('outreach').sort((a, b) => b.createdAt.localeCompare(a.createdAt))) }) },
  { method: 'POST', path: 'outreach/:id/approve', permission: 'outreach:approve', handler: async (c) => {
    const b = await bodyOf(c, z.object({ subject: z.string().max(200).optional(), body: z.string().max(6000).optional() }));
    if (!b.ok) return b.response;
    const res = await transaction((tx) => { const o = tx.get('outreach', c.params[0]); if (!o || o.status === 'sent') return false; tx.put('outreach', { ...o, subject: (b.data.subject ?? o.subject).replace(/[\r\n]+/g, ' '), body: b.data.body ?? o.body, status: 'approved', approvedBy: c.principal.id, updatedAt: nowIso() }); audit(tx, actorOf(c.principal), 'outreach.approved', o.id); return true; });
    return res ? json({ ok: true }) : fail('notFound', 404);
  } },
  { method: 'POST', path: 'outreach/:id/send', permission: 'outreach:send', handler: async (c) => {
    if (!mailerReady()) return fail('mailNotConfigured', 503);
    const prep = await transaction((tx) => {
      const o = tx.get('outreach', c.params[0]);
      const l = o && tx.get('leads', o.leadId);
      if (!o || !l) return null;
      const gate = evaluateOutreach(l, tx.list('suppression'), o);
      if (!gate.ok) { tx.put('outreach', { ...o, status: 'blocked', blockedReason: gate.reasons.join(' '), updatedAt: nowIso() }); audit(tx, actorOf(c.principal), 'outreach.blocked', o.id, { reasons: gate.reasons.length }); return { blocked: gate.reasons }; }
      return { o, to: l.email! };
    });
    if (!prep) return fail('notFound', 404);
    if ('blocked' in prep) return fail('blocked', 422, { reasons: prep.blocked });
    const unsub = /https?:\/\/\S*unsubscribe\S*/.exec(prep.o.body)?.[0];
    try {
      await sendMail({ to: prep.to, subject: prep.o.subject, text: prep.o.body, headers: unsub ? { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : undefined });
    } catch { return fail('delivery', 503); }
    await transaction((tx) => {
      const o = tx.get('outreach', prep.o.id)!;
      tx.put('outreach', { ...o, status: 'sent', sentAt: nowIso(), updatedAt: nowIso() });
      const l = tx.get('leads', o.leadId)!;
      tx.put('leads', { ...l, status: l.status === 'new' ? 'contacted' : l.status, notes: [...l.notes, { at: nowIso(), by: c.principal.id, text: `Outreach email sent (${o.templateKey}).` }] });
      audit(tx, actorOf(c.principal), 'outreach.sent', o.id);
    });
    return json({ sent: true });
  } },
  { method: 'GET', path: 'suppression', permission: 'leads:read', handler: async () => json({ count: await read((tx) => tx.list('suppression').length) }) },
  { method: 'POST', path: 'suppression', permission: 'leads:write', handler: async (c) => {
    const b = await bodyOf(c, z.object({ email: z.email().max(254), reason: z.enum(['complaint', 'bounce', 'manual']).default('manual') }));
    if (!b.ok) return b.response;
    await transaction((tx) => { const h = emailHash(b.data.email); if (!tx.list('suppression', (s) => s.emailHash === h).length) tx.put('suppression', { ...base(NETWORK_TENANT, newId('sup')), emailHash: h, reason: b.data.reason }); audit(tx, actorOf(c.principal), 'suppression.added'); });
    return json({ ok: true }, 201);
  } },

  /* ---- reporting, audit, privacy ---- */
  { method: 'GET', path: 'reports/summary', permission: 'reports:read', handler: async (c) => json(await read((tx) => {
    const own = (x: { ownerOrgId?: string }) => staff(c.principal) || x.ownerOrgId === c.principal.orgId;
    const campaigns = tx.list('campaigns', (x) => x.status !== 'draft' && own(x));
    const ids = new Set(campaigns.map((x) => x.id));
    const events = tx.list('events', (e) => ids.has(e.campaignId));
    return {
      campaigns: campaigns.reduce<Record<string, number>>((m, x) => { m[x.status] = (m[x.status] ?? 0) + 1; return m; }, {}),
      // The three measurement tiers are reported separately and are never summed or converted.
      measurement: {
        estimatedAudience: { value: staff(c.principal) ? tx.list('placements').reduce((s, p) => s + (p.estimatedWeeklyAudience ?? 0), 0) : null, kind: 'estimate (weekly planning figure)' },
        measuredImpressions: { value: events.filter((e) => e.kind === 'measured_impression').length, kind: 'measured (website beacon)' },
        clicks: { value: events.filter((e) => e.kind === 'click').length, kind: 'measured (website beacon)' },
        verifiedPlaybacks: { value: events.filter((e) => e.kind === 'verified_playback').length, kind: 'verified (device proof-of-play)' },
      },
      devices: staff(c.principal) ? tx.list('screens').map((s) => ({ id: s.id, name: s.name, status: s.status, lastSeenAt: s.lastSeenAt })) : [],
    };
  })) },
  { method: 'GET', path: 'audit', permission: 'audit:read', handler: async (c) => {
    const limit = Math.min(500, Number(c.sp.get('limit')) || 100);
    return json(await read((tx) => { const all = tx.list('audit'); return { chain: verifyAuditChain(all), entries: all.sort((a, b) => b.seq - a.seq).slice(0, limit).map(({ seq, at, actor, role, action, target, detail }) => ({ seq, at, actor, role, action, target, detail })) }; }));
  } },
  { method: 'GET', path: 'privacy/requests', permission: 'privacy:manage', handler: async () => json({ requests: await read((tx) => tx.list('dataRequests').sort((a, b) => a.dueBy.localeCompare(b.dueBy))) }) },
  { method: 'POST', path: 'privacy/requests/:id/complete', permission: 'privacy:manage', handler: async (c) => {
    const res = await transaction((tx) => { const r = tx.get('dataRequests', c.params[0]); if (!r) return false; tx.put('dataRequests', { ...r, status: 'completed', updatedAt: nowIso() }); audit(tx, actorOf(c.principal), 'privacy.request_completed', r.id); return true; });
    return res ? json({ ok: true }) : fail('notFound', 404);
  } },
  { method: 'POST', path: 'privacy/export', permission: 'privacy:manage', handler: async (c) => {
    const b = await bodyOf(c, z.object({ email: z.email() }));
    if (!b.ok) return b.response;
    const data = await transaction((tx) => { audit(tx, actorOf(c.principal), 'privacy.subject_exported'); return exportSubject(tx, b.data.email); });
    return json(data);
  } },
  { method: 'POST', path: 'privacy/erase', permission: 'privacy:manage', handler: async (c) => {
    const b = await bodyOf(c, z.object({ email: z.email() }));
    if (!b.ok) return b.response;
    return json(await transaction((tx) => eraseSubject(tx, actorOf(c.principal), b.data.email)));
  } },
  { method: 'POST', path: 'privacy/retention', permission: 'privacy:manage', handler: async () => json(await transaction((tx) => applyRetention(tx))) },

  /* ---- demonstration data (never on production) ---- */
  { method: 'POST', path: 'demo/seed', permission: 'demo:seed', handler: async (c) => {
    if (process.env.NODE_ENV === 'production' && process.env.MEDIA_NETWORK_ALLOW_DEMO !== '1') return fail('disabledInProduction', 403);
    const res = await transaction((tx) => seedDemo(tx, actorOf(c.principal), 'pilot'));
    if (res.seeded) refresh();
    return json({ ...res }, res.seeded ? 201 : 200);
  } },
];

function match(def: RouteDef, method: string, segments: string[]): string[] | null {
  if (def.method !== method) return null;
  const parts = def.path.split('/');
  if (parts.length !== segments.length) return null;
  const params: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].startsWith(':')) params.push(decodeURIComponent(segments[i]));
    else if (parts[i] !== segments[i]) return null;
  }
  return params;
}

async function dispatch(request: Request, segments: string[]) {
  const method = request.method;
  // Static segments (e.g. inventory/tree) are registered before parameterised ones, so first match wins.
  const found = routes.map((def) => ({ def, params: match(def, method, segments) })).find((m) => m.params);
  const auth = authenticate(request);
  if (!auth.ok) return fail(auth.error, auth.status);
  if (!found) return fail('notFound', 404);
  if (!can(auth.principal, found.def.permission)) return fail('forbidden', 403);
  // Browser-originated writes must come from our own origin; API clients (no Origin header) are authenticated by key.
  if (method !== 'GET' && request.headers.get('origin')) {
    const { hasTrustedOrigin } = await import('@/lib/media-network/security');
    if (!hasTrustedOrigin(request)) return fail('origin', 403);
  }
  try {
    return await found.def.handler({ request, principal: auth.principal, params: found.params!, sp: new URL(request.url).searchParams });
  } catch (e) {
    if(e instanceof BookingError) return fail(e.message,409);
    return fail('server', 500);
  }
}

type RouteCtx = { params: Promise<{ path: string[] }> };
export const GET = async (r: Request, { params }: RouteCtx) => dispatch(r, (await params).path);
export const POST = async (r: Request, { params }: RouteCtx) => dispatch(r, (await params).path);
export const PUT = async (r: Request, { params }: RouteCtx) => dispatch(r, (await params).path);
export const PATCH = async (r: Request, { params }: RouteCtx) => dispatch(r, (await params).path);
export const DELETE = async (r: Request, { params }: RouteCtx) => dispatch(r, (await params).path);

