import { z } from 'zod';
import { acceptCacheReceipt, authenticatedScreen } from '@/lib/media-network/device-receipts';
import { fail, json, readJson } from '@/lib/media-network/http';
import { clientAddress, rateLimited } from '@/lib/media-network/security';
import { transaction } from '@/lib/media-network/store';

export const runtime = 'nodejs';
const id = z.string().regex(/^[\w-]{1,80}$/);
const schema = z.strictObject({receipts:z.array(z.strictObject({
  quote:id, placement:id, creative:id, digest:z.string().regex(/^[a-f0-9]{64}$/), token:z.string().max(160)
})).min(1).max(100)});

export async function POST(request:Request) {
  if (rateLimited('mn-receipt:'+clientAddress(request),240,15*60000)) return fail('rateLimit',429);
  const token=/^Bearer ([\w-]{20,100})$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return fail('unauthorized',401);
  const body=await readJson(request,schema);
  if (!body.ok) return body.response;
  return transaction(tx=>{
    const screen=authenticatedScreen(tx,token);
    if (!screen) return fail('unauthorized',401);
    const accepted=body.data.receipts.filter(receipt=>acceptCacheReceipt(tx,screen,receipt)).length;
    return json({accepted,rejected:body.data.receipts.length-accepted});
  });
}

