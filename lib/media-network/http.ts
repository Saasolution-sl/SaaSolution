import type { ZodType } from 'zod';
import { authenticate } from './auth.ts';
import { can, type Permission, type Principal } from './rbac.ts';
import { clientAddress, hasTrustedOrigin, rateLimited } from './security.ts';
import { networkKilled } from './inventory.ts';
import { fieldErrors } from './schemas.ts';

/** Shared plumbing for route handlers. Responses are never cached and never sniffed. */
export function json(payload: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(payload, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
}

export const fail = (error: string, status: number, extra: Record<string, unknown> = {}) => json({ error, ...extra }, status);

export type Guard = { limit: number; windowMs?: number; bucket: string; origin?: boolean };

/** Origin check (browser writes), per-IP rate limit. Returns a Response to short-circuit, or null to continue. */
export function guard(request: Request, g: Guard): Response | null {
  if (g.origin !== false && !hasTrustedOrigin(request)) return fail('origin', 403);
  if (rateLimited(`${g.bucket}:${clientAddress(request)}`, g.limit, g.windowMs ?? 15 * 60_000)) return fail('rateLimit', 429);
  return null;
}

export const killed = () => (networkKilled() ? fail('unavailable', 503) : null);

export async function readBytes(request:Request,maxBytes:number):Promise<{ok:true; bytes:Buffer}|{ok:false;response:Response}> {
  if (Number(request.headers.get('content-length')) > maxBytes) return {ok:false,response:fail('tooLarge',413)};
  const reader=request.body?.getReader();
  if (!reader) return {ok:true,bytes:Buffer.alloc(0)};
  const chunks:Uint8Array[]=[];
  let length=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if (done) return {ok:true,bytes:Buffer.concat(chunks,length)};
      length+=value.byteLength;
      if (length>maxBytes) {
        await reader.cancel();
        return {ok:false,response:fail('tooLarge',413)};
      }
      chunks.push(value);
    }
  } catch {return {ok:false,response:fail('unreadable',400)};}
  finally {reader.releaseLock();}
}

export async function readJson<T>(request: Request, schema?: ZodType<T>, maxBytes = 64 * 1024): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  const body=await readBytes(request,maxBytes);
  if (!body.ok) return body;
  let raw: unknown;
  try {
    raw=JSON.parse(body.bytes.toString('utf8'));
  } catch { return { ok: false, response: fail('unreadable', 400) }; }
  if (!schema) return { ok: true, data: raw as T };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, response: fail('validation', 400, { fields: fieldErrors(parsed.error) }) };
  return { ok: true, data: parsed.data };
}

/** Authenticates and authorises an administrative call. */
export function requirePermission(request: Request, permission: Permission): { principal: Principal } | { response: Response } {
  const auth = authenticate(request);
  if (!auth.ok) return { response: fail(auth.error, auth.status) };
  if (!can(auth.principal, permission)) return { response: fail('forbidden', 403) };
  return { principal: auth.principal };
}

export const draftTokenOf = (request: Request) => request.headers.get('x-draft-token') ?? '';
export const emailEscape = (v: string) => v.replace(/[\r\n]+/g, ' ').slice(0, 200);
