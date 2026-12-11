import { onboardingSubject, onboardingToken, ONBOARDING_COOKIE, ONBOARDING_TTL } from '@/lib/media-network/onboarding';
import { cookieValue, PORTAL_COOKIE, scopedCookie } from '@/lib/media-network/workspace-access';
import { verificationMail } from '@/lib/media-network/verification-mail';
import { mnLangs } from '@/lib/media-network/routes';
import { z } from 'zod';
import { approve, BookingError, marketplaceEnabled, ownedCampaign, recommend, recommendationInput, reserve, selection } from '@/lib/media-network/marketplace';
import { beginCheckout } from '@/lib/media-network/marketplace-payments';
import { campaignDocument, type DocumentKind } from '@/lib/media-network/marketplace-report';
import { MAX_FILES_PER_CAMPAIGN, MAX_UPLOAD_BYTES } from '@/lib/media-network/creatives';
import { mailerReady, sendMail, usingDevOutbox } from '@/lib/media-network/mailer';
import * as portal from '@/lib/media-network/portal';
import { clientAddress, hasTrustedOrigin, rateLimited } from '@/lib/media-network/security';
import { confirmVerification, issueVerification } from '@/lib/media-network/service';
import { read, transaction } from '@/lib/media-network/store';
import { acceptUpload, creativeMimes } from '@/lib/media-network/uploads';
import { fail, json, readJson } from '@/lib/media-network/http';

export const runtime = 'nodejs';

/**
 * Self-service portal API for advertisers and media partners.
 * Sign-in = a one-time code e-mailed to an address that already verified a campaign or an approved partner application.
 * The session is a signed, 8-hour, HttpOnly, SameSite=Strict cookie; every call re-derives what that e-mail may see.
 * Sign-in never reveals whether an address has an account.
 */
const cookiePath = '/api/media-network/portal';
const setCookie = (value: string, age: number) => scopedCookie(PORTAL_COOKIE, value, age);
const clearLegacy = () => scopedCookie(PORTAL_COOKIE, '', 0, cookiePath);

function sessionEmail(request: Request): string | null {
  return portal.readSession(cookieValue(request.headers, PORTAL_COOKIE));
}

const resultToResponse = (r: portal.PortalResult | { ok: false; error: 'invalid' }) =>
  r.ok ? json({ ok: true }) : fail(r.error, r.error === 'notFound' ? 404 : r.error === 'invalid' ? 400 : 409);

async function login(request: Request) {
  const body = await readJson(request, z.object({ email: z.email().max(254), locale: z.enum(mnLangs).default('en') }));
  if (!body.ok) return body.response;
  const email = body.data.email.toLowerCase();
  const subject = portal.portalSubject(email);
  const outcome = await transaction((tx) => {
    if (!portal.identityFor(tx, email).advertiser && portal.identityFor(tx, email).partnerIds.length === 0) return null; // unknown address: do nothing, say nothing
    return issueVerification(tx, 'portal', subject, email);
  });
  let devCode: string | undefined;
  if (outcome && 'code' in outcome) {

    try {
      if (mailerReady()) {
        await sendMail({
          to: email,
          ...verificationMail(body.data.locale, outcome.code, 'sign-in'),
        });
      }
    } catch { /* identical response either way */ }
    if (usingDevOutbox()) devCode = outcome.code; // development without SMTP only
  }
  return json({ sent: true, ...(devCode ? { devCode } : {}) });
}

async function verify(request: Request) {
  const body = await readJson(request, z.object({ email: z.email().max(254), code: z.string().regex(/^\d{6}$/) }));
  if (!body.ok) return body.response;
  const email = body.data.email.toLowerCase();
  const result = await transaction((tx) => confirmVerification(tx, portal.portalSubject(email), body.data.code));
  if (result !== 'ok') return fail(result === 'locked' ? 'locked' : result, result === 'locked' ? 429 : 400);
  const res = json({ signedIn: true });
  res.headers.append('Set-Cookie', clearLegacy());
  res.headers.append('Set-Cookie', setCookie(portal.createSession(email), Math.floor(portal.SESSION_TTL_MS / 1000)));
  return res;
}

async function signup(request: Request) {
  const body = await readJson(request, z.object({
    email: z.email().max(254), locale: z.enum(mnLangs).default('en'),
    intent: z.enum(['advertise', 'partners']), code: z.string().regex(/^\d{6}$/).optional(),
  }));
  if (!body.ok) return body.response;
  const { intent, locale, code } = body.data;
  const email = body.data.email.toLowerCase();
  const subject = onboardingSubject(email, intent);
  if (code) {
    const result = await transaction(tx => confirmVerification(tx, subject, code));
    if (result !== 'ok') return fail(result, result === 'locked' ? 429 : 400);
    return json({verified:true}, 200, {
      'Set-Cookie': scopedCookie(ONBOARDING_COOKIE, onboardingToken(email, intent), ONBOARDING_TTL),
    });
  }
  if (!mailerReady()) return fail('mailNotConfigured', 503);
  const issued = await transaction(tx => issueVerification(tx, 'portal', subject, email));
  if ('error' in issued) return fail('tooManyCodes', 429);
  try { await sendMail({to:email, ...verificationMail(locale, issued.code, 'verification')}); }
  catch { return fail('delivery', 503); }
  return json({sent:true, ...(usingDevOutbox() ? {devCode:issued.code} : {})});
}

