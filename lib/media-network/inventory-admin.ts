import { z } from 'zod';
import { adCategories } from './catalog.ts';
import { audit, type Actor } from './audit.ts';
import { channelDefinition, placementBlockers } from './inventory.ts';
import {channelIdSchema} from './schemas.ts';
import type { Location, PartnerOrg, Placement, RateCard, Screen } from './records.ts';
import { newId } from './security.ts';
import { base, nowIso, type Tx } from './store.ts';
import { isValidTimeZone } from './time.ts';
import { adapterKinds, availabilityStatuses, commercialModels, NETWORK_TENANT, partnerIndustries } from './types.ts';

/**
 * Administrative management of the inventory hierarchy (partner → location → screen/website → placement) and of rate cards.
 * Everything here validates for CONSISTENCY, not just shape: a website screen needs a registered domain and the website tag, a
 * physical screen must not have one, a website channel needs a website screen, and measurement flags must be something the
 * hardware can actually do. Deleting is only allowed when nothing depends on the record; otherwise retire it (status "disabled").
 */
export type Kind = 'partners' | 'locations' | 'screens' | 'placements';
export const kinds: Kind[] = ['partners', 'locations', 'screens', 'placements'];

export type Fail = { ok: false; error: 'validation' | 'notFound' | 'conflict'; fields?: Record<string, string>; detail?: string };
export type Ok = { ok: true; id: string };

const text = (min: number, max: number) => z.string().trim().min(min, `Enter at least ${min} characters`).max(max, `At most ${max} characters`);
const tz = z.string().refine(isValidTimeZone, 'Not a valid time zone (e.g. Europe/Madrid)');
const status = z.enum(availabilityStatuses);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM');
const hours = z.array(z.object({ start: hhmm, end: hhmm, days: z.array(z.number().int().min(0).max(6)).max(7).optional() })).max(14);
const category = z.enum(adCategories);

/** A bare registrable host like "example.com" — no scheme, path, port or wildcard. `localhost` only outside production. */
export const domainSchema = z.string().trim().toLowerCase().max(253).refine((d) => {
  if (d === 'localhost') return process.env.NODE_ENV !== 'production';
  return /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d);
}, 'Enter a bare domain such as example.com (no https://, path, port or wildcard)');

const partnerBase = z.object({ name: text(2, 150), industry: z.enum(partnerIndustries), country: text(2, 80), cities: z.array(text(2, 80)).min(1, 'Add at least one city').max(50), contractRef: z.string().trim().max(100).optional() });
const locationBase = z.object({
  name: text(2, 150), country: text(2, 80), city: text(2, 80), status, ownerPermission: z.boolean(),
  regulatoryPermission: z.enum(['not_required', 'pending', 'granted']), permitRef: z.string().trim().max(100).optional(), timeZone: tz,
});
const screenBase = z.object({
  kind: z.enum(['screen', 'website']), name: text(2, 150), adapter: z.enum(adapterKinds), status,
  width: z.number().int().min(1).max(20000).optional(), height: z.number().int().min(1).max(20000).optional(), domain: domainSchema.optional(),
});
const measurement = z.object({ proofOfPlay: z.boolean(), impressions: z.boolean(), clicks: z.boolean() });
const placementBase = z.object({
  name: text(2, 150), status, maxConcurrentCampaigns: z.number().int().min(1).max(100), loopSeconds: z.number().int().min(5).max(3600),
  hours, timeZone: tz, allowedCategories: z.array(category).max(30), restrictedCategories: z.array(category).max(30), measurement,
  estimatedWeeklyAudience: z.number().int().min(0).max(100_000_000).optional(),
});

