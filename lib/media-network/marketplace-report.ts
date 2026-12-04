import type { Campaign } from './records.ts';
import { type Tx } from './store.ts';
import { candidates, cycleMs, marketplaceEnabled } from './marketplace.ts';
export type DocumentKind = 'confirmation'|'report'|'invoice';
export function campaignDocument(tx:Tx,c:Campaign,kind:DocumentKind,now=Date.now()) {
  const view=marketplaceView(tx,c,now)?.offer;
  const booking=c.quoteId && tx.get('bookings',c.quoteId);
  if (!view || !booking) return null;
  const header={document:kind,environment:'Stripe sandbox',campaignId:c.id,id:view.id,currency:view.currency,total:view.total};
  const contracted=booking.lines.map(l=>({placement:l.placementId,name:l.name,timeZone:l.timeZone,
    width:l.width,height:l.height,version:l.version,terms:l.terms,policy:l.policy,subtotal:l.subtotal,tax:l.tax,taxLabel:l.taxLabel,
    package:l.package,slots:l.slots.map(s=>({cycle:new Date(s.at).toISOString(),offsetSeconds:s.offset,reservedSeconds:s.reserved,
      demandBps:s.factorBps,peakBps:s.peakBps,period:s.period,periodBps:s.periodBps,hourlyMinor:s.hourlyMinor}))}));
  if (kind==='confirmation') {
    if (!booking.approval) return null;
    return {...header,approvedAt:booking.approval.at,approval:view.approval,customer:booking.ownerOrgId,approvedBy:booking.approval.by,
      media:booking.media,start:view.start,end:view.end,seconds:booking.seconds,everyMinutes:booking.everyMinutes,
      exclusive:booking.exclusive,validUntil:booking.expiresAt,lines:contracted};
  }
  if (kind==='invoice') {
    const invoice=tx.get('invoices','inv_'+booking.id);
    if (!invoice) return null;
    return {...header,invoice:invoice.id,issuedAt:invoice.createdAt,paidAt:invoice.paymentVerifiedAt,status:invoice.status,
      paidMinor:booking.paidMinor,refundedMinor:booking.refundedMinor ?? 0,
      lines:booking.lines.map(l=>({placement:l.placementId,name:l.name,subtotal:l.subtotal,tax:l.tax,taxLabel:l.taxLabel}))};
  }
  const proof=tx.list('events',e=>e.campaignId===c.id && e.kind==='verified_playback' && !!e.bookingSlot);
  return {...view,...header,generatedAt:new Date(now).toISOString(),
    measurement:'Device-reported completed playback within the booked slot.',
    verifiedEvents:proof.map(e=>({eventId:e.id,deviceId:e.deviceId,placementId:e.placementId,creativeId:e.creativeId,
      sha256:e.mediaHash,cycle:e.bookingSlot,started:e.at,ended:e.endedAt}))};
}

export function marketplaceView(tx:Tx,c:Campaign,now=Date.now()) {
  if(!marketplaceEnabled()) return null;
  const b=c.quoteId ? tx.get('bookings',c.quoteId) : undefined;
  const eligible=candidates(tx,c,now);
  if(!eligible.length && !b) return null;
  const q=b && tx.get('quotes',b.id);
  const snapshot = b?.approval?.snapshot;
  const start = snapshot?.start ?? c.startUtc;
  const end = snapshot?.end ?? c.endUtc;
  const proof=tx.list('events',e=>e.campaignId===c.id && e.kind==='verified_playback' && !!e.bookingSlot);
  const receipts=b ? tx.list('audit',entry=>entry.action==='device.media_cached' && entry.target===b.id) : [];
  const ids=new Set(eligible.map(p=>p.id));
  const packages=tx.list('packages',p=>p.tenantId===c.tenantId && p.definition.enabled && p.definition.placementIds.every(id=>ids.has(id)))
    .map(p=>({id:p.id,name:p.definition.name,placementIds:p.definition.placementIds}));
  return {eligible,packages,offer:b && q ? {
    id:q.id,status:(['pending','held'].includes(b.status) && Date.parse(b.expiresAt)<=now)?'expired':b.status,
    currency:snapshot?.currency ?? q.currency,total:snapshot?.totalMinor ?? q.totalCents,
    expires:b.expiresAt,seconds:b.seconds,everyMinutes:b.everyMinutes,exclusive:b.exclusive,
    media:b.media,start,end,approvedAt:b.approval?.at,package:b.lines[0]?.package,
    approval:b.approval ? {confirmed:b.approval.confirmations,fingerprint:b.fingerprint,renderer:snapshot?.previewRenderer} : undefined,
    lines:b.lines.map(l=>{
      const plays=l.slots.filter(s=>(s.at-Date.parse(start!))%(b.everyMinutes*60000)===0);
      const verified=proof.filter(e=>e.placementId===l.placementId);
      const delivered=new Set(verified.map(e=>e.bookingSlot));
      return {id:l.placementId,name:l.name,width:l.width,height:l.height,timeZone:l.timeZone,terms:l.terms,policy:l.policy,
        taxLabel:l.taxLabel,tax:l.tax,subtotal:l.subtotal,plays:plays.length,verified:verified.length,
        cacheReceipts:receipts.filter(e=>e.actor===l.screenId && e.detail?.placement===l.placementId)
          .map(e=>({at:e.at,creative:e.detail?.creative,digest:e.detail?.digest})),
        missed:plays.filter(s=>s.at+cycleMs<=now && !delivered.has(new Date(s.at).toISOString())).length,
        windows:plays.map(s=>new Date(s.at+s.offset*1000).toISOString()),version:l.version};
    }),
    invoice:tx.get('invoices','inv_'+b.id)?.id,refunded:b.refundedMinor ?? 0
  }:null};
}

