import { createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';

/* ---------- constant-time helpers ---------- */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');
export const randomCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
export const newId = (prefix: string) => `${prefix}_${randomBytes(9).toString('base64url')}`;

/* ---------- signing secret ---------- */
let devSecret: string | undefined;
export function signingSecret(): string {
  const configured = process.env.MEDIA_NETWORK_SIGNING_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV === 'production') throw new Error('MEDIA_NETWORK_SIGNING_SECRET (>= 32 chars) is required in production.');
  // Development only: an ephemeral secret, so signed URLs do not survive a restart.
  devSecret ??= randomToken(32);
  return devSecret;
}

export const hmac = (data: string, secret = signingSecret()) => createHmac('sha256', secret).update(data).digest('base64url');

/** Sign `purpose|subject|exp` — used for media URLs, unsubscribe links and device manifests. */
export function signToken(purpose: string, subject: string, expiresAt: number, secret?: string): string {
  return `${expiresAt}.${hmac(`${purpose}|${subject}|${expiresAt}`, secret)}`;
}
export function verifyToken(purpose: string, subject: string, token: string, now = Date.now(), secret?: string): boolean {
  const [exp, sig] = token.split('.');
  const expiresAt = Number(exp);
  if (!sig || !Number.isFinite(expiresAt) || expiresAt < now) return false;
  return safeEqual(sig, hmac(`${purpose}|${subject}|${expiresAt}`, secret));
}

/* ---------- API credentials (scrypt-hashed) ---------- */
export function hashApiKey(key: string, salt = randomBytes(16).toString('hex')): string {
  return `scrypt:${salt}:${scryptSync(key, salt, 32).toString('hex')}`;
}
export function verifyApiKey(key: string, stored: string): boolean {
  const [scheme, salt, digest] = stored.split(':'); // ':' (not '$') so the value survives .env variable expansion
  if (scheme !== 'scrypt' || !salt || !digest) return false;
  return safeEqual(scryptSync(key, salt, 32).toString('hex'), digest);
}

/* ---------- TOTP (RFC 6238, SHA-1, 6 digits, 30 s) for administrator MFA ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Decode(input: string): Buffer {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const c of input.replace(/=+$/, '').toUpperCase()) {
    const idx = B32.indexOf(c);
    if (idx < 0) throw new Error('Invalid base32');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const b of buf) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
export const newTotpSecret = () => base32Encode(randomBytes(20));

export function totp(secret: string, atMs = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(atMs / 30_000)));
  const h = createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const o = h[h.length - 1] & 15;
  const code = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(code % 1_000_000).padStart(6, '0');
}
/** Accepts the current and adjacent 30 s window to tolerate clock skew. */
export function verifyTotp(secret: string, code: string, atMs = Date.now()): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  return [-1, 0, 1].some((w) => safeEqual(totp(secret, atMs + w * 30_000), code));
}

/* ---------- rate limiting (in-memory; add an edge/WAF limit on multi-instance hosting) ---------- */
const buckets = new Map<string, number[]>();
export function rateLimited(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) { buckets.set(key, recent); return true; }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 5_000) for (const [k, v] of buckets) if (v.every((t) => now - t >= windowMs)) buckets.delete(k);
  return false;
}
/** Failure-only limiter for credential guessing: `tooManyFailures` peeks, `recordFailure` counts. Successful requests never consume it. */
const failures = new Map<string, number[]>();
export function tooManyFailures(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  return (failures.get(key) ?? []).filter((t) => now - t < windowMs).length >= limit;
}
export function recordFailure(key: string, windowMs: number, now = Date.now()) {
  const recent = (failures.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  failures.set(key, recent);
  if (failures.size > 5_000) for (const [k, v] of failures) if (v.every((t) => now - t >= windowMs)) failures.delete(k);
}
export function clientAddress(request: Request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}

/** Same-origin check for browser-initiated writes (CSRF defence in depth). */
export function hasTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const url = new URL(origin);
    const host = request.headers.get('host');
    return (url.protocol === 'https:' && ['saasolution.es', 'www.saasolution.es'].includes(url.hostname))
      || (process.env.NODE_ENV !== 'production' && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
      || Boolean(host && url.host === host && url.protocol === 'https:');
  } catch { return false; }
}