const schemas = {
  partners: { create: partnerBase, patch: partnerBase.partial().extend({ status: z.enum(['applicant', 'onboarding', 'active', 'paused', 'offboarded']).optional() }) },
  locations: { create: locationBase.partial({ status: true, ownerPermission: true, regulatoryPermission: true, timeZone: true, permitRef: true }).extend({ partnerId: z.string().min(3).max(60) }), patch: locationBase.partial() },
  screens: { create: screenBase.partial({ status: true, adapter: true }).extend({ locationId: z.string().min(3).max(60) }), patch: screenBase.omit({ kind: true }).partial() },
  placements: { create: placementBase.partial({ status: true, maxConcurrentCampaigns: true, loopSeconds: true, hours: true, timeZone: true, allowedCategories: true, restrictedCategories: true, measurement: true }).extend({ screenId: z.string().min(3).max(60), channelKey: channelIdSchema }), patch: placementBase.partial() },
} as const;

const issues = (e: z.ZodError) => Object.fromEntries(e.issues.map((i) => [i.path.join('.') || 'form', i.message]));
const bad = (fields: Record<string, string>): Fail => ({ ok: false, error: 'validation', fields });

/* ---------- cross-field rules (applied to the MERGED record) ---------- */
function screenRules(s: Pick<Screen, 'kind' | 'adapter' | 'domain'>): Record<string, string> {
  const f: Record<string, string> = {};
  if (s.kind === 'website') {
    if (!s.domain) f.domain = 'A website needs its registered domain; only that domain may request and measure ads.';
    if (s.adapter !== 'website-tag') f.adapter = 'A website uses the "website-tag" adapter.';
  } else {
    if (s.domain) f.domain = 'Only websites have a domain.';
    if (s.adapter === 'website-tag') f.adapter = 'The website tag is for websites; choose a player or manual operation.';
  }
  return f;
}
function placementRules(tx:Tx,p: Pick<Placement, 'channelKey' | 'allowedCategories' | 'restrictedCategories' | 'measurement'>, screen: Screen): Record<string, string> {
  const f: Record<string, string> = {};
  const web=channelDefinition(tx,p.channelKey)?.adapter==='website-tag';
  if(web !== (screen.kind==='website')) f.channelKey=web?'This channel needs a website.':'Choose a channel that supports website placements.';
  if (p.allowedCategories.some((c) => p.restrictedCategories.includes(c))) f.restrictedCategories = 'A category cannot be both allowed and restricted.';
  if (screen.kind === 'website' && p.measurement.proofOfPlay) f['measurement.proofOfPlay'] = 'Websites report impressions and clicks, not playbacks.';
  if (screen.kind === 'screen' && (p.measurement.impressions || p.measurement.clicks)) f['measurement.impressions'] = 'Screens report verified playbacks (proof-of-play); impressions and clicks are for websites.';
  return f;
}

