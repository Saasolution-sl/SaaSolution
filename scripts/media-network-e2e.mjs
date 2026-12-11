/**
 * End-to-end API check against a RUNNING DEV SERVER (never run against production: it creates demo inventory,
 * a campaign and a partner). Requires in .env.local: a super_admin credential (without TOTP), MEDIA_NETWORK_JOB_SECRET,
 * MEDIA_NETWORK_SCAN_DEV_BYPASS=1.
 *   MN_BEARER="<id>.<secret>" MN_JOB_SECRET="<secret>" node scripts/media-network-e2e.mjs
 */
const BASE = process.env.MN_BASE ?? 'http://localhost:3000';
const bearer = process.env.MN_BEARER ?? '';
const JOB_SECRET = process.env.MN_JOB_SECRET ?? '';
if (!bearer || !JOB_SECRET || !/localhost|127\.0\.0\.1/.test(BASE)) { console.error('Set MN_BEARER and MN_JOB_SECRET; the target must be localhost.'); process.exit(2); }
const ORIGIN = { Origin: BASE };
let pass = 0; let failures = 0;
const check = (name, cond, extra = '') => { if (cond) pass++; else failures++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + extra}`); };

const api = async (path, { method = 'GET', body, headers = {}, auth = false, form } = {}) => {
  const r = await fetch(`${BASE}/api/media-network/${path}`, {
    method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...ORIGIN, ...(auth ? { Authorization: `Bearer ${bearer}` } : {}), ...headers },
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });
  let json = {}; try { json = await r.json(); } catch { /* not json */ }
  return { status: r.status, json, headers: r.headers };
};
const admin = (path, method = 'GET', body) => api(`admin/${path}`, { method, body, auth: true });

function png(w, h, pad = 2000) {
  const b = Buffer.alloc(33 + pad);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
  b.writeUInt32BE(13, 8); b.write('IHDR', 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20);
  return b;
}
const upload = (id, token, bytes, name, type = 'image/png') => { const f = new FormData(); f.append('file', new File([bytes], name, { type })); return api(`campaigns/${id}/uploads`, { method: 'POST', form: f, headers: { 'x-draft-token': token } }); };

// ---- security basics
check('admin API refuses anonymous', (await api('admin/channels')).status === 401);
check('admin API refuses a wrong key', (await api('admin/channels', { headers: { Authorization: 'Bearer supe-aaaaaaaa.' + 'x'.repeat(40) } })).status === 401);
check('browser writes need a trusted Origin', (await fetch(`${BASE}/api/media-network/campaigns`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example',Authorization:'Bearer ' + bearer }, body: JSON.stringify({ email: 'a@b.co', data: {} }) })).status === 403);
check('anonymous channel catalogue is denied', (await api('channels')).status === 401);
check('authorised channel list works', (await api('channels', {auth:true})).json.channels?.length === 8);
for (const path of ['campaigns','partners','interest']) check('anonymous ' + path + ' creation denied', (await api(path,{method:'POST',body:{}})).status === 401);

// ---- admin: open hotel TV as a pilot, seed demo inventory
let r = await admin('channels/hotel-tv', 'PUT', { status: 'pilot' });
check('admin opens hotel-tv as pilot', r.status === 200, JSON.stringify(r.json));
r = await admin('demo/seed', 'POST', {});
check('demo seed ok', r.status === 201 || r.status === 200, JSON.stringify(r.json));
let deviceToken = r.json.deviceToken;
let placementId = r.json.placementId;
if (!deviceToken) {
  // Already seeded by an earlier run: find the demo screen/placement and issue fresh device credentials.
  const tree = (await admin('inventory/tree')).json.tree;
  const find = (n, level) => (n.level === level && n.demo ? n : n.children.map((c) => find(c, level)).find(Boolean));
  const screen = find(tree, 'screen');
  placementId = find(tree, 'placement')?.id;
  const issued = await admin(`inventory/screens/${screen.id}/credentials`, 'POST', {});
  check('re-issues device credentials for the existing demo screen', issued.status === 201, JSON.stringify(issued.json));
  deviceToken = issued.json.deviceToken;
}
r = await admin('channels/bus-stops', 'PUT', { status: 'pilot' });
check('cannot take public infrastructure live without recorded permissions', r.status === 409 && r.json.error === 'permissionsMissing', JSON.stringify(r.json));

// ---- advertiser flow
const email = `e2e${Date.now()}@example.com`;
const data = {
  company: { name: 'E2E Café SL', country: 'Spain', vatNumber: 'ESB1234' }, contact: { name: 'Ana', email, phone: '+34 600 000 000' },
  industry: 'food-drink', category: 'food-drink', campaignName: 'E2E summer', objective: 'Promote the summer menu to visitors.', channels: ['hotel-tv'],
  country: 'Spain', city: 'Ceuta', startLocal: '2026-11-01T09:00', endLocal: '2027-02-01T21:00', timeZone: 'Europe/Madrid', displayHours: [], frequency: 'standard', budget: 300, currency: 'EUR',
  designAssistance: false, sponsoredDisclosure: true, privacyAccepted: true,
};
r = await api('campaigns', { method: 'POST', auth:true, body: { email, data } });
check('draft created', r.status === 201 && r.json.draftToken, JSON.stringify(r.json));
const { id, draftToken } = r.json;
const H = { 'x-draft-token': draftToken };
check('draft not readable without token', (await api(`campaigns/${id}`)).status === 404);
check('draft readable with token', (await api(`campaigns/${id}`, { headers: H })).status === 200);

r = await api(`campaigns/${id}/submit`, { method: 'POST', headers: H });
check('cannot submit before email verification', r.status === 409 && r.json.error === 'unverified', JSON.stringify(r.json));

r = await api(`campaigns/${id}/verify`, { method: 'POST', body: { action: 'send', locale: 'en' }, headers: H });
check('verification code sent (dev outbox)', r.status === 200 && /^\d{6}$/.test(r.json.devCode ?? ''), JSON.stringify(r.json));
const code = r.json.devCode;
r = await api(`campaigns/${id}/verify`, { method: 'POST', body: { action: 'confirm', code: code === '000000' ? '111111' : '000000' }, headers: H });
check('wrong code rejected', r.status === 400);
r = await api(`campaigns/${id}/verify`, { method: 'POST', body: { action: 'confirm', code }, headers: H });
check('right code verifies', r.status === 200 && r.json.verified === true, JSON.stringify(r.json));

r = await upload(id, draftToken, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), 'evil.png');
check('SVG disguised as PNG is rejected by content', r.status === 400 && r.json.error === 'type', JSON.stringify(r.json));
r = await upload(id, draftToken, Buffer.from('MZ\x90\x00 fake exe'), 'run.pdf', 'application/pdf');
check('executable disguised as PDF is rejected', r.status === 400);
r = await upload(id, draftToken, png(800, 600), 'wrong-size.png');
check('wrong-size PNG accepted but flagged against hotel-tv spec', r.status === 201 && r.json.issues.length > 0, JSON.stringify(r.json));
const wrongId = r.json.id;
await api(`campaigns/${id}/uploads?creativeId=${wrongId}`, { method: 'DELETE', headers: H });
r = await upload(id, draftToken, png(1920, 1080), 'good.png');
check('correct-size PNG passes spec', r.status === 201 && r.json.issues.length === 0 && r.json.scan === 'clean', JSON.stringify(r.json));
const creativeId = r.json.id;

r = await api(`campaigns/${id}/submit`, { method: 'POST', headers: H });
check('submit → booking request (priced inventory exists), not published', r.status === 200 && r.json.kind === 'booking_request' && /^MN-\d{8}-/.test(r.json.reference), JSON.stringify(r.json));

// ---- admin workflow
r = await admin('campaigns');
check('admin sees the submission', r.json.campaigns?.some((c) => c.id === id));
r = await admin(`campaigns/${id}/review`, 'POST', { decision: 'approve' });
check('cannot approve campaign while creative is unmoderated', r.status === 409 && r.json.error === 'creativesNotApproved', JSON.stringify(r.json));
r = await admin(`creatives/${creativeId}/moderate`, 'POST', { decision: 'approved' });
check('moderate creative', r.status === 200, JSON.stringify(r.json));
r = await admin(`campaigns/${id}/review`, 'POST', { decision: 'approve', priority: 7 });
check('approve campaign', r.status === 200, JSON.stringify(r.json));
r = await admin(`campaigns/${id}/quote`, 'POST', {});
check('quote created from rate cards', r.status === 201 && r.json.totalCents > 0, JSON.stringify(r.json));
const detail = await admin(`campaigns/${id}`);
check('admin detail has signed creative URL', detail.json.creatives?.[0]?.url?.includes('sig='));
const mediaUrl = detail.json.creatives[0].url;
check('media without signature refused', (await fetch(`${BASE}/api/media-network/media/${creativeId}`)).status === 403);
const media = await fetch(`${BASE}${mediaUrl}`);
check('media with valid signature served with hardening headers', media.status === 200 && media.headers.get('x-content-type-options') === 'nosniff' && (media.headers.get('content-security-policy') ?? '').includes('sandbox'));
r = await admin(`campaigns/${id}/accept-quote`, 'POST', {});
check('record quote accepted', r.status === 200);

const sweep = () => fetch(`${BASE}/api/media-network/jobs/sweep`, { method: 'POST', headers: { Authorization: `Bearer ${JOB_SECRET}` } }).then((x) => x.json());
let sw = await sweep();
check('not active before payment is verified', !sw.lifecycle.activated.includes(id), JSON.stringify(sw));
check('sweep without secret refused', (await fetch(`${BASE}/api/media-network/jobs/sweep`, { method: 'POST' })).status === 401);
r = await admin(`campaigns/${id}/verify-payment`, 'POST', { reference: 'BANK-123' });
check('record payment verified', r.status === 200, JSON.stringify(r.json));
sw = await sweep();
check('sweep schedules/activates the campaign', sw.lifecycle.activated.includes(id) || sw.lifecycle.scheduled.includes(id), JSON.stringify(sw));
sw = await sweep();
check('second sweep is a no-op (idempotent)', sw.lifecycle.activated.length === 0 && sw.lifecycle.scheduled.length === 0 && sw.lifecycle.expired.length === 0, JSON.stringify(sw));
const active = (await admin(`campaigns/${id}`)).json.status;
check(`campaign status is active (got ${active})`, active === 'active' || active === 'scheduled');

// ---- device
r = await fetch(`${BASE}/api/media-network/devices/manifest`, { headers: { Authorization: `Bearer ${deviceToken}` } });
const man = await r.json();
check('device manifest returns the ad with a lease + signature', r.status === 200 && man.manifest.items.length >= 1 && man.manifest.leaseExpiresAt && man.signature, JSON.stringify(man).slice(0, 200));
check('device manifest refuses unknown token', (await fetch(`${BASE}/api/media-network/devices/manifest`, { headers: { Authorization: 'Bearer ' + 'z'.repeat(40) } })).status === 401);
const play = await fetch(`${BASE}/api/media-network/devices/events`, { method: 'POST', headers: { Authorization: `Bearer ${deviceToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ plays: [{ placementId, campaignId: id, creativeId, at: new Date().toISOString() }, { placementId: 'plc_nope', campaignId: id, creativeId, at: new Date().toISOString() }] }) }).then((x) => x.json());
check('proof-of-play: valid play accepted, bogus rejected', play.accepted === 1 && play.rejected === 1, JSON.stringify(play));
r = await admin('reports/summary');
check('report keeps tiers separate and counts 1 verified playback', r.json.measurement.verifiedPlaybacks.value >= 1 && 'estimatedAudience' in r.json.measurement && typeof r.json.measurement.measuredImpressions.value === 'number' && r.json.measurement.measuredImpressions.kind !== r.json.measurement.verifiedPlaybacks.kind, JSON.stringify(r.json.measurement));

