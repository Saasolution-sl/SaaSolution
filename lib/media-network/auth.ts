import { z } from 'zod';
import { mfaRoles, isValidPrincipal, type Principal } from './rbac.ts';
import { clientAddress, rateLimited, recordFailure, safeEqual, sha256, tooManyFailures, verifyApiKey, verifyTotp } from './security.ts';
import { roles, type Role } from './types.ts';

/**
 * Scoped API credentials. Configured out-of-band in MEDIA_NETWORK_CREDENTIALS (JSON array) so no credential store or
 * duplicate login system is introduced; generate entries with `node scripts/media-network-credential.mjs`.
 * Each entry: { id, name, role, tenantId, orgId?, keyHash (scrypt), totpSecret? }.
 * Administrative roles must also present a valid TOTP code (X-MFA-Code) in production.
 */
const credentialSchema = z.array(z.object({
  id: z.string().min(3), name: z.string(), role: z.enum(roles), tenantId: z.string(), orgId: z.string().optional(),
  keyHash: z.string(), totpSecret: z.string().optional(), disabled: z.boolean().optional(),
}));
export type Credential = z.infer<typeof credentialSchema>[number];

let cached: { raw: string; creds: Credential[] } | undefined;
export function credentials(): Credential[] {
  const raw = process.env.MEDIA_NETWORK_CREDENTIALS ?? '[]';
  if (cached?.raw === raw) return cached.creds;
  const parsed = credentialSchema.safeParse((() => { try { return JSON.parse(raw); } catch { return null; } })());
  cached = { raw, creds: parsed.success ? parsed.data : [] };
  return cached.creds;
}

export type AuthResult = { ok: true; principal: Principal } | { ok: false; status: 401 | 403 | 429; error: string };

/** Authenticates `Authorization: Bearer <id>.<secret>` (+ `X-MFA-Code` for administrative roles). Failures never say which part was wrong. */
export function authenticate(request: Request, now = Date.now()): AuthResult {
  const ip = clientAddress(request);
  const WINDOW = 15 * 60_000;
  // Generous overall cap; strict cap on FAILED attempts (credential guessing). Successful calls never consume the strict one.
  if (rateLimited(`auth:${ip}`, 3000, WINDOW, now) || tooManyFailures(`authfail:${ip}`, 20, WINDOW, now)) return { ok: false, status: 429, error: 'rateLimit' };
  const result = check(request, now);
  if (!result.ok) recordFailure(`authfail:${ip}`, WINDOW, now);
  return result;
}

function check(request: Request, now: number): AuthResult {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer ([\w-]{3,64})\.([\w-]{20,200})$/.exec(header);
  const deny = { ok: false, status: 401, error: 'unauthorized' } as const;
  if (!match) return deny;
  const cred = credentials().find((c) => safeEqual(c.id, match[1]) && !c.disabled);
  // Burn comparable time for unknown ids to blunt user enumeration.
  if (!cred) { verifyApiKey(match[2], 'scrypt:00:00'); return deny; }
  if (!verifyApiKey(match[2], cred.keyHash)) return deny;
  const principal: Principal = { id: cred.id, name: cred.name, role: cred.role as Role, tenantId: cred.tenantId, orgId: cred.orgId };
  if (!isValidPrincipal(principal)) return { ok: false, status: 403, error: 'forbidden' };
  if (mfaRoles.includes(principal.role)) {
    const mfaRequired = process.env.NODE_ENV === 'production' || Boolean(cred.totpSecret);
    if (mfaRequired) {
      const code = request.headers.get('x-mfa-code') ?? '';
      if (!cred.totpSecret || !verifyTotp(cred.totpSecret, code, now)) return { ok: false, status: 401, error: 'mfa' };
    }
  }
  return { ok: true, principal };
}

/** Cron/scheduler secret for /jobs/*; compared in constant time. */
export function authenticateJob(request: Request): boolean {
  const secret = process.env.MEDIA_NETWORK_JOB_SECRET;
  if (!secret || secret.length < 24) return false;
  const given = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
  return safeEqual(sha256(given), sha256(secret));
}