/* ---------- create ---------- */
export function createRecord(tx: Tx, actor: Actor, kind: Kind, input: unknown): Ok | Fail {
  const parsed = schemas[kind].create.safeParse(input);
  if (!parsed.success) return bad(issues(parsed.error));
  const d = parsed.data as Record<string, unknown>;

  if (kind === 'partners') {
    const rec = tx.put('partners', { ...base(NETWORK_TENANT, newId('par')), ...(d as Omit<PartnerOrg, 'id'>), status: 'onboarding' } as PartnerOrg);
    audit(tx, actor, 'inventory.partner_created', rec.id);
    return { ok: true, id: rec.id };
  }
  if (kind === 'locations') {
    if (!tx.get('partners', d.partnerId as string)) return bad({ partnerId: 'Choose an existing partner.' });
    const rec = tx.put('locations', { ...base(NETWORK_TENANT, newId('loc')), status: 'planned', ownerPermission: false, regulatoryPermission: 'pending', timeZone: 'Europe/Madrid', ...(d as object) } as Location);
    audit(tx, actor, 'inventory.location_created', rec.id);
    return { ok: true, id: rec.id };
  }
  if (kind === 'screens') {
    if (!tx.get('locations', d.locationId as string)) return bad({ locationId: 'Choose an existing location.' });
    const adapter = (d.adapter as Screen['adapter'] | undefined) ?? (d.kind === 'website' ? 'website-tag' : 'browser-signage-player');
    const merged = { kind: d.kind as Screen['kind'], adapter, domain: d.domain as string | undefined };
    const rules = screenRules(merged);
    if (Object.keys(rules).length) return bad(rules);
    const rec = tx.put('screens', { ...base(NETWORK_TENANT, newId('scr')), status: 'planned', ...(d as object), adapter } as Screen);
    audit(tx, actor, 'inventory.screen_created', rec.id);
    return { ok: true, id: rec.id };
  }
  const screen = tx.get('screens', d.screenId as string);
  if(!channelDefinition(tx,d.channelKey as Placement['channelKey'])) return bad({channelKey:'Choose a registered channel.'});
  if (!screen) return bad({ screenId: 'Choose an existing screen or website.' });
  const loc = tx.get('locations', screen.locationId);
  const record = {
    status: 'planned', maxConcurrentCampaigns: 1, loopSeconds: 60, hours: [], allowedCategories: [], restrictedCategories: [],
    measurement: screen.kind === 'website' ? { proofOfPlay: false, impressions: true, clicks: true } : { proofOfPlay: true, impressions: false, clicks: false },
    ...(d as object), timeZone: (d.timeZone as string | undefined) ?? loc?.timeZone ?? 'Europe/Madrid',
  } as unknown as Omit<Placement, 'id' | 'tenantId' | 'createdAt' | 'updatedAt' | 'locationId'>;
  const rules = placementRules(tx,record as Placement, screen);
  if (Object.keys(rules).length) return bad(rules);
  const rec = tx.put('placements', { ...base(NETWORK_TENANT, newId('plc')), ...record, locationId: screen.locationId } as Placement);
  audit(tx, actor, 'inventory.placement_created', rec.id);
  return { ok: true, id: rec.id };
}

/* ---------- update ---------- */
export function updateRecord(tx: Tx, actor: Actor, kind: Kind, id: string, input: unknown): Ok | Fail {
  const existing = tx.get(kind, id);
  if (!existing) return { ok: false, error: 'notFound' };
  const parsed = schemas[kind].patch.safeParse(input);
  if (!parsed.success) return bad(issues(parsed.error));
  const patch = Object.fromEntries(Object.entries(parsed.data).filter(([, v]) => v !== undefined));
  if (Object.keys(patch).length === 0) return bad({ form: 'Nothing to change.' });

  if (kind === 'screens') {
    const merged = { ...(existing as Screen), ...patch } as Screen;
    const rules = screenRules(merged);
    if (Object.keys(rules).length) return bad(rules);
  }
  if (kind === 'placements') {
    const p = { ...(existing as Placement), ...patch } as Placement;
    const screen = tx.get('screens', p.screenId);
    const rules = screen ? placementRules(tx,p, screen) : {};
    if (Object.keys(rules).length) return bad(rules);
  }
  tx.put(kind, { ...existing, ...patch, updatedAt: nowIso() } as never);
  audit(tx, actor, `inventory.${kind.slice(0, -1)}_updated`, id, { fields: Object.keys(patch), ...('status' in patch ? { status: patch.status } : {}) });
  return { ok: true, id };
}

/* ---------- delete (only when nothing depends on it) ---------- */
export function dependents(tx: Tx, kind: Kind, id: string): string[] {
  const out: string[] = [];
  if (kind === 'partners') { const n = tx.list('locations', (l) => l.partnerId === id).length; if (n) out.push(`${n} location(s)`); }
  if (kind === 'locations') { const n = tx.list('screens', (s) => s.locationId === id).length; if (n) out.push(`${n} screen(s)/website(s)`); }
  if (kind === 'screens') { const n = tx.list('placements', (p) => p.screenId === id).length; if (n) out.push(`${n} placement(s)`); }
  if (kind === 'placements') {
    const c = tx.list('campaigns', (x) => x.placementIds.includes(id)).length; if (c) out.push(`${c} campaign(s) that were assigned to it`);
    const e = tx.list('events', (x) => x.placementId === id).length; if (e) out.push(`${e} measurement record(s)`);
    const r = tx.list('rateCards', (x) => x.placementId === id).length; if (r) out.push(`${r} rate card(s) — delete them first`);
  }
  return out;
}

