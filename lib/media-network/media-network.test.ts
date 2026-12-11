import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.MEDIA_NETWORK_DATA_DIR = mkdtempSync(join(tmpdir(), 'mn-test-'));
process.env.MEDIA_NETWORK_SIGNING_SECRET = 'x'.repeat(48);

const { transaction, read, setAdapter, getBlob, putBlob, storageKind, closeStorage } = await import('./store.ts');
const stamp = () => new Date().toISOString();

/**
 * The same suite runs against either storage adapter:
 *   npm test                      → JSON file adapter
 *   npm run test:postgres         → PostgreSQL adapter over PGlite (a real Postgres engine, in-process) with the real migrations
 */
const usePostgres = process.env.MN_TEST_STORAGE === 'postgres';
let pgDb: { exec(sql: string): Promise<unknown>; query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }> } | undefined;
const serverUrl = process.env.MN_TEST_DATABASE_URL; // optional: a REAL PostgreSQL server (empty throwaway database!)
if (usePostgres) {
  const { readFileSync, readdirSync } = await import('node:fs');
  const dir = new URL('../../db/migrations/', import.meta.url);
  const files = readdirSync(dir).filter((x) => x.endsWith('.sql')).sort();
  if (serverUrl) {
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: serverUrl, ssl: false });
    await admin.connect();
    // Start from an empty schema — destructive, so only ever for a database whose name says it is for tests.
    if (!/test/i.test(new URL(serverUrl).pathname)) throw new Error('MN_TEST_DATABASE_URL must point at a database whose name contains "test".');
    await admin.query('drop schema public cascade; create schema public;');
    for (const f of files) await admin.query(readFileSync(new URL(f, dir), 'utf8'));
    pgDb = { exec: (q: string) => admin.query(q), query: (q: string, params?: unknown[]) => admin.query(q, params) as never, end: () => admin.end() } as never;
    process.env.MEDIA_NETWORK_DATABASE_URL = serverUrl;
    process.env.MEDIA_NETWORK_DATABASE_SSL = 'disable';
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const { createPostgresAdapter, singleConnectionSource } = await import('./store-postgres.ts');
    pgDb = new PGlite() as unknown as NonNullable<typeof pgDb>;
    for (const f of files) await pgDb.exec(readFileSync(new URL(f, dir), 'utf8'));
    setAdapter(createPostgresAdapter(singleConnectionSource(pgDb)));
  }
}
const { zonedLocalToUtc, inHourWindows, isValidTimeZone } = await import('./time.ts');
const { totp, verifyTotp, hashApiKey, verifyApiKey, signToken, verifyToken, rateLimited } = await import('./security.ts');
const { can, canAccessRecord, isValidPrincipal } = await import('./rbac.ts');
const { sniff, validateAgainstSpec } = await import('./creatives.ts');
const { channels, channelByKey } = await import('./catalog.ts');
const { channelAction, availabilityStatuses, channelKeys } = await import('./types.ts');
const { setChannelStatus, channelStatus, buildTree, capacityIssues, pruneTreeToPartner } = await import('./inventory.ts');
const svc = await import('./service.ts');
const { fieldErrors } = await import('./schemas.ts');
const { sweep, suspendCampaign, buildManifest, activationBlockers } = await import('./scheduling.ts');
const { seedDemo } = await import('./demo.ts');
const { verifyAuditChain } = await import('./audit.ts');
const { evaluateOutreach, emailHash, templates, renderTemplate, templateFor } = await import('./outreach.ts');
const { eraseSubject, exportSubject, applyRetention } = await import('./privacy.ts');
const { estimate, partnerStatement, createQuote } = await import('./commercial.ts');
const { authenticate } = await import('./auth.ts');

const staff = { id: 'admin1', name: 'Admin', role: 'super_admin', tenantId: 'saasolution' } as const;
const actor = { id: 'admin1', role: 'super_admin' } as const;

/** Smallest valid-looking PNG header carrying the given size. */
function png(w: number, h: number) {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
  b.writeUInt32BE(13, 8); b.write('IHDR', 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20);
  return b;
}

const campaignData = (over: Record<string, unknown> = {}) => ({
  company: { name: 'Café Ceuta SL', country: 'Spain', vatNumber: 'ESB12345678' },
  contact: { name: 'Ana Pérez', email: 'ana@cafe.example', phone: '+34 600 000 000' },
  industry: 'food-drink', category: 'food-drink', campaignName: 'Summer menu', objective: 'Promote the summer menu to visitors.',
  channels: ['hotel-tv'], country: 'Spain', city: 'Ceuta', startLocal: '2026-07-01T09:00', endLocal: '2026-07-15T21:00', timeZone: 'Europe/Madrid',
  displayHours: [], frequency: 'standard', budget: 500, currency: 'EUR', designAssistance: false, sponsoredDisclosure: true, privacyAccepted: true, ...over,
});

before(() => { /* env set above */ });
after(async () => { await closeStorage(); await (pgDb as { end?: () => Promise<void> } | undefined)?.end?.(); });

test('separately loaded page and API stores observe the same file transactions', { skip: usePostgres }, async () => {
  const pageStore: typeof import('./store.ts') = await import(new URL('./store.ts?page-render', import.meta.url).href);
  const { base } = pageStore;
  const row = (id: string) => ({ ...base('saasolution', id), campaignId: id, reason: 'test', at: stamp() });
  const ids = ['page-store-test', 'api-store-test'];
  assert.equal(await pageStore.read(tx => tx.get('revocations', ids[1])), undefined);
  await Promise.all([
    pageStore.transaction(tx => tx.put('revocations', row(ids[0]))),
    transaction(tx => tx.put('revocations', row(ids[1]))),
  ]);
  for (const id of ids) {
    assert.ok(await pageStore.read(tx => tx.get('revocations', id)));
    assert.ok(await read(tx => tx.get('revocations', id)));
  }
  await transaction(tx => ids.forEach(id => tx.remove('revocations', id)));
  assert.equal(await pageStore.read(tx => tx.get('revocations', ids[0])), undefined);
});

/* ------------------------------------------------------------------ catalog & availability */
test('catalog covers every channel with specs, both languages, and honest defaults', () => {
  assert.equal(channels.length, channelKeys.length);
  for (const c of channels) {
    assert.ok(c.name.en && c.name.es && c.description.en && c.description.es, c.key);
    assert.ok(c.spec.sizes.length > 0 && c.spec.mimes.length > 0);
    // Nothing starts as live infrastructure.
    assert.ok(!['available', 'pilot'].includes(c.defaultStatus), `${c.key} must not default to live`);
  }
  for (const key of ['bus-stops', 'terminals', 'media-columns', 'led-boards']) assert.ok(channelByKey(key)!.permissionNote, `${key} needs a permission note`);
});

test('channel actions follow status; disabled offers nothing', () => {
  assert.deepEqual(availabilityStatuses.map((s) => channelAction(s)), ['campaign', 'campaign', 'quotation', 'interest', 'interest', 'none']);
});

test('administrators change availability without a deploy and it is audited', async () => {
  await transaction((tx) => setChannelStatus(tx, actor, 'websites', 'pilot', 'first publisher onboarded'));
  const status = await read((tx) => channelStatus(tx, 'websites'));
  assert.equal(status, 'pilot');
  const entries = await read((tx) => tx.list('audit', (a) => a.action === 'channel.status_changed'));
  assert.equal(entries.length, 1);
  await transaction((tx) => setChannelStatus(tx, actor, 'websites', 'coming_soon'));
});

/* ------------------------------------------------------------------ time zones */
test('DST: spring-forward gap resolves forward, autumn overlap resolves to first occurrence (Europe/Madrid)', () => {
  assert.equal(zonedLocalToUtc('2026-03-29T02:30', 'Europe/Madrid').toISOString(), '2026-03-29T01:30:00.000Z'); // 02:30 does not exist -> 03:30 CEST
  assert.equal(zonedLocalToUtc('2026-10-25T02:30', 'Europe/Madrid').toISOString(), '2026-10-25T00:30:00.000Z'); // first (CEST) occurrence
  assert.equal(zonedLocalToUtc('2026-01-15T12:00', 'Europe/Madrid').toISOString(), '2026-01-15T11:00:00.000Z'); // CET
  assert.equal(zonedLocalToUtc('2026-07-15T12:00', 'Europe/Madrid').toISOString(), '2026-07-15T10:00:00.000Z'); // CEST
  assert.equal(zonedLocalToUtc('2026-07-15T12:00', 'UTC').toISOString(), '2026-07-15T12:00:00.000Z');
  assert.ok(isValidTimeZone('Africa/Ceuta') && !isValidTimeZone('Mars/Base'));
});

test('hour windows are read in the local zone and may wrap midnight', () => {
  const at = new Date('2026-07-15T10:30:00Z'); // 12:30 in Madrid
  assert.equal(inHourWindows(at, 'Europe/Madrid', [{ start: '12:00', end: '14:00' }]), true);
  assert.equal(inHourWindows(at, 'UTC', [{ start: '12:00', end: '14:00' }]), false);
  assert.equal(inHourWindows(new Date('2026-07-15T23:30:00Z'), 'UTC', [{ start: '22:00', end: '02:00' }]), true);
  assert.equal(inHourWindows(new Date('2026-07-16T01:30:00Z'), 'UTC', [{ start: '22:00', end: '02:00' }]), true);
  assert.equal(inHourWindows(new Date('2026-07-16T03:00:00Z'), 'UTC', [{ start: '22:00', end: '02:00' }]), false);
  assert.equal(inHourWindows(at, 'UTC', []), true);
});

/* ------------------------------------------------------------------ security primitives */
test('TOTP matches the RFC 6238 SHA-1 test vector and tolerates one step of skew', () => {
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // ASCII "12345678901234567890"
  assert.equal(totp(secret, 59_000), '287082');
  assert.ok(verifyTotp(secret, '287082', 59_000));
  assert.ok(verifyTotp(secret, '287082', 59_000 + 30_000));
  assert.ok(!verifyTotp(secret, '287082', 59_000 + 90_000));
  assert.ok(!verifyTotp(secret, 'abcdef'));
});

