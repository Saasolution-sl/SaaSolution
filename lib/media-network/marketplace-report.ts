import type { Campaign } from './records.ts';
import { type Tx } from './store.ts';
import { candidates, cycleMs, marketplaceEnabled } from './marketplace.ts';
export function marketplaceView(tx:Tx,c:Campaign,now=Date.now()) {
  if(!marketplaceEnabled()) return null;
  const b=c.quoteId ? tx.get('bookings',c.quoteId) : undefined;
  const eligible=candidates(tx,c,now);
  if(!eligible.length && !b) return null;
  const q=b && tx.get('quotes',b.id);
  const proof=tx.list('events',e=>e.campaignId===c.id && e.kind==='verified_playback' && !!e.bookingSlot);
  return {eligible,offer:b && q ? {
    id:q.id,status:(['pending','held'].includes(b.status) && Date.parse(b.expiresAt)<=now)?'expired':b.status,
    currency:q.currency,total:q.totalCents,expires:b.expiresAt,seconds:b.seconds,everyMinutes:b.everyMinutes,exclusive:b.exclusive,
    media:b.media,start:c.startUtc,end:c.endUtc,approvedAt:b.approval?.at,
    lines:b.lines.map(l=>{
      const plays=l.slots.filter(s=>(s.at-Date.parse(c.startUtc!))%(b.everyMinutes*60000)===0);
      const verified=proof.filter(e=>e.placementId===l.placementId);
      const delivered=new Set(verified.map(e=>e.bookingSlot));
      return {id:l.placementId,name:l.name,width:l.width,height:l.height,timeZone:l.timeZone,terms:l.terms,policy:l.policy,
        taxLabel:l.taxLabel,tax:l.tax,subtotal:l.subtotal,plays:plays.length,verified:verified.length,
        missed:plays.filter(s=>s.at+cycleMs<=now && !delivered.has(new Date(s.at).toISOString())).length,
        windows:plays.map(s=>new Date(s.at+s.offset*1000).toISOString()),version:l.version};
    }),
    invoice:tx.get('invoices','inv_'+b.id)?.id,refunded:b.refundedMinor ?? 0
  }:null};
}