export function deleteRecord(tx: Tx, actor: Actor, kind: Kind, id: string): Ok | Fail {
  if (!tx.get(kind, id)) return { ok: false, error: 'notFound' };
  const deps = dependents(tx, kind, id);
  if (deps.length) return { ok: false, error: 'conflict', detail: `Cannot delete: it still has ${deps.join(', ')}. Retire it instead by setting its status to "disabled".` };
  tx.remove(kind, id);
  audit(tx, actor, `inventory.${kind.slice(0, -1)}_deleted`, id);
  return { ok: true, id };
}

/* ---------- read one (no secrets) ---------- */
export function recordView(tx: Tx, kind: Kind, id: string) {
  const rec = tx.get(kind, id);
  if (!rec) return null;
  if (kind === 'screens') {
    const { deviceTokenHash, ...rest } = rec as Screen;
    return { kind, record: { ...rest, paired: Boolean(deviceTokenHash) }, dependents: dependents(tx, kind, id) };
  }
  if (kind === 'placements') {
    const p = rec as Placement;
    return {
      kind, record: p, dependents: dependents(tx, kind, id),
      // Why this placement cannot take a live campaign right now (empty = it can).
      blockers: placementBlockers(tx, p),
      rateCards: tx.list('rateCards', (r) => r.placementId === id),
    };
  }
  return { kind, record: rec, dependents: dependents(tx, kind, id) };
}

/* ---------- rate cards ---------- */
const rateBase = z.object({
  placementId: z.string().min(3).max(60).optional(), channelKey: channelIdSchema.optional(), model: z.enum(commercialModels),
  currency: z.string().regex(/^[A-Z]{3}$/, 'Three-letter currency code, e.g. EUR'), amountCents: z.number().int().min(0).max(100_000_000_00),
  label: z.string().trim().max(100).optional(), partnerSharePct: z.number().min(0).max(100).optional(),
});

export function createRateCard(tx: Tx, actor: Actor, input: unknown): Ok | Fail {
  const parsed = rateBase.safeParse(input);
  if (!parsed.success) return bad(issues(parsed.error));
  const d = parsed.data;
  if (!d.placementId && !d.channelKey) return bad({ placementId: 'Choose a placement, or a channel for a channel-wide card.' });
  if (d.placementId && !tx.get('placements', d.placementId)) return bad({ placementId: 'Choose an existing placement.' });
  const rec = tx.put('rateCards', { ...base(NETWORK_TENANT, newId('rte')), ...d } as RateCard);
  audit(tx, actor, 'pricing.rate_card_created', rec.id, { model: rec.model });
  return { ok: true, id: rec.id };
}

export function updateRateCard(tx: Tx, actor: Actor, id: string, input: unknown): Ok | Fail {
  const existing = tx.get('rateCards', id);
  if (!existing) return { ok: false, error: 'notFound' };
  const parsed = rateBase.omit({ placementId: true, channelKey: true }).partial().safeParse(input);
  if (!parsed.success) return bad(issues(parsed.error));
  const patch = Object.fromEntries(Object.entries(parsed.data).filter(([, v]) => v !== undefined));
  if (Object.keys(patch).length === 0) return bad({ form: 'Nothing to change.' });
  tx.put('rateCards', { ...existing, ...patch, updatedAt: nowIso() });
  audit(tx, actor, 'pricing.rate_card_updated', id, { fields: Object.keys(patch) });
  return { ok: true, id };
}

export function deleteRateCard(tx: Tx, actor: Actor, id: string): Ok | Fail {
  if (!tx.get('rateCards', id)) return { ok: false, error: 'notFound' };
  tx.remove('rateCards', id); // issued quotes keep their own copy of the amounts
  audit(tx, actor, 'pricing.rate_card_deleted', id);
  return { ok: true, id };
}