async function dispatch(request: Request, segments: string[]) {
  const method = request.method;
  if (rateLimited(`mn-portal:${clientAddress(request)}`, 900, 15 * 60_000)) return fail('rateLimit', 429);
  // Every state-changing call must come from our own origin (the cookie is also SameSite=Strict).
  if (method !== 'GET' && !hasTrustedOrigin(request)) return fail('origin', 403);
  const path = segments.join('/');

  if (method === 'POST' && path === 'signup') return rateLimited('mn-signup:' + clientAddress(request), 20, 15 * 60_000) ? fail('rateLimit', 429) : signup(request);
  if (method === 'POST' && path === 'login') return rateLimited(`mn-portal-login:${clientAddress(request)}`, 8, 15 * 60_000) ? fail('rateLimit', 429) : login(request);
  if (method === 'POST' && path === 'verify') return rateLimited(`mn-portal-verify:${clientAddress(request)}`, 15, 15 * 60_000) ? fail('rateLimit', 429) : verify(request);
  if (method === 'POST' && path === 'logout') { const res = json({ signedOut: true }); res.headers.append('Set-Cookie', scopedCookie(ONBOARDING_COOKIE, '', 0)); res.headers.append('Set-Cookie', clearLegacy()); res.headers.append('Set-Cookie', setCookie('', 0)); return res; }

  const email = sessionEmail(request);
  if (!email) return fail('unauthorized', 401);

  try {
    if (method === 'GET' && path === 'me') {
      const res = json(await read((tx) => {
        const id = portal.identityFor(tx, email);
        return { email, advertiser: id.advertiser, partners: id.partnerIds.map((pid) => ({ id: pid, name: tx.get('partners', pid)?.name ?? pid })) };
      }));
      // Move previously API-scoped sessions to the page scope, preserving their original expiry.
      const current = cookieValue(request.headers, PORTAL_COOKIE)!;
      const secondsLeft = Math.max(0, Math.floor((Number(current.split('.')[1]) - Date.now()) / 1000));
      res.headers.append('Set-Cookie', clearLegacy());
      res.headers.append('Set-Cookie', setCookie(current, secondsLeft));
      return res;
    }
    if (method === 'GET' && path === 'campaigns') return json({ campaigns: await read((tx) => portal.advertiserCampaigns(tx, email)) });

    const camp = /^campaigns\/([\w-]+)(?:\/(.+))?$/.exec(path);
    if (camp) {
      const [, id, rest] = camp;
      if(rest?.startsWith('v1/') && marketplaceEnabled()) {
        if (method === 'POST' && rest === 'v1/recommendations') {
          const body = await readJson(request,recommendationInput);
          if (!body.ok) return body.response;
          return json(await read(tx=>recommend(tx,email,id,body.data)));
        }
        if(method==='POST' && rest==='v1/estimate') {
          const body=await readJson(request,selection);
          if(!body.ok) return body.response;
          const result=await read(tx=>reserve(tx,email,id,body.data,Date.now(),true));
          return json({currency:result.quote.currency,total:result.quote.totalCents,lines:result.quote.lines});
        }
        if(method==='POST' && rest==='v1/quote') {
          const body=await readJson(request,selection);
          if(!body.ok) return body.response;
          const result=await transaction(tx=>reserve(tx,email,id,body.data));
          return json({quoteId:result.quote.id},201);
        }
        if(method==='POST' && rest==='v1/checkout') {
          const body=await readJson(request,z.strictObject({locale:z.enum(mnLangs).default('en'),quoteId:z.string().max(80),confirmations:z.array(z.string().max(30)).length(9)}));
          if(!body.ok) return body.response;
          const b=await transaction(tx=>approve(tx,email,id,body.data.quoteId,body.data.confirmations,Date.now(),body.data.locale));
          return json(await beginCheckout(b.id,email));
        }
        if(method==='GET' && ['v1/report','v1/confirmation','v1/invoice'].includes(rest)) {
          const report=await read(tx=>campaignDocument(tx,ownedCampaign(tx,email,id),rest.slice(3) as DocumentKind));
          if(!report) return fail('notFound',404);
          return json(report,200,
            {'Content-Disposition':'attachment; filename="'+rest.slice(3)+'-'+id+'.json"'});
        }
      }
      if (method === 'GET' && !rest) {
        const v = await read((tx) => portal.advertiserCampaign(tx, email, id));
        return v ? json(v) : fail('notFound', 404);
      }
      const actions: Record<string, (tx: Parameters<Parameters<typeof transaction>[0]>[0]) => portal.PortalResult> = {
        'quote/accept': (tx) => portal.acceptQuote(tx, email, id), 'quote/decline': (tx) => portal.declineQuote(tx, email, id),
        pause: (tx) => portal.pauseCampaign(tx, email, id), resume: (tx) => portal.resumeCampaign(tx, email, id), resubmit: (tx) => portal.resubmitCampaign(tx, email, id),
      };
      if (method === 'POST' && rest && actions[rest]) return resultToResponse(await transaction((tx) => actions[rest](tx)));

      if (method === 'POST' && rest === 'uploads') {
        if (Number(request.headers.get('content-length') || '0') > MAX_UPLOAD_BYTES + 64 * 1024) return fail('tooLarge', 413);
        const count = await read((tx) => portal.canUpload(tx, email, id)?.creativeIds.length ?? null);
        if (count === null) return fail('notFound', 404);
        if (count >= MAX_FILES_PER_CAMPAIGN) return fail('tooManyFiles', 409);
        let file: File | null = null;
        try { const f = (await request.formData()).get('file'); file = f instanceof File ? f : null; } catch { return fail('unreadable', 400); }
        if (!file) return fail('unreadable', 400);
        const accepted = await acceptUpload(file, creativeMimes);
        if (!accepted.ok) return fail(accepted.error, accepted.error === 'tooLarge' ? 413 : 400);
        if (accepted.scan === 'infected') return fail('infected', 422);
        const creative = await transaction((tx) => {
          const c = portal.canUpload(tx, email, id);
          return c ? portal.addPortalCreative(tx, c, { filename: file!.name, storageKey: accepted.storageKey, sha256: accepted.sha256, meta: { ...accepted.sniffed, bytes: accepted.buffer.length }, scan: accepted.scan }) : null;
        });
        return creative ? json({ id: creative.id, filename: creative.filename, issues: creative.issues, scan: creative.scan }, 201) : fail('notFound', 404);
      }
      if (method === 'DELETE' && rest === 'uploads') {
        const creativeId = new URL(request.url).searchParams.get('creativeId') ?? '';
        return resultToResponse(await transaction((tx) => portal.removePortalCreative(tx, email, id, creativeId)));
      }
    }

    const part = /^partner\/([\w-]+)(?:\/placements\/([\w-]+))?$/.exec(path);
    const insights=/^partner\/([\w-]+)\/placements\/([\w-]+)\/v1\/observations$/.exec(path);
    if(insights && marketplaceEnabled()) {
      const [,partnerId,placementId]=insights;
      const allowed=(tx:Parameters<typeof portal.identityFor>[0])=>{
        const p=tx.get('placements',placementId);
        return p && tx.get('locations',p.locationId)?.partnerId===partnerId && portal.identityFor(tx,email).partnerIds.includes(partnerId);
      };
      if(method==='GET') return await read(tx=>allowed(tx)?json({observations:tx.list('observations',o=>o.placementId===placementId)}):fail('notFound',404));
      if(method==='POST') {
        const {observationSchema,observe}=await import('@/lib/media-network/marketplace-admin');
        const body=await readJson(request,observationSchema);
        if(!body.ok) return body.response;
        return await transaction(tx=>allowed(tx)?json(observe(tx,{id:portal.portalSubject(email),role:'media_partner'},placementId,body.data),201):fail('notFound',404));
      }
    }
    const statement = /^partner\/([\w-]+)\/v1\/statements\/(\d{4}-(?:0[1-9]|1[0-2]))$/.exec(path);
    if (method === 'GET' && statement) {
      const result = await read(tx=>portal.partnerMonthlyStatement(tx,email,statement[1],statement[2]));
      return result ? json(result,200,{'Content-Disposition':'attachment; filename="statement-'+statement[2]+'.json"'}) : fail('notFound',404);
    }
    if (part) {
      const [, pid, plc] = part;
      if (method === 'GET' && !plc) {
        const v = await read((tx) => portal.partnerOverview(tx, email, pid));
        return v ? json(v) : fail('notFound', 404);
      }
      if (method === 'PATCH' && plc) {
        const b = await readJson(request, z.object({ allowedCategories: z.array(z.string().max(40)).max(30).optional(), restrictedCategories: z.array(z.string().max(40)).max(30).optional(), hold: z.boolean().optional() }));
        if (!b.ok) return b.response;
        return resultToResponse(await transaction((tx) => portal.partnerUpdatePlacement(tx, email, pid, plc, b.data)));
      }
    }
    return fail('notFound', 404);
  } catch (e) {
    if(e instanceof BookingError) return fail(e.message,e.message==='campaign_not_found'?404:409);
    return fail('server', 500);
  }
}

type Ctx = { params: Promise<{ path: string[] }> };
export const GET = async (r: Request, { params }: Ctx) => dispatch(r, (await params).path);
export const POST = async (r: Request, { params }: Ctx) => dispatch(r, (await params).path);
export const PATCH = async (r: Request, { params }: Ctx) => dispatch(r, (await params).path);
export const DELETE = async (r: Request, { params }: Ctx) => dispatch(r, (await params).path);