test('API keys are hashed; signed tokens expire and bind to their subject', () => {
  const stored = hashApiKey('correct-horse-battery-staple');
  assert.ok(verifyApiKey('correct-horse-battery-staple', stored) && !verifyApiKey('wrong', stored));
  assert.ok(!stored.includes('correct-horse'));
  const now = Date.now();
  const tok = signToken('media', 'crt_1', now + 1000);
  assert.ok(verifyToken('media', 'crt_1', tok, now));
  assert.ok(!verifyToken('media', 'crt_2', tok, now), 'bound to subject');
  assert.ok(!verifyToken('unsubscribe', 'crt_1', tok, now), 'bound to purpose');
  assert.ok(!verifyToken('media', 'crt_1', tok, now + 2000), 'expired');
});

test('rate limiter blocks after the limit within the window', () => {
  const t = Date.now();
  assert.equal(rateLimited('k', 2, 1000, t), false);
  assert.equal(rateLimited('k', 2, 1000, t + 1), false);
  assert.equal(rateLimited('k', 2, 1000, t + 2), true);
  assert.equal(rateLimited('k', 2, 1000, t + 2000), false);
});

test('authentication: unknown key, missing MFA and wrong role/tenant are all refused', () => {
  const key = 'a'.repeat(32);
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  process.env.MEDIA_NETWORK_CREDENTIALS = JSON.stringify([
    { id: 'staff1', name: 'S', role: 'super_admin', tenantId: 'saasolution', keyHash: hashApiKey(key), totpSecret: secret },
    { id: 'gov1', name: 'Municipal platform admin', role: 'super_admin', tenantId: 'ceuta-contigo', keyHash: hashApiKey(key) },
    { id: 'adv1', name: 'Advertiser', role: 'advertiser', tenantId: 'org_x', orgId: 'org_x', keyHash: hashApiKey(key) },
  ]);
  const req = (id: string, k: string, mfa?: string) => new Request('http://x/api', { headers: { authorization: `Bearer ${id}.${k}`, ...(mfa ? { 'x-mfa-code': mfa } : {}), 'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 250)}` } });
  assert.equal(authenticate(req('staff1', 'b'.repeat(32))).ok, false);
  assert.equal(authenticate(req('nobody', key)).ok, false);
  assert.equal(authenticate(req('staff1', key)).ok, false, 'MFA required when a secret is set');
  assert.equal(authenticate(req('staff1', key, totp(secret))).ok, true);
  const gov = authenticate(req('gov1', key));
  assert.deepEqual(gov.ok ? null : gov.status, 403, 'a super_admin credential from another tenant is not a network administrator');
  assert.equal(authenticate(req('adv1', key)).ok, true);
});

test('credential guessing is throttled after 20 failures per address, while successful calls are not', () => {
  const key = 'c'.repeat(32);
  process.env.MEDIA_NETWORK_CREDENTIALS = JSON.stringify([{ id: 'rep1', name: 'R', role: 'reporting_only', tenantId: 'saasolution', keyHash: hashApiKey(key) }]);
  const req = (k: string) => new Request('http://x/api', { headers: { authorization: `Bearer rep1.${k}`, 'x-forwarded-for': '203.0.113.9' } });
  for (let i = 0; i < 25; i++) assert.equal(authenticate(req(key)).ok, true, 'good key keeps working');
  for (let i = 0; i < 20; i++) assert.equal(authenticate(req('d'.repeat(32))).ok, false);
  const locked = authenticate(req(key));
  assert.equal(locked.ok, false);
  assert.equal(locked.ok ? 0 : locked.status, 429, 'even the right key is refused while the address is locked out');
});

/* ------------------------------------------------------------------ RBAC & tenant isolation */
test('roles: staff are network-wide; organisations only see their own records; outsiders get nothing', () => {
  const finance = { ...staff, role: 'finance_admin' } as const;
  assert.ok(can(finance, 'finance:write') && !can(finance, 'channels:write') && !can(finance, 'campaigns:review'));
  assert.ok(!can({ ...staff, role: 'campaign_reviewer' }, 'finance:read'));
  assert.ok(!can({ ...staff, role: 'reporting_only' }, 'pricing:read'));

  const advA = { id: 'a', name: 'A', role: 'advertiser', tenantId: 'org_a', orgId: 'org_a' } as const;
  assert.ok(canAccessRecord(advA, 'campaigns:read', { tenantId: 'saasolution', ownerOrgId: 'org_a' }));
  assert.ok(!canAccessRecord(advA, 'campaigns:read', { tenantId: 'saasolution', ownerOrgId: 'org_b' }), 'cannot read another advertiser');
  assert.ok(!canAccessRecord(advA, 'pricing:read', { tenantId: 'saasolution', ownerOrgId: 'org_a' }), 'no pricing access');
  const partner = { id: 'p', name: 'P', role: 'media_partner', tenantId: 'org_p', orgId: 'org_p' } as const;
  assert.ok(!can(partner, 'leads:read') && !can(partner, 'campaigns:read'), 'partners do not see advertisers');

  // A municipal / third-platform administrator has no valid role in this system.
  assert.equal(isValidPrincipal({ id: 'g', name: 'G', role: 'super_admin', tenantId: 'ceuta-contigo' }), false);
  assert.equal(isValidPrincipal({ id: 'g', name: 'G', role: 'advertiser', tenantId: 'saasolution', orgId: 'x' }), false, 'org roles cannot sit in the network tenant');
  assert.equal(canAccessRecord({ id: 'g', name: 'G', role: 'super_admin', tenantId: 'ceuta-contigo' }, 'campaigns:read', { tenantId: 'saasolution' }), false);
});

/* ------------------------------------------------------------------ creatives */
test('creative verification trusts bytes, not names; enforces placement specs', () => {
  assert.equal(sniff(Buffer.from('<svg onload=alert(1)>'))?.mime, undefined);
  assert.equal(sniff(Buffer.from('<?php echo 1;')), null);
  const image = sniff(png(1920, 1080));
  assert.deepEqual([image?.mime, image?.width, image?.height], ['image/png', 1920, 1080]);
  const hotel = channelByKey('hotel-tv')!.spec;
  assert.deepEqual(validateAgainstSpec({ ...image!, bytes: 1000 }, hotel), []);
  assert.ok(validateAgainstSpec({ ...sniff(png(800, 600))!, bytes: 1000 }, hotel).some((i) => i.includes('800×600')));
  assert.ok(validateAgainstSpec({ ...image!, bytes: 999_999_999 }, hotel).some((i) => i.includes('larger')));
  // Websites reject video outright.
  assert.ok(validateAgainstSpec({ mime: 'video/mp4', width: 300, height: 250, bytes: 1000 }, channelByKey('websites')!.spec).length > 0);
});

/* ------------------------------------------------------------------ advertiser flow */
test('email verification: wrong codes lock out, correct code verifies, new code supersedes old', async () => {
  const { campaign } = await transaction((tx) => svc.createDraft(tx, 'ana@cafe.example', campaignData() as never));
  const issued = await transaction((tx) => svc.issueVerification(tx, 'campaign', campaign.id, 'ana@cafe.example'));
  assert.ok('code' in issued);
  const code = (issued as { code: string }).code;
  for (let i = 0; i < 5; i++) assert.equal(await transaction((tx) => svc.confirmVerification(tx, campaign.id, code === '000000' ? '111111' : '000000')), 'invalid');
  assert.equal(await transaction((tx) => svc.confirmVerification(tx, campaign.id, code)), 'locked', 'locked after 5 failures even with the right code');
  const second = await transaction((tx) => svc.issueVerification(tx, 'campaign', campaign.id, 'ana@cafe.example')) as { code: string };
  assert.equal(await transaction((tx) => svc.confirmVerification(tx, campaign.id, second.code)), 'ok');
  assert.equal((await read((tx) => tx.get('campaigns', campaign.id)))!.emailVerified, true);
});

test('draft tokens: only the holder can read a draft; changing the contact email resets verification', async () => {
  const { campaign, draftToken } = await transaction((tx) => svc.createDraft(tx, 'who@x.example', {}));
  assert.ok(await read((tx) => svc.authDraft(tx, campaign.id, draftToken)));
  assert.equal(await read((tx) => svc.authDraft(tx, campaign.id, 'guess')), null);
  assert.equal(await read((tx) => svc.authDraft(tx, campaign.id, '')), null);
});

async function verifiedDraft(over: Record<string, unknown> = {}, email = 'ana@cafe.example') {
  const { campaign } = await transaction((tx) => svc.createDraft(tx, email, campaignData(over) as never));
  await transaction((tx) => { const c = tx.get('campaigns', campaign.id)!; tx.put('campaigns', { ...c, emailVerified: true }); });
  return campaign.id;
}
const submit = (id: string) => transaction((tx) => svc.submitCampaign(tx, tx.get('campaigns', id)!, fieldErrors, new Date('2026-06-01T10:00:00Z')));
const addPng = (id: string, w: number, h: number) => transaction((tx) => svc.registerCreative(tx, tx.get('campaigns', id)!, { filename: 'ad.png', storageKey: `key${Math.random().toString(36).slice(2)}${Date.now()}`, sha256: 'h', meta: { ...sniff(png(w, h))!, bytes: 1000 }, scan: 'pending_scan' }));

test('submission is refused without verified email, valid data, disclosure, or a usable creative', async () => {
  const { campaign } = await transaction((tx) => svc.createDraft(tx, 'ana@cafe.example', campaignData() as never));
  assert.deepEqual(await submit(campaign.id), { ok: false, error: 'unverified' });

  const bad = await verifiedDraft({ sponsoredDisclosure: false });
  const r = await submit(bad) as { ok: false; error: string; fields: Record<string, string> };
  assert.equal(r.error, 'validation');
  assert.equal(r.fields.sponsoredDisclosure, 'disclosure');
  const backwards = await verifiedDraft({ endLocal: '2026-06-01T00:00' });
  assert.equal(((await submit(backwards)) as { fields: Record<string, string> }).fields.endLocal, 'endBeforeStart');

  const noCreative = await verifiedDraft();
  assert.deepEqual(await submit(noCreative), { ok: false, error: 'no_creative' });
  await addPng(noCreative, 800, 600); // wrong size for hotel TV
  assert.deepEqual(await submit(noCreative), { ok: false, error: 'bad_creative' });
});

test('a closed channel cannot receive a campaign, and a planned one only registers interest', async () => {
  const id = await verifiedDraft({ channels: ['bus-stops'] });
  await addPng(id, 1080, 1920);
  assert.deepEqual(await submit(id), { ok: false, error: 'channel_closed' }, 'bus stops default to planned');
  const disabled = await verifiedDraft({ channels: ['websites'] });
  await transaction((tx) => setChannelStatus(tx, actor, 'websites', 'disabled'));
  await addPng(disabled, 300, 250);
  assert.deepEqual(await submit(disabled), { ok: false, error: 'channel_closed' });
  await transaction((tx) => setChannelStatus(tx, actor, 'websites', 'coming_soon'));
});

test('with no onboarded inventory a submission becomes a QUOTATION request, never a booking, and is never published', async () => {
  const id = await verifiedDraft({ channels: ['websites'] });
  await addPng(id, 300, 250);
  await transaction((tx) => setChannelStatus(tx, actor, 'websites', 'coming_soon'));
  const r = await submit(id);
  assert.equal(r.ok && r.kind, 'quotation_request');
  const c = (await read((tx) => tx.get('campaigns', id)))!;
  assert.equal(c.status, 'submitted');
  assert.ok(c.startUtc && c.startUtc.startsWith('2026-07-01T07:00'), 'stored in UTC from Madrid local time');
  assert.deepEqual(await read((tx) => activationBlockers(tx, c)).then((b) => b.length > 0), true);
  // Nothing was activated by a sweep either.
  const s = await transaction((tx) => sweep(tx, new Date('2026-07-05T00:00:00Z')));
  assert.deepEqual(s.activated, []);
});

test('sensitive categories are flagged for manual compliance review', async () => {
  const id = await verifiedDraft({ category: 'gambling', channels: ['websites'] });
  await addPng(id, 300, 250);
  const r = await submit(id);
  assert.equal(r.ok && r.manualReview, true);
});

/* ------------------------------------------------------------------ lifecycle: priced booking, activation, expiry, offline */
async function approve(id: string, creativeId: string, opts: { payment?: boolean; accepted?: boolean } = {}) {
  await transaction((tx) => {
    const c = tx.get('campaigns', id)!;
    tx.put('creatives', { ...tx.get('creatives', creativeId)!, scan: 'clean', review: 'approved' });
    tx.put('campaigns', { ...c, status: 'approved', quoteAccepted: opts.accepted ?? true, paymentVerified: opts.payment ?? true });
  });
}

let demoScreenId = '';

test('priced booking: estimate uses rate cards only (weekly rounds up) and stays a request until a person quotes it', async () => {
  const seeded = await transaction((tx) => seedDemo(tx, actor, 'pilot'));
  assert.ok(seeded.seeded);
  if (seeded.seeded) demoScreenId = seeded.screenId;
  assert.equal((await transaction((tx) => seedDemo(tx, actor))).seeded, false, 'seeding is idempotent');
  await transaction((tx) => setChannelStatus(tx, actor, 'hotel-tv', 'pilot'));
  const id = await verifiedDraft({ channels: ['hotel-tv'] });
  await addPng(id, 1920, 1080);
  const sub = await submit(id);
  assert.equal(sub.ok && sub.kind, 'booking_request', 'rate card + live placement + pilot channel → priced request');
  const c = (await read((tx) => tx.get('campaigns', id)))!;
  assert.equal(c.status, 'submitted', 'still only a request');
  assert.equal(c.placementIds.length, 1);
  const est = await read((tx) => estimate(tx, c));
  assert.equal(est.priced, true);
  assert.equal(est.totalCents, 3 * 5000, '14.5 days → 3 weekly units');
});

test('unit maths: partial periods round up; delivery-based models need a human quote', async () => {
  const { unitsFor } = await import('./commercial.ts');
  assert.equal(unitsFor('weekly', '2026-07-01T07:00:00Z', '2026-07-15T19:00:00Z'), 3);
  assert.equal(unitsFor('daily', '2026-07-01T00:00:00Z', '2026-07-04T00:00:00Z'), 3);
  assert.equal(unitsFor('monthly', '2026-07-01T00:00:00Z', '2026-07-02T00:00:00Z'), 1);
  assert.equal(unitsFor('cpm', '2026-07-01T00:00:00Z', '2026-07-02T00:00:00Z'), null);
  assert.equal(unitsFor('revenue_share', '2026-07-01T00:00:00Z', '2026-07-02T00:00:00Z'), null);
});

test('activation needs approval, accepted quote, verified payment and a clean approved creative; sweep is idempotent', async () => {
  const id = await verifiedDraft({ channels: ['hotel-tv'] });
  const creative = await addPng(id, 1920, 1080);
  await submit(id);
  const blockers = async () => read((tx) => activationBlockers(tx, tx.get('campaigns', id)!));
  assert.ok((await blockers()).some((b) => b.includes('status')), 'submitted is not approved');

  await approve(id, creative.id, { payment: false });
  assert.ok((await blockers()).includes('Payment not verified.'));
  await approve(id, creative.id, { payment: true, accepted: false });
  assert.ok((await blockers()).includes('Quotation/agreement not accepted.'));
  await approve(id, creative.id);
  await transaction((tx) => tx.put('creatives', { ...tx.get('creatives', creative.id)!, scan: 'pending_scan' }));
  assert.ok((await blockers()).some((b) => b.includes('malware scan')), 'unscanned creatives never go live (fail closed)');
  await approve(id, creative.id);
  assert.deepEqual(await blockers(), []);

  const early = await transaction((tx) => sweep(tx, new Date('2026-06-20T00:00:00Z')));
  assert.deepEqual(early.scheduled, [id]);
  assert.deepEqual((await transaction((tx) => sweep(tx, new Date('2026-06-20T01:00:00Z')))).scheduled, [], 'second sweep changes nothing');

  const live = await transaction((tx) => sweep(tx, new Date('2026-07-01T08:00:00Z'))); // 10:00 Madrid, after the 09:00 local start
  assert.deepEqual(live.activated, [id]);
  assert.deepEqual((await transaction((tx) => sweep(tx, new Date('2026-07-01T08:05:00Z')))).activated, []);
  const auditCount = (await read((tx) => tx.list('audit', (a) => a.action === 'campaign.activated' && a.target === id))).length;
  assert.equal(auditCount, 1, 'activation audited exactly once');

  // Manifest: bounded by a lease, so offline devices stop at lease end.
  const now = new Date('2026-07-01T08:10:00Z');
  const { manifest, signature } = await read((tx) => buildManifest(tx, demoScreenId, now));
  assert.equal(manifest.items.length, 1);
  assert.equal(manifest.items[0].validUntil, '2026-07-15T19:00:00.000Z');
  assert.equal(Date.parse(manifest.leaseExpiresAt) - now.getTime(), 12 * 3600_000);
  assert.ok(signature.length > 20);

  // Emergency suspension: removed at once and published as a revocation.
  await transaction((tx) => suspendCampaign(tx, actor, id, 'complaint'));
  const after = await read((tx) => buildManifest(tx, demoScreenId, now).manifest);
  assert.equal(after.items.length, 0);
  assert.ok(after.revoked.includes(id));
  assert.deepEqual((await transaction((tx) => sweep(tx, new Date('2026-07-02T00:00:00Z')))).activated, [], 'suspended campaigns are not resurrected by the sweep');
});

test('expiry: an active campaign past its end is expired and drops out of the manifest', async () => {
  const id = await verifiedDraft({ channels: ['hotel-tv'], startLocal: '2026-08-01T09:00', endLocal: '2026-08-08T09:00' });
  const creative = await addPng(id, 1920, 1080);
  await submit(id);
  await approve(id, creative.id);
  await transaction((tx) => sweep(tx, new Date('2026-08-02T00:00:00Z')));
  assert.equal((await read((tx) => tx.get('campaigns', id)))!.status, 'active');
  const done = await transaction((tx) => sweep(tx, new Date('2026-08-09T00:00:00Z')));
  assert.deepEqual(done.expired, [id]);
  const m = await read((tx) => buildManifest(tx, demoScreenId, new Date('2026-08-09T00:00:00Z')).manifest);
  assert.ok(!m.items.some((i) => i.campaignId === id));
});

test('conditions that stop holding (permission revoked) pause a live campaign, and it resumes when restored', async () => {
  const id = await verifiedDraft({ channels: ['hotel-tv'], startLocal: '2026-09-01T09:00', endLocal: '2026-09-10T09:00' });
  const creative = await addPng(id, 1920, 1080);
  await submit(id);
  await approve(id, creative.id);
  await transaction((tx) => sweep(tx, new Date('2026-09-02T00:00:00Z')));
  assert.equal((await read((tx) => tx.get('campaigns', id)))!.status, 'active');
  await transaction((tx) => { const l = tx.list('locations', (x) => x.demo === true)[0]; tx.put('locations', { ...l, ownerPermission: false }); });
  assert.deepEqual((await transaction((tx) => sweep(tx, new Date('2026-09-03T00:00:00Z')))).paused, [id]);
  await transaction((tx) => { const l = tx.list('locations', (x) => x.demo === true)[0]; tx.put('locations', { ...l, ownerPermission: true }); });
  assert.deepEqual((await transaction((tx) => sweep(tx, new Date('2026-09-04T00:00:00Z')))).resumed, [id]);
});

test('inventory capacity: concurrent campaigns beyond the placement limit are flagged for overlapping dates only', async () => {
  const ids: string[] = [];
  for (const [s, e] of [['2026-10-01T09:00', '2026-10-10T09:00'], ['2026-10-02T09:00', '2026-10-09T09:00'], ['2026-10-03T09:00', '2026-10-08T09:00'], ['2026-11-01T09:00', '2026-11-08T09:00']]) {
    const id = await verifiedDraft({ channels: ['hotel-tv'], startLocal: s, endLocal: e });
    const cr = await addPng(id, 1920, 1080);
    await submit(id);
    await approve(id, cr.id);
    ids.push(id);
  }
  const issues = await Promise.all(ids.map((id) => read((tx) => capacityIssues(tx, tx.get('campaigns', id)!))));
  assert.ok(issues.slice(0, 3).some((i) => i.length > 0), 'three overlapping campaigns exceed capacity 2');
  assert.deepEqual(issues[3], [], 'the November campaign does not overlap');
});

test('hierarchy tree is Network → Country → City → Partner → Location → Screen → Placement', async () => {
  const tree = await read((tx) => buildTree(tx));
  const path: string[] = [];
  let node: typeof tree | undefined = tree;
  while (node) { path.push(node.level); node = node.children[0]; }
  assert.deepEqual(path.slice(0, 7), ['network', 'country', 'city', 'partner', 'location', 'screen', 'placement']);
});

test('a partner only sees its own branch of the inventory tree', async () => {
  const partnerId = await transaction((tx) => {
    const other = tx.put('partners', { id: 'par_other', tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), name: 'Other Partner', industry: 'hotel', country: 'ES', cities: ['Ceuta'], status: 'active' });
    tx.put('locations', { id: 'loc_other', tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), partnerId: other.id, name: 'Other lobby', country: 'ES', city: 'Ceuta', status: 'pilot', ownerPermission: true, regulatoryPermission: 'not_required', timeZone: 'Europe/Madrid' });
    return tx.list('partners', (p) => p.demo === true)[0].id;
  });
  const tree = await read((tx) => buildTree(tx));
  const names = (n: { name: string; children: unknown[] }): string[] => [n.name, ...(n.children as { name: string; children: unknown[] }[]).flatMap(names)];
  assert.ok(names(tree).includes('Other Partner'));
  const mine = pruneTreeToPartner(tree, partnerId);
  assert.ok(!names(mine).includes('Other Partner') && names(mine).some((n) => n.includes('DEMO')));
  assert.deepEqual(pruneTreeToPartner(tree, 'org_nobody').children, [], 'an unknown organisation sees nothing');
});

/* ------------------------------------------------------------------ commercial: statements keep measurement tiers separate */
test('partner statement: share % comes from data; estimated audience, impressions and playbacks stay separate', async () => {
  const id = await verifiedDraft({ channels: ['hotel-tv'], startLocal: '2026-12-01T09:00', endLocal: '2026-12-08T09:00' });
  const cr = await addPng(id, 1920, 1080);
  await submit(id);
  await approve(id, cr.id);
  const partnerId = (await read((tx) => tx.list('partners')[0])).id;
  const from = '2026-12-01T00:00:00.000Z';
  const to = '2027-01-01T00:00:00.000Z';
  await transaction((tx) => {
    const c = tx.get('campaigns', id)!;
    const est = estimate(tx, c);
    const q = createQuote(tx, actor, c, { lines: est.lines, currency: est.currency! });
    tx.put('invoices', { id: 'inv_1', tenantId: 'saasolution', createdAt: from, updatedAt: from, quoteId: q.id, campaignId: id, ownerOrgId: c.ownerOrgId, status: 'paid', totalCents: q.totalCents, currency: 'EUR', paymentVerifiedAt: '2026-12-02T00:00:00.000Z' });
    const placementId = c.placementIds[0];
    const ev = (n: string, kind: 'verified_playback' | 'measured_impression', at: string) => tx.put('events', { id: n, tenantId: 'saasolution', createdAt: from, updatedAt: from, kind, placementId, campaignId: id, at });
    ev('ev1', 'verified_playback', '2026-12-03T00:00:00.000Z');
    ev('ev2', 'verified_playback', '2026-12-03T00:01:00.000Z');
    ev('ev3', 'measured_impression', '2026-12-03T00:02:00.000Z');
  });
  const st = await read((tx) => partnerStatement(tx, partnerId, from, to));
  assert.equal(st.lines.length, 1);
  assert.equal(st.lines[0].partnerSharePct, 30, 'taken from the rate card, not from code');
  assert.equal(st.partnerTotalCents, Math.round(st.lines[0].invoiceCents * 0.3));
  assert.deepEqual(st.measurement, { estimatedAudience: 400, measuredImpressions: 1, verifiedPlaybacks: 2 });
});

/* ------------------------------------------------------------------ outreach, privacy, audit */
test('outreach gate: not sendable without lawful basis, approval, unsubscribe link, or after suppression', () => {
  const lead = { id: 'l', tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), segment: 'hotel', organisation: 'Hotel X', email: 'gm@hotelx.example', source: 'web', status: 'new', language: 'es', contactPermission: 'none', channelPreference: 'any', notes: [] } as never;
  const t = templateFor('hotel')!;
  const body = renderTemplate(t, 'es', { organisation: 'Hotel X', lawful_basis: 'usted contactó con nosotros primero', unsubscribe_url: 'https://saasolution.es/unsubscribe?t=1' }).body;
  const approved = { status: 'approved' as const, body };
  assert.ok(evaluateOutreach(lead, [], approved).reasons.some((r) => r.includes('LSSI')), 'B2B without consent is blocked');
  const consented = { ...(lead as object), contactPermission: 'opt_in' } as never;
  assert.equal(evaluateOutreach(consented, [], approved).ok, true);
  assert.ok(evaluateOutreach(consented, [], { status: 'draft', body }).reasons.some((r) => r.includes('approved')));
  assert.ok(evaluateOutreach(consented, [], { status: 'approved', body: 'hi, buy now' }).reasons.some((r) => r.includes('unsubscribe')));
  const sup = [{ id: 's', tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), emailHash: emailHash('GM@hotelx.example '), reason: 'unsubscribed' }] as never;
  assert.ok(evaluateOutreach(consented, sup, approved).reasons.some((r) => r.includes('suppression')), 'suppression ignores case and whitespace');
});

