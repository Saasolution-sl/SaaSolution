import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { authenticatedScreen } from '@/lib/media-network/device-receipts';
import { fail, guard } from '@/lib/media-network/http';
import { signToken, verifyToken } from '@/lib/media-network/security';
import { read } from '@/lib/media-network/store';
import { cookieValue, scopedCookie } from '@/lib/media-network/workspace-access';

const cookie = 'mn_runtime';
const ttl = 120;
const responseHeaders = {'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff', 'Cross-Origin-Resource-Policy':'same-origin'};

// Pairing URLs keep credentials in their fragment. Exchange the device bearer for a short-lived,
// path-scoped module grant without ever placing either the device token or manifest key in a URL.
export async function POST(request:Request) {
  const block = guard(request,{bucket:'device-runtime',limit:240, origin:false});
  if (block) return block;
  const bearer = /^Bearer ([\w-]{20,100})$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!bearer) return fail('unauthorized',401);
  const grant = await read(tx => {
    const screen = authenticatedScreen(tx,bearer);
    return screen && screen.id + '.' + signToken('runtime', screen.deviceTokenHash!, Date.now() + ttl * 1000);
  });
  if (!grant) return fail('unauthorized',401);
  return new Response(null,{status:204,headers:{...responseHeaders,'Set-Cookie':scopedCookie(cookie,grant,ttl,'/media-network-player/runtime')}});
}

export async function GET(request:Request) {
  const grant = cookieValue(request.headers,cookie);
  if (!grant) return fail('unauthorized',401);
  const [id, ...signature] = grant.split('.');
  const allowed = await read(tx => {
    const hash = tx.get('screens', id)?.deviceTokenHash;
    return !!hash && verifyToken('runtime', hash, signature.join('.'));
  });
  if (!allowed) return fail('unauthorized',401);
  const body = await readFile(join(process.cwd(),'.media-workspace','runtime.js'));
  return new Response(body,{headers:{...responseHeaders,'Content-Type':'text/javascript; charset=utf-8',Vary:'Cookie'}});
}