// ---- emergency suspension
r = await admin(`campaigns/${id}/suspend`, 'POST', { reason: 'e2e test' });
check('emergency suspend', r.status === 200);
const man2 = await (await fetch(`${BASE}/api/media-network/devices/manifest`, { headers: { Authorization: `Bearer ${deviceToken}` } })).json();
check('suspended ad leaves the manifest and is listed as revoked', !man2.manifest.items.some((i) => i.campaignId === id) && man2.manifest.revoked.includes(id));

// ---- audit
r = await admin('audit?limit=500');
check('audit chain intact and contains our actions', r.json.chain.ok === true && r.json.entries.some((e) => e.action === 'campaign.suspended'), JSON.stringify(r.json.chain));

// ---- partners
const pdata = { industry: 'hotel', company: 'E2E Hotel', contactName: 'Marta', email: `hotel${Date.now()}@example.com`, phone: '+34 600 111 222', propertyType: 'Hotel', countries: 'Spain', cities: 'Ceuta', locationCount: 1, screenCount: 40, mediaFormats: ['image', 'video'], connectivity: 'fibre', permittedCategories: ['food-drink'], restrictedCategories: ['gambling'], commercialModel: 'revenue_share', hotel: { rooms: 80, hospitalityTvInterest: 'yes' }, privacyAccepted: true, startedAt: Date.now() - 10_000 };
r = await api('partners', { method: 'POST', auth:true, body: pdata });
check('partner application created, pending email verification', r.status === 201 && r.json.devCode, JSON.stringify(r.json));
const pid = r.json.id; const ptoken = r.json.resumeToken; const partnerEmail = pdata.email;
r = await api(`partners/${pid}/verify`, { method: 'POST', body: { code: r.json.devCode }, headers: { 'x-draft-token': ptoken } });
check('partner email verified', r.status === 200);
const pf = new FormData(); pf.append('file', new File([png(640, 480)], 'photo.png', { type: 'image/png' }));
r = await api(`partners/${pid}/uploads`, { method: 'POST', form: pf, headers: { 'x-draft-token': ptoken } });
check('partner photo uploaded', r.status === 201, JSON.stringify(r.json));
r = await admin('partners/applications');
check('admin sees verified partner application', r.json.applications.some((a) => a.id === pid));
r = await admin(`partners/applications/${pid}/review`, 'POST', { decision: 'approved' });
check('admin approves → partner org created', r.status === 200 && r.json.partnerId, JSON.stringify(r.json));
const approvedPartnerId = r.json.partnerId;