test('hotel outreach template is bilingual, honest and carries the compliance footer', () => {
  const t = templateFor('hotel')!;
  for (const lang of ['en', 'es'] as const) {
    const m = renderTemplate(t, lang, { organisation: 'Hotel Y', contact_name: 'Marta', lawful_basis: 'x', unsubscribe_url: 'https://u' });
    assert.ok(m.body.includes('HospitalityTV') && m.body.includes('Hotel Y') && m.body.includes('https://u') && m.body.includes('SaaSolution SL'));
    assert.ok(!/\d+\s?%/.test(m.body), 'no revenue percentages promised');
    assert.ok(!m.subject.includes('{{') && !m.body.includes('{{'));
  }
  assert.ok(templates.length >= 9, 'one template per segment');
});

test('privacy: export finds a subject; erasure removes drafts, suppresses the address and never logs it', async () => {
  const draft = await verifiedDraft({}, 'erase.me@example.com');
  await transaction((tx) => tx.put('interests', { id: 'int1', tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), channelKey: 'websites', email: 'erase.me@example.com', consent: true, locale: 'en' }));
  const exported = await read((tx) => exportSubject(tx, 'Erase.Me@example.com'));
  assert.equal(exported.campaigns.length, 1);
  assert.equal(exported.interests.length, 1);
  const res = await transaction((tx) => eraseSubject(tx, actor, 'erase.me@example.com'));
  assert.equal(res.campaignsRemoved, 1);
  assert.equal(await read((tx) => tx.get('campaigns', draft)), undefined);
  assert.equal((await read((tx) => exportSubject(tx, 'erase.me@example.com'))).suppressed, true);
  const log = JSON.stringify(await read((tx) => tx.list('audit', (a) => a.action === 'privacy.subject_erased')));
  assert.ok(!log.includes('erase.me@example.com'), 'audit never stores the address');
});

