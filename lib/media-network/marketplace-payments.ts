import { mnPath, type Lang } from './routes.ts';
import Stripe from 'stripe';
import { audit } from './audit.ts';
import { bookingsOpen, expireHolds, marketplaceEnabled, notify, requireBooking, roundRatio, validEvidence } from './marketplace.ts';
import type { Booking } from './marketplace-types.ts';
import type { Quote } from './records.ts';
import { base, read, transaction, type Tx } from './store.ts';
import { sha256 } from './security.ts';
import { sweep, suspendCampaign } from './scheduling.ts';

export function stripeClient() {
  const key=process.env.MEDIA_MARKETPLACE_STRIPE_KEY ?? '';
  requireBooking(marketplaceEnabled() && /^(?:sk|rk|rkcs)_test_/.test(key),'stripe_sandbox_unconfigured');
  return new Stripe(key,{maxNetworkRetries:2,timeout:10000});
}
function portalUrl(lang: Lang = 'en') {
  const url = new URL(process.env.MEDIA_MARKETPLACE_ORIGIN ?? 'http://127.0.0.1:3000');
  requireBooking(url.protocol==='https:' || (url.protocol==='http:' && ['localhost','127.0.0.1'].includes(url.hostname)),'checkout_origin');
  return url.origin + mnPath(lang, 'portal');
}
function approvedAmountMatches(b:Booking,q:Quote) {
  const snapshot = b.approval?.snapshot;
  return q.totalCents === b.lines.reduce((sum,line)=>sum+line.subtotal+line.tax,0)
    && (!snapshot || (snapshot.quote===q.id && snapshot.currency===q.currency && snapshot.totalMinor===q.totalCents));
}
export async function beginCheckout(id: string,email: string) {
  requireBooking(bookingsOpen(),'marketplace_disabled');
  const {b,q,c}=await read(tx=>{
    const b=tx.get('bookings',id),q=tx.get('quotes',id),c=b && tx.get('campaigns',b.campaignId);
    requireBooking(b && q && c?.emailVerified && c.resumeEmail===email && c.quoteId===id && c.status==='quoted' &&
      b.status==='pending' && b.approval && approvedAmountMatches(b,q) && validEvidence(tx,c,b) && Date.parse(b.expiresAt)>Date.now(),'quote_expired_or_changed');
    return {b,q,c};
  });
  const stripe=stripeClient();
  const session=b.sessionId ? await stripe.checkout.sessions.retrieve(b.sessionId) :
    await stripe.checkout.sessions.create({
      mode:'payment',customer_email:c.resumeEmail,client_reference_id:c.id,
      integration_identifier:'saasolution_media_staging_bkqtnrsw', customer_creation:'always',
      metadata:{quote:id,campaign:c.id,owner:c.ownerOrgId,fingerprint:b.fingerprint},
      payment_intent_data:{metadata:{quote:id,campaign:c.id}},
      line_items:[{quantity:1,price_data:{currency:q.currency.toLowerCase(),unit_amount:q.totalCents,
        product_data:{name:'[DEMO] SaaSolution Media campaign'}}}],
      ...(b.approval?.locale && {locale: b.approval.locale === 'ar' ? 'auto' : b.approval.locale}),
      success_url:portalUrl(b.approval?.locale),cancel_url:portalUrl(b.approval?.locale),
      expires_at:b.sessionCreatedAt!+3600
    },{idempotencyKey:'sm-checkout-'+id});
  requireBooking(!session.livemode && session.id.startsWith('cs_test_') && session.status==='open' && session.url,'session_unavailable');
  await transaction(tx=>{
    const latest=tx.get('bookings',id);
    requireBooking(latest?.status==='pending' && Date.parse(latest.expiresAt)>Date.now() &&
      (!latest.sessionId || latest.sessionId===session.id),'quote_expired_or_changed');
    tx.put('bookings',{...latest,sessionId:session.id});
  });
  return {url:session.url};
}
const system={id:'stripe-sandbox',role:'system'} as const;
export function recordRefund(tx: Tx,b: Booking,refunded: number,currency: string) {
  requireBooking(Number.isSafeInteger(refunded) && refunded>=0 && refunded<=b.paidMinor!,'invalid_refund');
  const previous=b.refundedMinor ?? 0;
  if(refunded<=previous) return;
  for(const line of b.lines) {
    const initial=tx.get('ledger',b.id+'_'+line.placementId);
    if(!initial) continue;
    const earned=tx.get('ledger',initial.id+'_earned');
    const prorate=(n:number)=>roundRatio(BigInt(earned?.amount ?? initial.amount)*BigInt(n),BigInt(b.paidMinor!));
    tx.put('ledger',{...base(b.tenantId,initial.id+'_refund_'+refunded),partnerId:line.partnerId,quoteId:b.id,
      placementId:line.placementId,currency,amount:prorate(previous)-prorate(refunded),kind:earned?'adjustment':'pending'});
  }
  tx.put('bookings',{...b,refundedMinor:refunded,status:refunded===b.paidMinor?'refunded':b.status});
  notify(tx,b.tenantId,'payment.refund_recorded',b.id,b.id+'_'+refunded);
  if(refunded===b.paidMinor) {
    const c=tx.get('campaigns',b.campaignId);
    if(c?.quoteId===b.id) suspendCampaign(tx,system,c.id,'Sandbox payment refunded');
    const inv=tx.get('invoices','inv_'+b.id);
    if(inv) tx.put('invoices',{...inv,status:'void'});
  }
}
export type PaymentSnapshot=Pick<Stripe.Checkout.Session,'id'|'livemode'|'mode'|'metadata'|'client_reference_id'|'customer_email'|'customer'|'currency'|'amount_total'|'payment_intent'|'payment_status'|'status'>;
export function reconcilePayment(tx: Tx,s: PaymentSnapshot,now=Date.now(),failed=false) {
  if(s.livemode || !s.metadata?.quote || !s.id.startsWith('cs_test_')) return;
  const b=tx.get('bookings',s.metadata.quote);
  if(!b) return;
  const c=tx.get('campaigns',b.campaignId),q=tx.get('quotes',b.id);
  requireBooking(c && q && s.mode==='payment' && s.client_reference_id===c.id && s.metadata.owner===c.ownerOrgId &&
    s.metadata.campaign===c.id && s.metadata.fingerprint===b.fingerprint && s.customer_email===c.resumeEmail &&
    s.amount_total===q.totalCents && s.currency===q.currency.toLowerCase() && b.approval && approvedAmountMatches(b,q) &&
    (!b.sessionId || s.id===b.sessionId),'payment_mismatch');
  if(b.paidMinor!==undefined) return;
  if(s.payment_status!=='paid') {
    if((s.status==='expired' || failed) && ['held','pending'].includes(b.status)) {
      tx.put('bookings',{...b,sessionId:s.id,status:failed?'failed':'expired'});
      tx.put('quotes',{...q,status:'expired'});
      notify(tx,b.tenantId,'payment.failed',b.id);
    }
    return;
  }
  requireBooking(typeof s.payment_intent==='string' && typeof s.customer==='string','payment_identity_missing');
  const safe=c.quoteId===b.id && c.status==='quoted' && b.status==='pending' && Date.parse(b.expiresAt)>now && validEvidence(tx,c,b,now);
  tx.put('bookings',{...b,status:safe?'confirmed':'exception',paymentIntent:s.payment_intent,sessionId:s.id,paidMinor:q.totalCents});
  if(!safe) {
    notify(tx,b.tenantId,'payment.recovery_required',b.id);
    audit(tx,system,'payment.recovery_required',b.id,{session:s.id}); return;
  }
  tx.put('invoices',{...base(c.tenantId,'inv_'+b.id),ownerOrgId:c.ownerOrgId,quoteId:q.id,campaignId:c.id,
    status:'paid',currency:q.currency,totalCents:q.totalCents,reference:s.payment_intent,
    paymentVerifiedAt:new Date(now).toISOString(),paymentVerifiedBy:system.id});
  for(const l of b.lines) tx.put('ledger',{...base(b.tenantId,b.id+'_'+l.placementId),partnerId:l.partnerId,
    quoteId:b.id,placementId:l.placementId,currency:q.currency,amount:roundRatio(BigInt(l.subtotal)*BigInt(l.partnerBps),10000n),kind:'pending'});
  tx.put('campaigns',{...c,status:'approved',quoteAccepted:true,paymentVerified:true});
  notify(tx,b.tenantId,'campaign.paid',c.id,b.id);
  audit(tx,system,'payment.sandbox_confirmed',b.id,{total:q.totalCents});
  sweep(tx,new Date(now));
}
export async function handleStripeEvent(event: Stripe.Event) {
  if(event.livemode) return;
  const stripe=stripeClient();
  if(['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired'].includes(event.type)) {
    const ref=event.data.object as Stripe.Checkout.Session;
    if(!ref.metadata?.quote) return;
    const session=await stripe.checkout.sessions.retrieve(ref.id);
    await transaction(tx=>reconcilePayment(tx,session,Date.now(),event.type==='checkout.session.async_payment_failed'));
  } else if(event.type==='charge.refunded' || event.type==='charge.dispute.created') {
    const charge=event.type==='charge.refunded' ? event.data.object : await stripe.charges.retrieve(String(event.data.object.charge));
    if(charge.livemode || typeof charge.payment_intent!=='string') return;
    await transaction(tx=>{
      const b=tx.list('bookings',x=>x.paymentIntent===charge.payment_intent)[0];
      if(!b) {
        if(charge.metadata.quote && tx.get('bookings',charge.metadata.quote)) throw new Error('retry_after_payment_reconciliation');
        return;
      }
      if(event.type==='charge.refunded') recordRefund(tx,b,charge.amount_refunded,charge.currency.toUpperCase());
      else if(b.status!=='disputed' && b.status!=='refunded') {
        tx.put('bookings',{...b,status:'disputed'});
        if(tx.get('campaigns',b.campaignId)?.quoteId===b.id) suspendCampaign(tx,system,b.campaignId,'Sandbox dispute');
        notify(tx,b.tenantId,'payment.disputed',b.id);
      }
    });
  }
}
export async function pollPayments(now=Date.now()) {
  await transaction(tx=>expireHolds(tx,now));
  const pending=await read(tx=>tx.list('bookings',b=>!!b.sessionId && !b.paidMinor && ['pending','expired','failed'].includes(b.status)
    && Date.parse(b.createdAt)>now-7*86400000).sort((a,b)=>a.updatedAt.localeCompare(b.updatedAt)).slice(0,20));
  for(const b of pending) {
    const s=await stripeClient().checkout.sessions.retrieve(b.sessionId!);
    await transaction(tx=>{
      reconcilePayment(tx,s);
      const current=tx.get('bookings',b.id)!;
      tx.put('bookings',{...current,updatedAt:new Date().toISOString()});
    });
  }
  return pending.length;
}
export async function refundException(id:string) {
  const b=await read(tx=>tx.get('bookings',id));
  requireBooking(b?.status==='exception' && b.paymentIntent,'unresolved_payment_required');
  return stripeClient().refunds.create({payment_intent:b.paymentIntent,metadata:{quote:id}},
    {idempotencyKey:sha256('sm-exception-refund|'+id)});
}

