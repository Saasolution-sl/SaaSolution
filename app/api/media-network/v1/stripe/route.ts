import { fail, json } from '@/lib/media-network/http';
import { handleStripeEvent, stripeClient } from '@/lib/media-network/marketplace-payments';
import { marketplaceEnabled } from '@/lib/media-network/marketplace';
export const runtime='nodejs';
export async function POST(request:Request) {
  if(!marketplaceEnabled() || !process.env.MEDIA_MARKETPLACE_WEBHOOK_SECRET) return fail('disabled',503);
  const bytes=await request.arrayBuffer();
  if(bytes.byteLength>1024*1024) return fail('tooLarge',413);
  let event;
  try {
    event=stripeClient().webhooks.constructEvent(Buffer.from(bytes),request.headers.get('stripe-signature') ?? '',
      process.env.MEDIA_MARKETPLACE_WEBHOOK_SECRET,300);
  } catch { return fail('signature',400); }
  try { await handleStripeEvent(event); return json({received:true}); }
  catch { return fail('reconciliation_retry',503); }
}