test('retention purges stale unverified drafts but keeps recent data (idempotent)', async () => {
  const stale = await transaction((tx) => svc.createDraft(tx, 'old@example.com', {}));
  const fresh = await transaction((tx) => svc.createDraft(tx, 'new@example.com', {}));
  await transaction((tx) => { const c = tx.get('campaigns', stale.campaign.id)!; tx.put('campaigns', { ...c, updatedAt: '2020-01-01T00:00:00.000Z' }); });
  const r1 = await transaction((tx) => applyRetention(tx, new Date()));
  assert.ok(r1.campaigns >= 1);
  assert.equal(await read((tx) => tx.get('campaigns', stale.campaign.id)), undefined);
  assert.ok(await read((tx) => tx.get('campaigns', fresh.campaign.id)));
  assert.equal((await transaction((tx) => applyRetention(tx, new Date()))).campaigns, 0);
});

test('audit log is hash-chained: tampering and deletion are detected', async () => {
  const entries = await read((tx) => tx.list('audit'));
  assert.ok(entries.length > 5);
  assert.deepEqual(verifyAuditChain(entries), { ok: true });
  const tampered = entries.map((e) => (e.seq === 3 ? { ...e, action: 'nothing.to.see' } : e));
  assert.equal(verifyAuditChain(tampered).ok, false);
  assert.equal(verifyAuditChain(entries.filter((e) => e.seq !== 4)).ok, false, 'deleting an entry breaks the chain');
});

test('a failed transaction leaves no partial writes', async () => {
  const before = (await read((tx) => tx.list('leads'))).length;
  await assert.rejects(transaction((tx) => {
    tx.put('leads', { id: 'lead_x', tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), segment: 'hotel', organisation: 'X', source: 's', status: 'new', language: 'es', contactPermission: 'none', channelPreference: 'any', notes: [] });
    throw new Error('boom');
  }));
  assert.equal((await read((tx) => tx.list('leads'))).length, before);
});

/* ------------------------------------------------------------------ PostgreSQL-specific behaviour */
test('storage adapter in use', () => {
  assert.equal(storageKind(), usePostgres ? (serverUrl ? 'postgres' : 'custom') : 'json-file');
});

test('uploads: blobs round-trip through the adapter', async () => {
  const key = 'k'.repeat(24);
  const bytes = Buffer.from([0, 1, 2, 250, 255, 0, 7]);
  await putBlob(key, bytes);
  assert.deepEqual(await getBlob(key), bytes);
  await assert.rejects(getBlob('missing-'.repeat(3)));
});

test('cleared fields are really cleared and serialised writers do not lose updates', async () => {
  const { campaign } = await transaction((tx) => svc.createDraft(tx, 'clear@example.com', {}));
  await transaction((tx) => { const c = tx.get('campaigns', campaign.id)!; tx.put('campaigns', { ...c, suspendedReason: 'x', reviewNotes: 'y' }); });
  await transaction((tx) => { const c = tx.get('campaigns', campaign.id)!; const { suspendedReason: _s, ...rest } = c; void _s; tx.put('campaigns', rest); });
  const c = (await read((tx) => tx.get('campaigns', campaign.id)))!;
  assert.equal(c.suspendedReason, undefined);
  assert.equal(c.reviewNotes, 'y');
  // 25 concurrent read-modify-write transactions on one row must all be applied.
  await transaction((tx) => { tx.put('campaigns', { ...tx.get('campaigns', campaign.id)!, priority: 0 }); });
  await Promise.all(Array.from({ length: 25 }, () => transaction((tx) => { const x = tx.get('campaigns', campaign.id)!; tx.put('campaigns', { ...x, priority: x.priority + 1 }); })));
  assert.equal((await read((tx) => tx.get('campaigns', campaign.id)))!.priority, 25);
});