// ---- interest, privacy, CRM
r = await api('interest', { method: 'POST', auth:true, body: { channel: 'terminals', email: `i${Date.now()}@example.com`, consent: true, locale: 'es' } });
check('interest registered for a planned channel', r.status === 201);
r = await api('interest', { method: 'POST', auth:true, body: { channel: 'terminals', email: 'x@example.com', consent: false } });
check('interest needs consent', r.status === 400);
r = await api('data-requests', { method: 'POST', body: { kind: 'access', email: 'someone@example.com' } });
check('data-subject request recorded', r.status === 201);

r = await admin('leads', 'POST', { segment: 'hotel', organisation: 'Hotel Ceuta Test', contactName: 'Marta', email: 'gm@hotel-test.example', source: 'e2e', language: 'es', contactPermission: 'none', channelPreference: 'any' });
const leadId = r.json.id; check('lead created', r.status === 201);
r = await admin(`leads/${leadId}/outreach`, 'POST', {});
check('outreach DRAFT created from hotel template (not sent)', r.status === 201 && r.json.status === 'draft' && r.json.body.includes('HospitalityTV') && r.json.body.includes('unsubscribe'), JSON.stringify(r.json).slice(0, 200));
const outId = r.json.id;
r = await admin(`outreach/${outId}/send`, 'POST', {});
check('unapproved draft cannot be sent', r.status === 422);
await admin(`outreach/${outId}/approve`, 'POST', {});
r = await admin(`outreach/${outId}/send`, 'POST', {});
check('approved but no lawful basis → blocked by LSSI gate', r.status === 422 && (r.json.reasons ?? []).some((x) => x.includes('LSSI')), JSON.stringify(r.json));

