import { fail, json, readBytes } from '@/lib/media-network/http';
import { handleStripeEvent, stripeClient } from '@/lib/media-network/marketplace-payments';
import { marketplaceEnabled } from '@/lib/media-network/marketplace';
export const runtime='nodejs';
export async function POST(request:Request) {
  if(!marketplaceEnabled() || !process.env.MEDIA_MARKETPLACE_WEBHOOK_SECRET) return fail('disabled',503);
  const body=await readBytes(request,1024*1024);
  if(!body.ok) return body.response;
  let event;
  try {
    event=stripeClient().webhooks.constructEvent(body.bytes,request.headers.get('stripe-signature') ?? '',
      process.env.MEDIA_MARKETPLACE_WEBHOOK_SECRET,300);
  } catch { return fail('signature',400); }
  try { await handleStripeEvent(event); return json({received:true}); }
  catch { return fail('reconciliation_retry',503); }
}