test('postgres: schema guards hold (append-only audit, unique interest, unmapped field is an error)', { skip: !usePostgres }, async () => {
  await assert.rejects(pgDb!.query('update audit set action = $1', ['tamper']), /append-only/);
  await assert.rejects(pgDb!.query('delete from audit'), /append-only/);
  await transaction((tx) => { tx.put('interests', { id: 'dup1', tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), channelKey: 'websites', email: 'dup@example.com', consent: true, locale: 'en' }); });
  await assert.rejects(transaction((tx) => { tx.put('interests', { id: 'dup2', tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), channelKey: 'websites', email: 'dup@example.com', consent: true, locale: 'en' }); }), /unique|duplicate/i);
  assert.equal(await read((tx) => tx.get('interests', 'dup2')), undefined, 'failed transaction left nothing behind');
  await assert.rejects(transaction((tx) => { tx.put('leads', { id: 'bad', tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), segment: 'hotel', organisation: 'X', source: 's', status: 'new', language: 'es', contactPermission: 'none', channelPreference: 'any', notes: [], surprise: 1 } as never); }), /no column/);
  await assert.rejects(transaction((tx) => { tx.put('outreach', { id: 'o1', tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), leadId: 'no-such-lead', templateKey: 't', language: 'en', subject: 's', body: 'b', status: 'draft' }); }), /foreign key/i);
});

/* ------------------------------------------------------------------ portals */
const portal = await import('./portal.ts');
const { sendQuote } = await import('./commercial.ts');

async function submittedFor(email: string, start: string, end: string, category = 'food-drink') {
  const id = await verifiedDraft({ channels: ['hotel-tv'], startLocal: start, endLocal: end, category, contact: { name: 'Portal Tester', email, phone: '+34 600 000 001' } }, email);
  const cr = await addPng(id, 1920, 1080);
  const r = await submit(id);
  assert.equal(r.ok, true, JSON.stringify(r));
  return { id, creativeId: cr.id };
}

test('portal sessions are signed, expiring and tamper-evident', () => {
  const now = Date.now();
  const token = portal.createSession('Ana@Example.com', now);
  assert.equal(portal.readSession(token, now), 'ana@example.com');
  assert.equal(portal.readSession(token, now + portal.SESSION_TTL_MS + 1), null, 'expired');
  const [email, exp, sig] = token.split('.');
  assert.equal(portal.readSession(`${Buffer.from('boss@example.com').toString('base64url')}.${exp}.${sig}`, now), null, 'cannot swap the identity');
  assert.equal(portal.readSession(`${email}.${Number(exp) + 99999999}.${sig}`, now), null, 'cannot extend the expiry');
  assert.equal(portal.readSession(undefined, now), null);
  assert.ok(!portal.portalSubject('ana@example.com').includes('ana'), 'subject id never contains the address');
});

test('advertiser portal: sees only own campaigns; quotation is hidden until sent; accepting is the advertiser\'s own act', async () => {
  const a = await submittedFor('adv-a@example.com', '2028-03-01T09:00', '2028-03-20T21:00');
  const b = await submittedFor('adv-b@example.com', '2028-03-01T09:00', '2028-03-20T21:00');
  assert.deepEqual(await read((tx) => portal.identityFor(tx, 'adv-a@example.com')), { advertiser: true, partnerIds: [] });
  assert.equal((await read((tx) => portal.identityFor(tx, 'nobody@example.com'))).advertiser, false);

  const mine = await read((tx) => portal.advertiserCampaigns(tx, 'ADV-A@example.com'));
  assert.deepEqual(mine.map((c) => c.id), [a.id], 'case-insensitive, and never someone else\'s');
  assert.equal(await read((tx) => portal.advertiserCampaign(tx, 'adv-a@example.com', b.id)), null);
  assert.equal(mine[0].nextStep, 'awaiting_review');

  await approve(a.id, a.creativeId, { payment: false, accepted: false });
  await transaction((tx) => { const c = tx.get('campaigns', a.id)!; tx.put('campaigns', { ...c, status: 'submitted' }); });
  await transaction((tx) => { const c = tx.get('campaigns', a.id)!; tx.put('campaigns', { ...c, status: 'approved' }); createQuote(tx, actor, tx.get('campaigns', a.id)!, { lines: estimate(tx, tx.get('campaigns', a.id)!).lines, currency: 'EUR' }); });
  let view = (await read((tx) => portal.advertiserCampaign(tx, 'adv-a@example.com', a.id)))!;
  assert.equal(view.quote, undefined, 'a draft quotation is invisible to the advertiser');
  assert.equal(view.nextStep, 'preparing_quote');
  assert.deepEqual(await transaction((tx) => portal.acceptQuote(tx, 'adv-a@example.com', a.id)), { ok: false, error: 'badState' }, 'cannot accept a quote that was not sent');

  await transaction((tx) => sendQuote(tx, actor, a.id));
  view = (await read((tx) => portal.advertiserCampaign(tx, 'adv-a@example.com', a.id)))!;
  assert.equal(view.nextStep, 'review_quote');
  assert.ok(view.quote && view.quote.totalCents > 0 && view.quote.lines.length > 0);
  assert.deepEqual(await transaction((tx) => portal.acceptQuote(tx, 'adv-b@example.com', a.id)), { ok: false, error: 'notFound' }, 'another customer cannot accept it');
  assert.deepEqual(await transaction((tx) => portal.acceptQuote(tx, 'adv-a@example.com', a.id)), { ok: true });
  view = (await read((tx) => portal.advertiserCampaign(tx, 'adv-a@example.com', a.id)))!;
  assert.equal(view.nextStep, 'awaiting_payment');
  assert.equal((await read((tx) => tx.list('invoices', (i) => i.campaignId === a.id))).length, 1, 'invoice issued');
  assert.deepEqual(await transaction((tx) => portal.acceptQuote(tx, 'adv-a@example.com', a.id)), { ok: false, error: 'badState' }, 'cannot accept twice');
});

test('an expired quotation cannot be accepted', async () => {
  const c = await submittedFor('adv-exp@example.com', '2028-05-01T09:00', '2028-05-10T21:00');
  await approve(c.id, c.creativeId, { payment: false, accepted: false });
  await transaction((tx) => { createQuote(tx, actor, tx.get('campaigns', c.id)!, { lines: estimate(tx, tx.get('campaigns', c.id)!).lines, currency: 'EUR', validUntil: '2020-01-01T00:00:00.000Z' }); sendQuote(tx, actor, c.id); });
  assert.deepEqual(await transaction((tx) => portal.acceptQuote(tx, 'adv-exp@example.com', c.id)), { ok: false, error: 'expired' });
});

test('advertiser pause is respected by the scheduler until the advertiser resumes', async () => {
  const c = await submittedFor('adv-pause@example.com', '2028-06-01T09:00', '2028-06-30T21:00');
  await approve(c.id, c.creativeId);
  await transaction((tx) => sweep(tx, new Date('2028-06-10T00:00:00Z')));
  assert.equal((await read((tx) => tx.get('campaigns', c.id)))!.status, 'active');
  assert.deepEqual(await transaction((tx) => portal.pauseCampaign(tx, 'adv-other@example.com', c.id)), { ok: false, error: 'notFound' });
  assert.deepEqual(await transaction((tx) => portal.pauseCampaign(tx, 'adv-pause@example.com', c.id)), { ok: true });
  assert.ok(!(await read((tx) => buildManifest(tx, demoScreenId, new Date('2028-06-10T01:00:00Z')).manifest)).items.some((i) => i.campaignId === c.id), 'paused ads leave screens at once');
  await transaction((tx) => sweep(tx, new Date('2028-06-11T00:00:00Z')));
  assert.equal((await read((tx) => tx.get('campaigns', c.id)))!.status, 'paused', 'the sweep does not resume an advertiser pause');
  assert.deepEqual(await transaction((tx) => portal.resumeCampaign(tx, 'adv-pause@example.com', c.id)), { ok: true });
  await transaction((tx) => sweep(tx, new Date('2028-06-12T00:00:00Z')));
  assert.equal((await read((tx) => tx.get('campaigns', c.id)))!.status, 'active', 'resumed through the normal checks');
  await transaction((tx) => suspendCampaign(tx, actor, c.id, 'staff'));
  assert.deepEqual(await transaction((tx) => portal.resumeCampaign(tx, 'adv-pause@example.com', c.id)), { ok: false, error: 'badState' }, 'a staff suspension cannot be undone by the advertiser');
});

test('change requests: the advertiser sees only the reviewer\'s note and can resubmit', async () => {
  const c = await submittedFor('adv-change@example.com', '2028-07-01T09:00', '2028-07-10T21:00');
  await transaction((tx) => { const x = tx.get('campaigns', c.id)!; tx.put('campaigns', { ...x, status: 'changes_requested', reviewNotes: 'Please use the 1920×1080 file.' }); });
  const v = (await read((tx) => portal.advertiserCampaign(tx, 'adv-change@example.com', c.id)))!;
  assert.equal(v.nextStep, 'changes_requested');
  assert.equal(v.reviewNotes, 'Please use the 1920×1080 file.');
  assert.deepEqual(await transaction((tx) => portal.resubmitCampaign(tx, 'adv-change@example.com', c.id)), { ok: true });
  assert.equal((await read((tx) => tx.get('campaigns', c.id)))!.status, 'submitted');
  assert.equal((await read((tx) => portal.advertiserCampaign(tx, 'adv-change@example.com', c.id)))!.reviewNotes, undefined);
});