// ---- portals (cookie session; sign-in by e-mailed code)
const portalCall = async (path, { method = 'GET', body, cookie, form } = {}) => {
  const res = await fetch(`${BASE}/api/media-network/portal/${path}`, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...ORIGIN, ...(cookie ? { Cookie: cookie } : {}) }, body: form ?? (body ? JSON.stringify(body) : undefined) });
  let json = {}; try { json = await res.json(); } catch { /* none */ }
  return { status: res.status, json, setCookie: res.headers.getSetCookie().find(c => /; Path=\/;/.test(c)) };
};
const portalLogin = async (addr) => {
  const l = await portalCall('login', { method: 'POST', body: { email: addr, locale: 'en' } });
  if (!l.json.devCode) return { l };
  const v = await portalCall('verify', { method: 'POST', body: { email: addr, code: l.json.devCode } });
  return { l, v, cookie: v.setCookie?.split(';')[0] };
};
const unknown = await portalLogin(`nobody-${Date.now()}@example.com`);
check('portal: unknown e-mail gets the same answer and no code', unknown.l.json.sent === true && !unknown.l.json.devCode, JSON.stringify(unknown.l.json));
check('portal: API refuses without a session', (await portalCall('campaigns')).status === 401);
check('portal: browser writes need a trusted Origin', (await fetch(`${BASE}/api/media-network/portal/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' }, body: JSON.stringify({ email }) })).status === 403);
const adv = await portalLogin(email);
check('portal: advertiser signs in with the e-mailed code', adv.v?.status === 200 && /mn_portal=/.test(adv.v.setCookie ?? ''), JSON.stringify(adv.v?.json));
check('portal: session cookie is HttpOnly + SameSite=Strict', /HttpOnly/i.test(adv.v?.setCookie ?? '') && /SameSite=Strict/i.test(adv.v?.setCookie ?? ''));
const badCode = await portalCall('verify', { method: 'POST', body: { email, code: '000000' } });
check('portal: wrong code refused, no cookie', badCode.status === 400 && !badCode.setCookie);
const mine = await portalCall('campaigns', { cookie: adv.cookie });
check('portal: advertiser sees their campaign (suspended) and no internal reasons', mine.json.campaigns?.some((c) => c.id === id && c.status === 'suspended') && !JSON.stringify(mine.json).includes('e2e test'), JSON.stringify(mine.json).slice(0, 200));

// a second advertiser must not see or touch it
const other = `other${Date.now()}@example.com`;
const o1 = await api('campaigns', { method: 'POST', auth:true, body: { email: other, data: { ...data, contact: { ...data.contact, email: other } } } });
const oc = await api(`campaigns/${o1.json.id}/verify`, { method: 'POST', body: { action: 'send' }, headers: { 'x-draft-token': o1.json.draftToken } });
await api(`campaigns/${o1.json.id}/verify`, { method: 'POST', body: { action: 'confirm', code: oc.json.devCode }, headers: { 'x-draft-token': o1.json.draftToken } });
const otherSession = await portalLogin(other);
check('portal: another customer cannot read or act on it', (await portalCall(`campaigns/${id}`, { cookie: otherSession.cookie })).status === 404 && (await portalCall(`campaigns/${id}/pause`, { method: 'POST', cookie: otherSession.cookie })).status === 404);
check('portal: advertiser cannot open a partner overview', (await portalCall('partner/par_any', { cookie: adv.cookie })).status === 404);

// quotation sent by staff, accepted by the advertiser in the portal
const e2 = `quote${Date.now()}@example.com`;
const qd = { ...data, startLocal: '2027-06-01T09:00', endLocal: '2027-06-20T21:00', contact: { ...data.contact, email: e2 } };
const q1 = await api('campaigns', { method: 'POST', auth:true, body: { email: e2, data: qd } });
const qH = { 'x-draft-token': q1.json.draftToken };
const qv = await api(`campaigns/${q1.json.id}/verify`, { method: 'POST', body: { action: 'send' }, headers: qH });
await api(`campaigns/${q1.json.id}/verify`, { method: 'POST', body: { action: 'confirm', code: qv.json.devCode }, headers: qH });
const qu = await upload(q1.json.id, q1.json.draftToken, png(1920, 1080), 'q.png');
await api(`campaigns/${q1.json.id}/submit`, { method: 'POST', headers: qH });
await admin(`creatives/${qu.json.id}/moderate`, 'POST', { decision: 'approved' });
await admin(`campaigns/${q1.json.id}/review`, 'POST', { decision: 'approve' });
await admin(`campaigns/${q1.json.id}/quote`, 'POST', {});
const qs = await portalLogin(e2);
let qv1 = await portalCall(`campaigns/${q1.json.id}`, { cookie: qs.cookie });
check('portal: a draft quotation is not visible to the advertiser', qv1.json.quote === undefined && qv1.json.nextStep === 'preparing_quote', JSON.stringify(qv1.json.quote));
check('portal: cannot accept a quotation that was not sent', (await portalCall(`campaigns/${q1.json.id}/quote/accept`, { method: 'POST', cookie: qs.cookie })).status === 409);
check('staff: send quote to advertiser', (await admin(`campaigns/${q1.json.id}/quote/send`, 'POST', {})).status === 200);
qv1 = await portalCall(`campaigns/${q1.json.id}`, { cookie: qs.cookie });
check('portal: sent quotation is visible with lines and total', qv1.json.quote?.totalCents > 0 && qv1.json.nextStep === 'review_quote', JSON.stringify(qv1.json.quote));
check('portal: advertiser accepts the quotation themselves', (await portalCall(`campaigns/${q1.json.id}/quote/accept`, { method: 'POST', cookie: qs.cookie })).status === 200);
qv1 = await portalCall(`campaigns/${q1.json.id}`, { cookie: qs.cookie });
check('portal: next step is awaiting payment (nothing is charged online)', qv1.json.nextStep === 'awaiting_payment', qv1.json.nextStep);
await admin(`campaigns/${q1.json.id}/verify-payment`, 'POST', { reference: 'E2E-PORTAL' });
await sweep();
const pv = await portalCall(`campaigns/${q1.json.id}`, { cookie: qs.cookie });
check('portal: status moves on after payment is verified', ['scheduled', 'active', 'approved'].includes(pv.json.status), pv.json.status);
const up = new FormData(); up.append('file', new File([png(1920, 1080)], 'replacement.png', { type: 'image/png' }));
check('portal: advertiser uploads an extra creative (pending moderation)', (await portalCall(`campaigns/${q1.json.id}/uploads`, { method: 'POST', form: up, cookie: qs.cookie })).status === 201);
check('portal: sign-out clears the cookie', /Max-Age=0/i.test((await portalCall('logout', { method: 'POST', cookie: qs.cookie })).setCookie ?? ''));

// partner portal: staff create the partner's inventory; the partner manages policy and hold
const loc = await admin('inventory/locations', 'POST', { partnerId: approvedPartnerId, name: 'E2E Hotel lobby', country: 'ES', city: 'Ceuta', status: 'pilot', ownerPermission: true, regulatoryPermission: 'not_required' });
const scr = await admin('inventory/screens', 'POST', { locationId: loc.json.id, kind: 'screen', name: 'E2E lobby TV', adapter: 'manual-ops', status: 'pilot' });
const plc = await admin('inventory/placements', 'POST', { screenId: scr.json.id, channelKey: 'restaurants', name: 'E2E lobby screen', status: 'pilot', maxConcurrentCampaigns: 2, restrictedCategories: ['gambling'], measurement: { proofOfPlay: false, impressions: false, clicks: false } });
await admin('rate-cards', 'POST', { placementId: plc.json.id, model: 'weekly', currency: 'EUR', amountCents: 7777, partnerSharePct: 35 });
check('staff: partner inventory created', loc.status === 201 && scr.status === 201 && plc.status === 201, JSON.stringify([loc.json, scr.json, plc.json]));
const ps = await portalLogin(partnerEmail);
check('portal: partner signs in', ps.v?.status === 200, JSON.stringify(ps.v?.json));
const pme = await portalCall('me', { cookie: ps.cookie });
check('portal: partner identity is the approved organisation, not an advertiser', pme.json.partners?.[0]?.id === approvedPartnerId && pme.json.advertiser === false, JSON.stringify(pme.json));
const pov = await portalCall(`partner/${approvedPartnerId}`, { cookie: ps.cookie });
check('portal: partner sees own placement and share but not the advertiser price', pov.json.placements?.length === 1 && pov.json.placements[0].sharePct === 35 && !JSON.stringify(pov.json).includes('7777'), JSON.stringify(pov.json).slice(0, 200));
const demoPartner = (await admin('inventory/tree')).json.tree.children.flatMap((cn) => cn.children).flatMap((ci) => ci.children).find((pn) => pn.demo);
check('portal: partner cannot open another partner (the demo one)', (await portalCall(`partner/${demoPartner.id}`, { cookie: ps.cookie })).status === 404);
const pch = await portalCall(`partner/${approvedPartnerId}/placements/${plc.json.id}`, { method: 'PATCH', body: { allowedCategories: ['food-drink'], restrictedCategories: ['gambling', 'alcohol'], hold: true }, cookie: ps.cookie });
check('portal: partner sets category policy and pauses the placement', pch.status === 200, JSON.stringify(pch.json));
const pov2 = await portalCall(`partner/${approvedPartnerId}`, { cookie: ps.cookie });
check('portal: changes are reflected', pov2.json.placements[0].hold === true && pov2.json.placements[0].restrictedCategories.includes('alcohol'));
check('portal: a category cannot be both allowed and restricted', (await portalCall(`partner/${approvedPartnerId}/placements/${plc.json.id}`, { method: 'PATCH', body: { allowedCategories: ['alcohol'] }, cookie: ps.cookie })).status === 400);
check('portal: partner cannot touch a placement that is not theirs', (await portalCall(`partner/${approvedPartnerId}/placements/${placementId}`, { method: 'PATCH', body: { hold: true }, cookie: ps.cookie })).status === 404);
check('portal: advertiser session cannot use the partner routes', (await portalCall(`partner/${approvedPartnerId}`, { cookie: adv.cookie })).status === 404);

// ---- website embed: registered-domain enforcement, signed beacons, cross-origin headers
await admin('channels/websites', 'PUT', { status: 'pilot' });
const wp = (await admin('inventory/partners', 'POST', { name: 'E2E Publisher', industry: 'website', country: 'ES', cities: ['Ceuta'] })).json.id;
const wl = (await admin('inventory/locations', 'POST', { partnerId: wp, name: 'E2E site', country: 'ES', city: 'Ceuta', status: 'pilot', ownerPermission: true, regulatoryPermission: 'not_required' })).json.id;
const wsc = (await admin('inventory/screens', 'POST', { locationId: wl, kind: 'website', name: 'e2e publisher site', adapter: 'website-tag', status: 'pilot', domain: 'publisher.example' })).json.id;
const wpl = (await admin('inventory/placements', 'POST', { screenId: wsc, channelKey: 'websites', name: 'E2E banner', status: 'pilot', maxConcurrentCampaigns: 3, measurement: { proofOfPlay: false, impressions: true, clicks: true } })).json.id;
await admin('rate-cards', 'POST', { placementId: wpl, model: 'weekly', currency: 'EUR', amountCents: 1000 });
const webEmail = `web${Date.now()}@example.com`;
const wd = { ...data, channels: ['websites'], startLocal: '2026-12-01T00:00', endLocal: '2027-03-01T21:00', destinationUrl: 'https://advertiser.example/offer', contact: { ...data.contact, email: webEmail } };
const w1 = await api('campaigns', { method: 'POST', auth:true, body: { email: webEmail, data: wd } });
const wH = { 'x-draft-token': w1.json.draftToken };
const wv = await api(`campaigns/${w1.json.id}/verify`, { method: 'POST', body: { action: 'send' }, headers: wH });
await api(`campaigns/${w1.json.id}/verify`, { method: 'POST', body: { action: 'confirm', code: wv.json.devCode }, headers: wH });
const wu = await upload(w1.json.id, w1.json.draftToken, png(300, 250), 'banner.png');
check('embed: 300×250 banner meets the website spec', wu.status === 201 && wu.json.issues.length === 0, JSON.stringify(wu.json));
await api(`campaigns/${w1.json.id}/submit`, { method: 'POST', headers: wH });
await admin(`creatives/${wu.json.id}/moderate`, 'POST', { decision: 'approved' });
await admin(`campaigns/${w1.json.id}/review`, 'POST', { decision: 'approve' });
await admin(`campaigns/${w1.json.id}/quote`, 'POST', {});
await admin(`campaigns/${w1.json.id}/accept-quote`, 'POST', {});
await admin(`campaigns/${w1.json.id}/verify-payment`, 'POST', { reference: 'E2E-WEB' });
await sweep();
const serveAs = (origin) => fetch(`${BASE}/api/media-network/web/serve?placement=${wpl}`, { headers: origin ? { Origin: origin } : {} });
const okServe = await serveAs('https://publisher.example');
const ad = (await okServe.json()).ad;
check('embed: registered domain gets the ad, with label, tokens and CORS header', okServe.status === 200 && ad?.impressionToken && ad?.sponsoredLabel?.en === 'Sponsored' && okServe.headers.get('access-control-allow-origin') === 'https://publisher.example', JSON.stringify(ad)?.slice(0, 160));
check('embed: www. variant of the registered domain is accepted', (await serveAs('https://www.publisher.example')).status === 200);
check('embed: another site is refused (403)', (await serveAs('https://evil.example')).status === 403);
check('embed: a subdomain must be registered separately', (await serveAs('https://sub.publisher.example')).status === 403);
check('embed: no Origin header is refused', (await serveAs(null)).status === 403);
const adMedia = await fetch(`${BASE}${ad.creativeUrl}`);
check('embed: creative is loadable cross-site (CORP cross-origin) and hardened', adMedia.status === 200 && adMedia.headers.get('cross-origin-resource-policy') === 'cross-origin' && adMedia.headers.get('x-content-type-options') === 'nosniff');
const evt = (origin, kind, token) => fetch(`${BASE}/api/media-network/web/event`, { method: 'POST', headers: { 'Content-Type': 'text/plain', ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify({ kind, placementId: ad.placementId, campaignId: ad.campaignId, token }) }).then(async (x) => ({ status: x.status, json: await x.json().catch(() => ({})) }));
check('embed: beacon from the wrong site is refused', (await evt('https://evil.example', 'impression', ad.impressionToken)).status === 403);
check('embed: an impression token cannot be used as a click', (await evt('https://publisher.example', 'click', ad.impressionToken)).status === 403);
check('embed: a forged token is refused', (await evt('https://publisher.example', 'impression', 'x.y')).status === 403);
const imp1 = await evt('https://publisher.example', 'impression', ad.impressionToken);
const imp2 = await evt('https://publisher.example', 'impression', ad.impressionToken);
check('embed: impression counted once; replay is not counted', imp1.json.counted === true && imp2.json.counted === false, JSON.stringify([imp1.json, imp2.json]));
check('embed: click counted', (await evt('https://publisher.example', 'click', ad.clickToken)).json.counted === true);
const pre = await fetch(`${BASE}/api/media-network/web/event`, { method: 'OPTIONS', headers: { Origin: 'https://publisher.example' } });
check('embed: CORS preflight answered', pre.status === 204 && pre.headers.get('access-control-allow-origin') === 'https://publisher.example');
check('embed: script is cacheable, versioned and cross-origin loadable', await fetch(`${BASE}/embed/v1.js`).then((x) => x.status === 200 && /max-age=3600/.test(x.headers.get('cache-control') ?? '') && x.headers.get('access-control-allow-origin') === '*'));
await admin(`campaigns/${w1.json.id}/suspend`, 'POST', { reason: 'e2e embed' });
check('embed: a suspended campaign stops being served at once', ((await (await serveAs('https://publisher.example')).json()).ad ?? null) === null);

// ---- player assets
for (const f of ['index.html', 'player.js', 'sw.js']) {
  const x = await fetch(`${BASE}/media-network-player/${f}`);
  check(`player: ${f} is served fresh with a locked-down policy`, x.status === 200 && /no-cache/.test(x.headers.get('cache-control') ?? '') && (f !== 'index.html' || /default-src 'none'/.test(x.headers.get('content-security-policy') ?? '')));
}

check('player: runtime refuses anonymous requests', (await fetch(BASE+'/media-network-player/runtime')).status === 401);
const pair = await fetch(BASE+'/media-network-player/runtime',{method:'POST',headers:{Authorization:'Bearer '+deviceToken}});
const runtimeCookie = pair.headers.get('set-cookie')?.split(';')[0];
check('player: the paired device can load its runtime', pair.status === 204 && (await fetch(BASE+'/media-network-player/runtime',{headers:{Cookie:runtimeCookie}})).status === 200);

// ---- console inventory management (validation, edit, retire/delete, rate cards)
const ip = await admin('inventory/partners', 'POST', { name: 'Console E2E Hotel', industry: 'hotel', country: 'ES', cities: ['Ceuta'] });
check('console: partner created (onboarding, never live by default)', ip.status === 201, JSON.stringify(ip.json));
const bad1 = await admin('inventory/partners', 'POST', { name: 'X', industry: 'spaceport', country: 'ES', cities: [] });
check('console: invalid partner returns field-level errors', bad1.status === 400 && bad1.json.fields?.name && bad1.json.fields?.industry && bad1.json.fields?.cities, JSON.stringify(bad1.json));
const il = await admin('inventory/locations', 'POST', { partnerId: ip.json.id, name: 'Console lobby', country: 'ES', city: 'Ceuta' });
const locView = (await admin(`inventory/locations/${il.json.id}`)).json;
check('console: new location defaults are safe (planned, no permission)', locView.record.status === 'planned' && locView.record.ownerPermission === false && locView.record.regulatoryPermission === 'pending', JSON.stringify(locView.record));
const siteBad = await admin('inventory/screens', 'POST', { locationId: il.json.id, kind: 'website', name: 'Console site', domain: 'https://example.com/path' });
check('console: a website domain must be a bare domain', siteBad.status === 400 && siteBad.json.fields?.domain, JSON.stringify(siteBad.json));
const physBad = await admin('inventory/screens', 'POST', { locationId: il.json.id, kind: 'screen', name: 'Console TV', adapter: 'website-tag', domain: 'example.com' });
check('console: a physical screen cannot take a domain or the website tag', physBad.status === 400 && physBad.json.fields?.domain && physBad.json.fields?.adapter, JSON.stringify(physBad.json));
const isite = await admin('inventory/screens', 'POST', { locationId: il.json.id, kind: 'website', name: 'Console site', domain: ' Console-Pub.EXAMPLE ' });
check('console: website created with normalised domain', isite.status === 201 && (await admin(`inventory/screens/${isite.json.id}`)).json.record.domain === 'console-pub.example', JSON.stringify(isite.json));
const itv = await admin('inventory/screens', 'POST', { locationId: il.json.id, kind: 'screen', name: 'Console TV', adapter: 'android-tv-player', width: 1920, height: 1080 });
const tvView = (await admin(`inventory/screens/${itv.json.id}`)).json;
check('console: screen view never exposes credentials', tvView.record.paired === false && !JSON.stringify(tvView).includes('deviceTokenHash'));
const wrongChannel = await admin('inventory/placements', 'POST', { screenId: isite.json.id, channelKey: 'hotel-tv', name: 'Wrong channel' });
check('console: channel must match the screen type', wrongChannel.status === 400 && wrongChannel.json.fields?.channelKey, JSON.stringify(wrongChannel.json));
const wrongMeasure = await admin('inventory/placements', 'POST', { screenId: itv.json.id, channelKey: 'hotel-tv', name: 'Wrong measure', measurement: { proofOfPlay: true, impressions: true, clicks: true } });
check('console: a screen cannot claim impressions/clicks', wrongMeasure.status === 400, JSON.stringify(wrongMeasure.json));
const ipl = await admin('inventory/placements', 'POST', { screenId: itv.json.id, channelKey: 'hotel-tv', name: 'Console ad', restrictedCategories: ['gambling'], hours: [{ start: '09:00', end: '23:00' }] });
const plView = (await admin(`inventory/placements/${ipl.json.id}`)).json;
check('console: placement view explains why it cannot go live', ipl.status === 201 && plView.blockers.length >= 3 && plView.blockers.some((b) => /permission/i.test(b)), JSON.stringify(plView.blockers));
const patch = await admin(`inventory/placements/${ipl.json.id}`, 'PATCH', { maxConcurrentCampaigns: 3, allowedCategories: ['food-drink'] });
check('console: placement edited', patch.status === 200 && (await admin(`inventory/placements/${ipl.json.id}`)).json.record.maxConcurrentCampaigns === 3);
check('console: overlapping categories rejected on edit', (await admin(`inventory/placements/${ipl.json.id}`, 'PATCH', { restrictedCategories: ['food-drink'] })).status === 400);
const loc2 = await admin(`inventory/locations/${il.json.id}`, 'PATCH', { ownerPermission: true, regulatoryPermission: 'not_required', status: 'pilot' });
await admin(`inventory/screens/${itv.json.id}`, 'PATCH', { status: 'pilot' });
await admin(`inventory/placements/${ipl.json.id}`, 'PATCH', { status: 'pilot' });
await admin('channels/hotel-tv', 'PUT', { status: 'pilot' });
const ready = (await admin(`inventory/placements/${ipl.json.id}`)).json;
check('console: after permissions + statuses are set the placement reports no blockers', loc2.status === 200 && ready.blockers.length === 0, JSON.stringify(ready.blockers));
const rc1 = await admin('rate-cards', 'POST', { placementId: ipl.json.id, model: 'weekly', currency: 'EUR', amountCents: 4200, partnerSharePct: 30 });
check('console: rate card created for the placement', rc1.status === 201, JSON.stringify(rc1.json));
check('console: rate card validated', (await admin('rate-cards', 'POST', { placementId: ipl.json.id, model: 'weekly', currency: 'euro', amountCents: 1 })).status === 400 && (await admin('rate-cards', 'POST', { placementId: 'plc_nope', model: 'weekly', currency: 'EUR', amountCents: 1 })).status === 400);
check('console: rate card edited', (await admin(`rate-cards/${rc1.json.id}`, 'PATCH', { amountCents: 5000 })).status === 200 && (await admin(`inventory/placements/${ipl.json.id}`)).json.rateCards[0].amountCents === 5000);
const delBlocked = await admin(`inventory/screens/${itv.json.id}`, 'DELETE');
check('console: cannot delete a screen that still has placements (told to retire it)', delBlocked.status === 409 && /disabled/.test(delBlocked.json.detail), JSON.stringify(delBlocked.json));
check('console: cannot delete a placement while it has a rate card', (await admin(`inventory/placements/${ipl.json.id}`, 'DELETE')).status === 409);
check('console: rate card deleted', (await admin(`rate-cards/${rc1.json.id}`, 'DELETE')).status === 200);
const order = [['placements', ipl.json.id], ['screens', itv.json.id], ['screens', isite.json.id], ['locations', il.json.id], ['partners', ip.json.id]];
let cleaned = true;
for (const [k, id] of order) cleaned = cleaned && (await admin(`inventory/${k}/${id}`, 'DELETE')).status === 200;
check('console: children-first deletion works and removes everything', cleaned && (await admin(`inventory/partners/${ip.json.id}`)).status === 404);
check('console: unknown kind is a 404', (await admin('inventory/robots', 'POST', {})).status === 404);

// ---- cleanup of public kill switch behaviour not tested here (env-based)
console.log(`\n${pass} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
