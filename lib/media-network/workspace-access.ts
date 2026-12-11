import { ONBOARDING_COOKIE, readOnboarding } from './onboarding.ts';
import { authenticate, credentials } from './auth.ts';
import { identityFor, readSession } from './portal.ts';
import { can, isValidPrincipal, staffRoles, type Principal } from './rbac.ts';
import { verifyToken, signToken, sha256 } from './security.ts';
import { read } from './store.ts';

export const PORTAL_COOKIE = 'mn_portal';
export const DRAFT_COOKIE = 'mn_resume';
export const STAFF_COOKIE = 'mn_workspace';
export const STAFF_TTL = 15 * 60;
export type WorkspaceScope = 'admin' | 'portal' | 'advertise' | 'partners' | 'directory';

export function cookieValue(headers: Headers, name: string) {
  const part = headers.get('cookie')?.split(/;\s*/).find(value => value.startsWith(name + '='));
  return part?.slice(name.length + 1);
}

export const scopedCookie = (name: string, value: string, age: number, path = '/') =>
  `${name}=${value}; Path=${path}; Max-Age=${age}; HttpOnly; SameSite=Strict${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;

export function signWorkspace(id: string) {
  const credential = credentials().find(c => c.id === id && !c.disabled);
  if (!credential) throw new Error('Credential unavailable');
  return id + '.' + signToken('workspace', sha256(JSON.stringify(credential)), Date.now() + STAFF_TTL * 1000);
}

function workspacePrincipal(headers: Headers): Principal | undefined {
  const token = cookieValue(headers, STAFF_COOKIE);
  if (!token) return;
  const [id, ...signature] = token.split('.');
  const credential = credentials().find(c => c.id === id && !c.disabled);
  if (credential && isValidPrincipal(credential) &&
    verifyToken('workspace', sha256(JSON.stringify(credential)), signature.join('.'))) return credential;
}

function allowed(p: Principal, scope: WorkspaceScope) {
  const staff = staffRoles.includes(p.role);
  switch (scope) {
    // All scoped API users may use the existing console. Its APIs independently authorise each operation.
    case 'admin': return can(p, 'reports:read') || can(p, 'campaigns:read');
    case 'advertise': return staff ? can(p, 'campaigns:manage') || can(p, 'leads:write') : ['advertiser', 'agency'].includes(p.role);
    case 'partners': return staff ? can(p, 'partners:review') || can(p, 'leads:write') : p.role === 'media_partner';
    case 'directory': return can(p, 'inventory:read') || can(p, 'campaigns:read');
    case 'portal': return false;
  }
}

// Re-read current role/ownership on every page, asset and protected API request.
// A console cookie grants UI and onboarding access only. Admin API calls still require their original key/MFA.
export async function workspaceAccess(headers: Headers, scope: WorkspaceScope): Promise<{ok: true; email?: string; resumedDraft?: boolean} | {ok: false; status: number}> {
  if (headers.has('authorization')) {
    const auth = authenticate(new Request('https://localhost/', { headers }));
    if (!auth.ok) return {ok:false, status:auth.status};
    return allowed(auth.principal, scope) ? {ok:true} : {ok:false, status:403};
  }
  const principal = workspacePrincipal(headers);
  if (principal && scope !== 'portal' && allowed(principal, scope)) return {ok:true};
  const email = readSession(cookieValue(headers, PORTAL_COOKIE));
  if (!email && scope === 'advertise') {
    const grant = cookieValue(headers, DRAFT_COOKIE);
    if (grant) {
      const [id, ...signature] = grant.split('.');
      const valid = await read(tx => {
        const c = tx.get('campaigns',id);
        return c?.status === 'draft' && verifyToken('resume-workspace',c.draftTokenHash,signature.join('.'));
      });
      if (valid) return {ok:true, resumedDraft:true};
    }
  }
  const onboardingEmail = readOnboarding(cookieValue(headers, ONBOARDING_COOKIE), scope);
  if (onboardingEmail) return {ok:true, email:onboardingEmail};
  if (!email) return {ok:false, status:principal ? 403 : 401};
  const identity = await read(tx => identityFor(tx, email));
  const partner = identity.partnerIds.length > 0;
  const ok = scope === 'advertise' ? identity.advertiser : scope === 'partners' ? partner :
    (scope === 'portal' || scope === 'directory') && (identity.advertiser || partner);
  return ok ? {ok:true, email} : {ok:false, status:403};
}