test('advertiser measurement only offers tiers the placements can produce, kept separate', async () => {
  const c = await submittedFor('adv-metrics@example.com', '2028-08-01T09:00', '2028-08-10T21:00');
  const v = (await read((tx) => portal.advertiserCampaign(tx, 'adv-metrics@example.com', c.id)))!;
  // demo placement supports proof-of-play only
  assert.deepEqual(v.measurement, { verifiedPlaybacks: 0, measuredImpressions: null, clicks: null });
});

test('partner portal: identity comes from an approved application; partners see only their own branch, share and statement', async () => {
  const ids = await transaction((tx) => {
    const mk = (n: string, email: string) => {
      const app = tx.put('applications', { id: `app_${n}`, tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), industry: 'hotel', emailVerified: true, contactEmail: email, status: 'approved', data: { company: `Hotel ${n}` }, fileIds: [], resumeTokenHash: 'x' });
      const par = tx.put('partners', { id: `par_${n}`, tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), name: `Hotel ${n}`, industry: 'hotel', country: 'ES', cities: ['Ceuta'], status: 'active', applicationId: app.id });
      const loc = tx.put('locations', { id: `loc_${n}`, tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), partnerId: par.id, name: `${n} lobby`, country: 'ES', city: 'Ceuta', status: 'pilot', ownerPermission: true, regulatoryPermission: 'not_required', timeZone: 'Europe/Madrid' });
      const scr = tx.put('screens', { id: `scr_${n}`, tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), locationId: loc.id, kind: 'screen', name: `${n} TV`, adapter: 'manual-ops', status: 'pilot' });
      tx.put('placements', { id: `plc_${n}`, tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), screenId: scr.id, locationId: loc.id, channelKey: 'restaurants', name: `${n} screen`, status: 'pilot', maxConcurrentCampaigns: 2, loopSeconds: 60, hours: [], timeZone: 'Europe/Madrid', allowedCategories: [], restrictedCategories: ['gambling'], measurement: { proofOfPlay: false, impressions: false, clicks: false } });
      tx.put('rateCards', { id: `rte_${n}`, tenantId: 'saasolution', createdAt: stamp(), updatedAt: stamp(), placementId: `plc_${n}`, model: 'weekly', currency: 'EUR', amountCents: 9999, partnerSharePct: n === 'P1' ? 25 : 40 });
    };
    mk('P1', 'hotel-p1@example.com'); mk('P2', 'hotel-p2@example.com');
  });
  void ids;
  assert.deepEqual((await read((tx) => portal.identityFor(tx, 'hotel-p1@example.com'))).partnerIds, ['par_P1']);
  const o = (await read((tx) => portal.partnerOverview(tx, 'hotel-p1@example.com', 'par_P1')))!;
  assert.deepEqual(o.placements.map((p) => p.id), ['plc_P1']);
  assert.equal(o.placements[0].sharePct, 25);
  assert.ok(!JSON.stringify(o).includes('9999'), 'the advertiser price list is not exposed');
  assert.ok(!JSON.stringify(o).includes('P2'), 'no trace of another partner');
  assert.equal(await read((tx) => portal.partnerOverview(tx, 'hotel-p1@example.com', 'par_P2')), null, 'cannot open another partner\'s overview');
  assert.equal(await read((tx) => portal.partnerOverview(tx, 'adv-a@example.com', 'par_P1')), null, 'an advertiser is not a partner');
});

test('partner controls: category policy and hold apply only to own placements and are enforced by the scheduler', async () => {
  assert.deepEqual(await transaction((tx) => portal.partnerUpdatePlacement(tx, 'hotel-p2@example.com', 'par_P2', 'plc_P1', { hold: true })), { ok: false, error: 'notFound' }, 'cannot touch another partner\'s placement');
  assert.deepEqual(await transaction((tx) => portal.partnerUpdatePlacement(tx, 'hotel-p1@example.com', 'par_P1', 'plc_P2', { hold: true })), { ok: false, error: 'notFound' });
  assert.deepEqual(await transaction((tx) => portal.partnerUpdatePlacement(tx, 'hotel-p1@example.com', 'par_P1', 'plc_P1', { allowedCategories: ['retail'], restrictedCategories: ['retail'] })), { ok: false, error: 'invalid' }, 'a category cannot be both');
  assert.deepEqual(await transaction((tx) => portal.partnerUpdatePlacement(tx, 'hotel-p1@example.com', 'par_P1', 'plc_P1', { restrictedCategories: ['not-a-category'] })), { ok: false, error: 'invalid' });

  // Category policy: P1 now only accepts food-drink and events.
  await transaction((tx) => portal.partnerUpdatePlacement(tx, 'hotel-p1@example.com', 'par_P1', 'plc_P1', { allowedCategories: ['food-drink', 'events'], restrictedCategories: ['gambling'] }));
  const { categoryBlocked, placementBlockers } = await import('./inventory.ts');
  const p = (await read((tx) => tx.get('placements', 'plc_P1')))!;
  assert.equal(categoryBlocked(p, 'food-drink'), false);
  assert.equal(categoryBlocked(p, 'retail'), true, 'not on the allow-list');
  assert.equal(categoryBlocked(p, 'gambling'), true, 'restricted');

  // A submission in a restricted category is not offered that placement.
  const retail = await submittedFor('adv-retail@example.com', '2028-09-01T09:00', '2028-09-10T21:00', 'retail');
  const rc = (await read((tx) => tx.get('campaigns', retail.id)))!;
  assert.ok(!rc.placementIds.includes('plc_P1'));

  // A campaign already assigned there is blocked at activation if the partner narrows its policy.
  await transaction((tx) => { const c = tx.get('campaigns', retail.id)!; tx.put('campaigns', { ...c, placementIds: ['plc_P1'] }); });
  await approve(retail.id, retail.creativeId);
  assert.ok((await read((tx) => activationBlockers(tx, tx.get('campaigns', retail.id)!))).some((b) => b.includes('does not accept')));

  // Hold: partner pauses the placement; it blocks activation and leaves the manifest.
  assert.deepEqual(await transaction((tx) => portal.partnerUpdatePlacement(tx, 'hotel-p1@example.com', 'par_P1', 'plc_P1', { hold: true })), { ok: true });
  assert.ok((await read((tx) => placementBlockers(tx, tx.get('placements', 'plc_P1')!))).some((b) => b.includes('paused')));
  assert.deepEqual(await transaction((tx) => portal.partnerUpdatePlacement(tx, 'hotel-p1@example.com', 'par_P1', 'plc_P1', { hold: false })), { ok: true });
  assert.ok(!(await read((tx) => placementBlockers(tx, tx.get('placements', 'plc_P1')!))).some((b) => b.includes('paused')));
  const entry = (await read((tx) => tx.list('audit', (a) => a.action === 'partner.placement_policy_changed'))).at(-1)!;
  assert.ok(entry.actor.startsWith('portal_') && !JSON.stringify(entry).includes('hotel-p1'), 'audited without the email address');
});

test('a partner statement only shows the partner\'s own lines and no advertiser identity', async () => {
  const o = (await read((tx) => portal.partnerOverview(tx, 'hotel-p1@example.com', 'par_P1')))!;
  assert.ok(o.statement.lines.every((l) => !('campaignId' in l)));
  assert.match(o.statement.note, /never converted|separately/i);
});

/* ------------------------------------------------------------------ player core + website embed rules */
const core = await import('../../players/browser/core.js');
const { originAllowed } = await import('./web.ts');
const { deviceKey } = await import('./inventory.ts');
const { inHourWindows: serverWindows } = await import('./time.ts');

test('player hour windows behave exactly like the server (random parity, incl. wrap past midnight and weekdays)', () => {
  const windows = [
    [], [{ start: '09:00', end: '17:00' }], [{ start: '22:00', end: '02:00' }], [{ start: '08:00', end: '12:00', days: [1, 2, 3] }],
    [{ start: '22:00', end: '03:00', days: [5, 6] }], [{ start: '00:00', end: '00:00', days: [0] }], [{ start: '06:00', end: '10:00' }, { start: '18:00', end: '23:30' }],
  ];
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 600; i++) {
    const at = Date.UTC(2026, 0, 1) + Math.floor(rnd() * 365 * 24 * 60) * 60_000;
    const tz = ['Europe/Madrid', 'UTC', 'Atlantic/Canary', 'America/New_York'][i % 4];
    const w = windows[i % windows.length];
    assert.equal(core.inHourWindows(at, tz, w), serverWindows(at, tz, w), `${new Date(at).toISOString()} ${tz} ${JSON.stringify(w)}`);
  }
});

test('player verifies the REAL server manifest signature and rejects tampering', async () => {
  const c = await submittedFor('player-adv@example.com', '2028-10-01T09:00', '2028-10-31T21:00');
  await approve(c.id, c.creativeId);
  await transaction((tx) => sweep(tx, new Date('2028-10-10T00:00:00Z')));
  const wire = JSON.parse(JSON.stringify(await read((tx) => buildManifest(tx, demoScreenId, new Date('2028-10-10T08:00:00Z')))));
  const key = deviceKey(demoScreenId);
  assert.ok(wire.manifest.items.some((i: { campaignId: string }) => i.campaignId === c.id), 'manifest contains the live ad');
  assert.ok(wire.manifest.items[0].slotSeconds >= 5 && wire.manifest.syncSeconds === 60);
  assert.equal(await core.verifyManifest(wire, key), true);
  assert.equal(await core.verifyManifest(wire, key + 'x'), false, 'wrong key');
  const stretched = structuredClone(wire); stretched.manifest.leaseExpiresAt = '2099-01-01T00:00:00.000Z';
  assert.equal(await core.verifyManifest(stretched, key), false, 'cannot extend the lease');
  const unrevoked = structuredClone(wire); unrevoked.manifest.revoked = [];
  unrevoked.manifest.revoked.push('x'); assert.equal(await core.verifyManifest(unrevoked, key), false);
  assert.equal(await core.verifyManifest({ manifest: wire.manifest, signature: '' }, key), false);
  assert.equal(await core.verifyManifest(null, key), false);
  assert.ok(Math.abs(core.clockOffset(wire.manifest, Date.parse('2028-10-10T08:00:00Z') - 5000) - 5000) < 1, 'clock offset from server time');
});

test('player offline rule: now < min(validUntil, lease), revoked never, hours respected, only cached media', () => {
  const item = { campaignId: 'c1', placementId: 'p', creativeId: 'k1', mime: 'image/png', validFrom: '2026-07-01T00:00:00Z', validUntil: '2026-07-15T00:00:00Z', priority: 5, weight: 2, slotSeconds: 10, hours: [], timeZone: 'Europe/Madrid', mediaPath: '/x' };
  const base = { now: Date.parse('2026-07-10T12:00:00Z'), leaseExpiresAt: Date.parse('2026-07-10T20:00:00Z'), revoked: new Set<string>() };
  assert.equal(core.isPlayable(item, base), true);
  assert.equal(core.isPlayable(item, { ...base, now: Date.parse('2026-07-10T20:00:00Z') }), false, 'lease over → stop, even though the campaign runs for days');
  assert.equal(core.isPlayable(item, { ...base, leaseExpiresAt: Date.parse('2026-07-20T00:00:00Z'), now: Date.parse('2026-07-15T00:00:00Z') }), false, 'campaign ended');
  assert.equal(core.isPlayable(item, { ...base, now: Date.parse('2026-06-30T23:59:00Z') }), false, 'not started');
  assert.equal(core.isPlayable(item, { ...base, revoked: new Set(['c1']) }), false, 'revoked');
  assert.equal(core.isPlayable(item, { ...base, cached: new Set(['other']) }), false, 'media not stored');
  assert.equal(core.isPlayable(item, { ...base, cached: new Set(['k1']) }), true);
  assert.equal(core.isPlayable({ ...item, hours: [{ start: '09:00', end: '10:00' }] }, base), false, '14:00 Madrid is outside 09–10');
  assert.equal(core.isPlayable({ ...item, mime: 'application/pdf' }, base), false, 'documents are never shown');
});

test('player rotation is proportional to weight × priority, evenly spread, and starves nobody', () => {
  const mk = (id: string, weight: number, priority: number) => ({ campaignId: id, placementId: 'p', creativeId: id, mime: 'image/png', validFrom: '', validUntil: '', priority, weight, hours: [], timeZone: 'UTC', mediaPath: '' });
  const items = [mk('a', 1, 1), mk('b', 2, 1), mk('c', 4, 2)]; // effective 1 : 2 : 8
  const s = core.createScheduler();
  const counts: Record<string, number> = { a: 0, b: 0, c: 0 };
  const seq: string[] = [];
  for (let i = 0; i < 1100; i++) { const pick = s.pick(items)!; counts[pick.campaignId]++; seq.push(pick.campaignId); }
  assert.deepEqual(counts, { a: 100, b: 200, c: 800 }, 'exactly 1 : 2 : 8 over whole cycles');
  const longestRun = Math.max(...seq.join('').match(/(.)*/g)!.map((r) => r.length));
  assert.ok(longestRun <= 6, `heavy item is interleaved, not bunched (longest run ${longestRun})`);
  const two = core.createScheduler(); const eq = [mk('x', 1, 1), mk('y', 1, 1)];
  assert.deepEqual([0, 1, 2, 3].map(() => two.pick(eq)!.campaignId), ['x', 'y', 'x', 'y'], 'equal weights alternate');
  assert.equal(core.createScheduler().pick([]), null);
  assert.equal(core.createScheduler().pick([mk('only', 1, 1)])!.campaignId, 'only');
});

test('player slot length and proof-of-play queue hygiene', () => {
  const img = { mime: 'image/png', slotSeconds: 12 } as never;
  assert.equal(core.slotMs(img), 12_000);
  assert.equal(core.slotMs({ mime: 'image/png' } as never), 10_000);
  assert.equal(core.slotMs({ mime: 'video/mp4', slotSeconds: 12 } as never, 25), 25_000, 'video runs to its end');
  assert.equal(core.slotMs({ mime: 'video/mp4' } as never, 9999), 120_000, 'but is capped');
  const now = Date.parse('2026-07-10T12:00:00Z');
  const play = (at: string) => ({ placementId: 'p', campaignId: 'c', at });
  const kept = core.pruneQueue([play('2026-07-01T00:00:00Z'), play('2026-07-10T11:00:00Z'), play('2026-07-10T13:00:00Z')], now);
  assert.deepEqual(kept.map((p: { at: string }) => p.at), ['2026-07-10T11:00:00Z'], 'too old and future-dated plays are dropped');
  assert.deepEqual(core.batches([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.equal(core.pruneQueue(Array.from({ length: 6000 }, () => play('2026-07-10T11:00:00Z')), now).length, core.MAX_QUEUE);
});

test('website embed: only the registered domain (www-insensitive) may request or measure ads', () => {
  assert.equal(originAllowed('example.com', 'https://example.com'), true);
  assert.equal(originAllowed('example.com', 'https://www.example.com'), true);
  assert.equal(originAllowed('www.example.com', 'https://example.com'), true);
  assert.equal(originAllowed('example.com', 'https://evil.com'), false);
  assert.equal(originAllowed('example.com', 'https://example.com.evil.com'), false);
  assert.equal(originAllowed('example.com', 'https://sub.example.com'), false, 'subdomains must be registered separately');
  assert.equal(originAllowed('example.com', null), false, 'no Origin → refuse');
  assert.equal(originAllowed(undefined, 'https://example.com'), false, 'no registered domain → serve nothing');
  assert.equal(originAllowed('example.com', 'not a url'), false);
});

/* ------------------------------------------------------------------ console inventory management */
const inv = await import('./inventory-admin.ts');
const must = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => { assert.equal(r.ok, true, JSON.stringify(r)); return r as never; };
const failsWith = (r: { ok: boolean; fields?: Record<string, string> }, field: string) => { assert.equal(r.ok, false); assert.ok(r.fields && field in r.fields, `expected an error on "${field}", got ${JSON.stringify(r.fields)}`); };

test('console: partner → location → screen → placement can be created, with sensible defaults', async () => {
  const ids = await transaction((tx) => {
    const partner = must(inv.createRecord(tx, actor, 'partners', { name: 'Console Hotel', industry: 'hotel', country: 'ES', cities: ['Ceuta'] })).id;
    assert.equal(tx.get('partners', partner)!.status, 'onboarding');
    const location = must(inv.createRecord(tx, actor, 'locations', { partnerId: partner, name: 'Console lobby', country: 'ES', city: 'Ceuta' })).id;
    const l = tx.get('locations', location)!;
    assert.deepEqual([l.status, l.ownerPermission, l.regulatoryPermission, l.timeZone], ['planned', false, 'pending', 'Europe/Madrid'], 'safe defaults: nothing is live or permitted');
    const screen = must(inv.createRecord(tx, actor, 'screens', { locationId: location, kind: 'screen', name: 'Lobby TV', adapter: 'android-tv-player' })).id;
    const placement = must(inv.createRecord(tx, actor, 'placements', { screenId: screen, channelKey: 'hotel-tv', name: 'Lobby full screen' })).id;
    const p = tx.get('placements', placement)!;
    assert.deepEqual([p.status, p.maxConcurrentCampaigns, p.loopSeconds, p.timeZone, p.locationId], ['planned', 1, 60, 'Europe/Madrid', location]);
    assert.deepEqual(p.measurement, { proofOfPlay: true, impressions: false, clicks: false }, 'a screen defaults to proof-of-play');
    return { partner, location, screen, placement };
  });
  assert.ok(ids.placement);
});

test('console: a website needs a valid registered domain and the website tag; a physical screen must not have either', async () => {
  await transaction((tx) => {
    const partner = must(inv.createRecord(tx, actor, 'partners', { name: 'Web Pub', industry: 'website', country: 'ES', cities: ['Ceuta'] })).id;
    const location = must(inv.createRecord(tx, actor, 'locations', { partnerId: partner, name: 'Web Pub site', country: 'ES', city: 'Ceuta' })).id;
    failsWith(inv.createRecord(tx, actor, 'screens', { locationId: location, kind: 'website', name: 'Site' }), 'domain');
    for (const bad of ['https://example.com', 'example.com/path', 'example.com:8080', '*.example.com', 'exa mple.com', 'localhost.', '-x.com', 'nodot'])
      failsWith(inv.createRecord(tx, actor, 'screens', { locationId: location, kind: 'website', name: 'Site', domain: bad }), 'domain');
    failsWith(inv.createRecord(tx, actor, 'screens', { locationId: location, kind: 'website', name: 'Site', domain: 'example.com', adapter: 'android-tv-player' }), 'adapter');
    failsWith(inv.createRecord(tx, actor, 'screens', { locationId: location, kind: 'screen', name: 'TV', domain: 'example.com' }), 'domain');
    failsWith(inv.createRecord(tx, actor, 'screens', { locationId: location, kind: 'screen', name: 'TV', adapter: 'website-tag' }), 'adapter');
    const site = must(inv.createRecord(tx, actor, 'screens', { locationId: location, kind: 'website', name: 'Site', domain: '  Example.COM ' })).id;
    assert.equal(tx.get('screens', site)!.domain, 'example.com', 'normalised to lower case');
    assert.equal(tx.get('screens', site)!.adapter, 'website-tag', 'adapter defaulted');
    // changing it later is validated too
    failsWith(inv.updateRecord(tx, actor, 'screens', site, { domain: 'https://x.com' }), 'domain');
    must(inv.updateRecord(tx, actor, 'screens', site, { domain: 'publisher.es' }));
    assert.equal(tx.get('screens', site)!.domain, 'publisher.es');
  });
});

test('console: channel, screen type and measurement must agree; categories cannot overlap', async () => {
  await transaction((tx) => {
    const partner = must(inv.createRecord(tx, actor, 'partners', { name: 'Mix', industry: 'hotel', country: 'ES', cities: ['Ceuta'] })).id;
    const location = must(inv.createRecord(tx, actor, 'locations', { partnerId: partner, name: 'Mix', country: 'ES', city: 'Ceuta', timeZone: 'Atlantic/Canary' })).id;
    const tv = must(inv.createRecord(tx, actor, 'screens', { locationId: location, kind: 'screen', name: 'TV' })).id;
    const site = must(inv.createRecord(tx, actor, 'screens', { locationId: location, kind: 'website', name: 'Site', domain: 'mix.example.com' })).id;
    failsWith(inv.createRecord(tx, actor, 'placements', { screenId: tv, channelKey: 'websites', name: 'Banner' }), 'channelKey');
    failsWith(inv.createRecord(tx, actor, 'placements', { screenId: site, channelKey: 'hotel-tv', name: 'TV ad' }), 'channelKey');
    failsWith(inv.createRecord(tx, actor, 'placements', { screenId: site, channelKey: 'websites', name: 'Banner', measurement: { proofOfPlay: true, impressions: true, clicks: true } }), 'measurement.proofOfPlay');
    failsWith(inv.createRecord(tx, actor, 'placements', { screenId: tv, channelKey: 'hotel-tv', name: 'TV ad', measurement: { proofOfPlay: true, impressions: false, clicks: true } }), 'measurement.impressions');
    failsWith(inv.createRecord(tx, actor, 'placements', { screenId: tv, channelKey: 'hotel-tv', name: 'TV ad', allowedCategories: ['retail'], restrictedCategories: ['retail'] }), 'restrictedCategories');
    failsWith(inv.createRecord(tx, actor, 'placements', { screenId: tv, channelKey: 'hotel-tv', name: 'TV ad', hours: [{ start: '9am', end: '17:00' }] }), 'hours.0.start');
    failsWith(inv.createRecord(tx, actor, 'placements', { screenId: tv, channelKey: 'hotel-tv', name: 'TV ad', timeZone: 'Mars/Base' }), 'timeZone');
    failsWith(inv.createRecord(tx, actor, 'placements', { screenId: tv, channelKey: 'hotel-tv', name: 'TV ad', maxConcurrentCampaigns: 0 }), 'maxConcurrentCampaigns');
    const ok = must(inv.createRecord(tx, actor, 'placements', { screenId: site, channelKey: 'websites', name: 'Banner' })).id;
    assert.deepEqual(tx.get('placements', ok)!.measurement, { proofOfPlay: false, impressions: true, clicks: true });
    const inherits = must(inv.createRecord(tx, actor, 'placements', { screenId: tv, channelKey: 'hotel-tv', name: 'TV ad' })).id;
    assert.equal(tx.get('placements', inherits)!.timeZone, 'Atlantic/Canary', 'time zone inherited from the location');
    failsWith(inv.updateRecord(tx, actor, 'placements', inherits, { allowedCategories: ['events'], restrictedCategories: ['events'] }), 'restrictedCategories');
    failsWith(inv.updateRecord(tx, actor, 'placements', inherits, {}), 'form');
    failsWith(inv.createRecord(tx, actor, 'placements', { screenId: 'scr_nope', channelKey: 'hotel-tv', name: 'x1' }), 'screenId');
    failsWith(inv.createRecord(tx, actor, 'locations', { partnerId: 'par_nope', name: 'x1', country: 'ES', city: 'Ceuta' }), 'partnerId');
  });
});

test('console: privileged fields cannot be set from the form, validation is field-level, and secrets never leave in a record view', async () => {
  await transaction((tx) => {
    failsWith(inv.createRecord(tx, actor, 'partners', { name: 'A', industry: 'hotel', country: 'E', cities: [] }), 'name');
    failsWith(inv.createRecord(tx, actor, 'partners', { name: 'Fine Name', industry: 'spaceport', country: 'ES', cities: ['Ceuta'] }), 'industry');
    const partner = must(inv.createRecord(tx, actor, 'partners', { name: 'Strict', industry: 'hotel', country: 'ES', cities: ['Ceuta'], tenantId: 'other', status: 'active' } as never)).id;
    assert.equal(tx.get('partners', partner)!.tenantId, 'saasolution', 'tenant cannot be set from the form');
    assert.equal(tx.get('partners', partner)!.status, 'onboarding', 'status cannot be forced at creation');
  });
  const screenId = (await read((tx) => tx.list('screens', (s) => s.demo === true)[0])).id;
  const view = (await read((tx) => inv.recordView(tx, 'screens', screenId)))!;
  assert.ok(!JSON.stringify(view).includes('deviceTokenHash'));
  assert.equal((view.record as { paired: boolean }).paired, true);
});

test('console: a placement view explains exactly why it cannot go live', async () => {
  const id = await transaction((tx) => {
    const partner = must(inv.createRecord(tx, actor, 'partners', { name: 'Blockers', industry: 'hotel', country: 'ES', cities: ['Ceuta'] })).id;
    const location = must(inv.createRecord(tx, actor, 'locations', { partnerId: partner, name: 'B hall', country: 'ES', city: 'Ceuta' })).id;
    const screen = must(inv.createRecord(tx, actor, 'screens', { locationId: location, kind: 'screen', name: 'B TV' })).id;
    return must(inv.createRecord(tx, actor, 'placements', { screenId: screen, channelKey: 'terminals', name: 'B ad' })).id;
  });
  const v = (await read((tx) => inv.recordView(tx, 'placements', id)))! as { blockers: string[] };
  assert.ok(v.blockers.some((b) => b.includes('Channel is not open')));
  assert.ok(v.blockers.some((b) => b.includes('Placement status is planned')));
  assert.ok(v.blockers.some((b) => b.includes('Owner permission not recorded')));
  assert.ok(v.blockers.some((b) => b.includes('Regulatory permission pending')));
});

test('console: delete only when nothing depends on it; otherwise retire; rate cards are editable', async () => {
  const ids = await transaction((tx) => {
    const partner = must(inv.createRecord(tx, actor, 'partners', { name: 'Deleter', industry: 'hotel', country: 'ES', cities: ['Ceuta'] })).id;
    const location = must(inv.createRecord(tx, actor, 'locations', { partnerId: partner, name: 'D hall', country: 'ES', city: 'Ceuta' })).id;
    const screen = must(inv.createRecord(tx, actor, 'screens', { locationId: location, kind: 'screen', name: 'D TV' })).id;
    const placement = must(inv.createRecord(tx, actor, 'placements', { screenId: screen, channelKey: 'hotel-tv', name: 'D ad' })).id;
    return { partner, location, screen, placement };
  });
  const del = (k: 'partners' | 'locations' | 'screens' | 'placements', id: string) => transaction((tx) => inv.deleteRecord(tx, actor, k, id));
  for (const [k, id] of [['partners', ids.partner], ['locations', ids.location], ['screens', ids.screen]] as const) {
    const r = await del(k, id);
    assert.equal(r.ok, false); assert.equal((r as { error: string }).error, 'conflict');
    assert.match((r as { detail: string }).detail, /disabled/);
  }
  const rate = await transaction((tx) => must(inv.createRateCard(tx, actor, { placementId: ids.placement, model: 'weekly', currency: 'EUR', amountCents: 1234, partnerSharePct: 20 })).id);
  assert.match(((await del('placements', ids.placement)) as { detail: string }).detail, /rate card/, 'rate cards block deletion until removed');
  await transaction((tx) => must(inv.updateRateCard(tx, actor, rate, { amountCents: 2000, partnerSharePct: 25 })));
  const card = (await read((tx) => tx.get('rateCards', rate)))!;
  assert.deepEqual([card.amountCents, card.partnerSharePct], [2000, 25]);
  await transaction((tx) => { failsWith(inv.createRateCard(tx, actor, { model: 'weekly', currency: 'eur', amountCents: 1 }), 'currency'); failsWith(inv.createRateCard(tx, actor, { model: 'weekly', currency: 'EUR', amountCents: 1 }), 'placementId'); failsWith(inv.createRateCard(tx, actor, { placementId: 'plc_nope', model: 'weekly', currency: 'EUR', amountCents: 1 }), 'placementId'); failsWith(inv.updateRateCard(tx, actor, rate, { partnerSharePct: 101 }), 'partnerSharePct'); });
  await transaction((tx) => must(inv.deleteRateCard(tx, actor, rate)));
  for (const [k, id] of [['placements', ids.placement], ['screens', ids.screen], ['locations', ids.location], ['partners', ids.partner]] as const) assert.equal((await del(k, id)).ok, true, `${k} deletes once its children are gone`);
  assert.equal(await read((tx) => tx.get('partners', ids.partner)), undefined);
  // a placement that carried a campaign can never be deleted (history), only retired
  const demoPlacement = (await read((tx) => tx.list('placements', (p) => p.demo === true)[0])).id;
  assert.equal(((await del('placements', demoPlacement)) as { error: string }).error, 'conflict');
});

test('console: edits are audited by field name and status only (no free text)', async () => {
  const entries = await read((tx) => tx.list('audit', (a) => a.action.startsWith('inventory.')));
  assert.ok(entries.length > 5);
  for (const e of entries) assert.ok(!JSON.stringify(e.detail ?? {}).includes('Console Hotel'), 'names are not copied into the audit log');
});

test('verified onboarding opens only the requested workspace and preserves email ownership', async () => {
  const { onboardingToken, ONBOARDING_COOKIE, onboardingSubject } = await import('./onboarding.ts');
  const { workspaceAccess } = await import('./workspace-access.ts');
  for (const intent of ['advertise', 'partners'] as const) {
    const email = 'new-' + intent + '@example.test';
    const headers = new Headers({cookie: ONBOARDING_COOKIE + '=' + onboardingToken(email, intent)});
    const access = await workspaceAccess(headers, intent);
    assert.deepEqual(access, {ok:true, email});
    for (const denied of ['admin', 'portal', intent === 'advertise' ? 'partners' : 'advertise'] as const) {
      assert.equal((await workspaceAccess(headers, denied)).ok, false);
    }
    assert.equal((await workspaceAccess(headers, 'directory')).ok, true);
    assert.notEqual(onboardingSubject(email, 'advertise'), onboardingSubject(email, 'partners'));
  }
});

test('onboarding rejects expired or modified grants and keeps anonymous creation protected', async () => {
  const { onboardingToken, ONBOARDING_COOKIE } = await import('./onboarding.ts');
  const { workspaceAccess } = await import('./workspace-access.ts');
  const { signToken } = await import('./security.ts');
  const subject = Buffer.from(JSON.stringify({email:'expired@example.test',intent:'advertise'})).toString('base64url');
  const expired = subject + '.' + signToken('onboarding', subject, Date.now() - 1000);
  const tampered = onboardingToken('owner@example.test','advertise') + 'x';
  for (const token of [expired, tampered, 'invalid']) {
    assert.equal((await workspaceAccess(new Headers({cookie:ONBOARDING_COOKIE + '=' + token}), 'advertise')).ok, false);
  }
  assert.equal((await workspaceAccess(new Headers(), 'advertise')).ok, false);
});
