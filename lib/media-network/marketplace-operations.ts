import { audit } from './audit.ts';
import { expireHolds, marketplaceEnabled, notify, roundRatio } from './marketplace.ts';
import { pollPayments, refundException } from './marketplace-payments.ts';
import { marketplaceView } from './marketplace-report.ts';
import { base, read, transaction, type Tx } from './store.ts';
import { sweep } from './scheduling.ts';
const operator={id:'marketplace-worker',role:'system'} as const;

export function settleDelivery(tx:Tx,now=Date.now()) {
  for(const b of tx.list('bookings',x=>x.status==='confirmed')) {
    const c=tx.get('campaigns',b.campaignId),q=tx.get('quotes',b.id);
    // Allow the same seven-day offline proof window as the devices endpoint.
    const end = b.approval?.snapshot?.end ?? c?.endUtc;
    if(!q || !c || !end || now<Date.parse(end)+7*86400000) continue;
    const report=marketplaceView(tx,c,now)?.offer;
    if(!report || report.id!==b.id) continue;
    for(const line of report.lines) {
      const initial=tx.get('ledger',b.id+'_'+line.id);
      if(!initial || tx.get('ledger',initial.id+'_earned')) continue;
      const earned=roundRatio(BigInt(initial.amount)*BigInt(Math.min(line.verified,line.plays)),BigInt(line.plays));
      const pendingBalance = tx.list('ledger', entry => entry.quoteId === b.id
        && entry.placementId === line.id && entry.kind === 'pending').reduce((n, entry) => n + entry.amount, 0);
      tx.put('ledger',{...initial,...base(c.tenantId,initial.id+'_release'),kind:'pending',amount:-pendingBalance});
      tx.put('ledger',{...initial,...base(c.tenantId,initial.id+'_earned'),kind:'earned',amount:earned});
      if (b.refundedMinor && b.paidMinor) {
        const deduction = roundRatio(BigInt(earned) * BigInt(b.refundedMinor), BigInt(b.paidMinor));
        tx.put('ledger',{...initial,...base(c.tenantId,initial.id+'_settled_refund'),kind:'adjustment',amount:-deduction});
      }
      if(line.missed) notify(tx,c.tenantId,'delivery.shortfall',b.id,initial.id);
    }
    notify(tx,c.tenantId,'campaign.report_ready',b.id);
  }
}
export async function runOperations(now=Date.now()) {
  if(!marketplaceEnabled()) return {disabled:true};
  await transaction(tx=>{expireHolds(tx,now);sweep(tx,new Date(now));settleDelivery(tx,now);});
  const pending=await read(tx=>tx.list('automation',e=>e.state==='ready' && Date.parse(e.nextAt)<=now).slice(0,40));
  let processed=0, retried=0;
  for(const e of pending) {
    try {
      if(e.topic==='payment.recovery_required' && process.env.MEDIA_MARKETPLACE_REFUND_EXCEPTIONS==='1') {
        const b=await read(tx=>tx.get('bookings',e.subject));
        if(b?.status==='exception') await refundException(e.subject);
      }
      await transaction(tx=>{
        const current=tx.get('automation',e.id);
        if(current?.state!=='ready') return;
        audit(tx,operator,'automation.'+e.topic,e.subject,{correlation:e.id});
        tx.put('automation',{...current,attempts:current.attempts+1,state:'sent'});
      });processed++;
    } catch {
      await transaction(tx=>{
        const current=tx.get('automation',e.id);
        if(current?.state!=='ready' || current.attempts!==e.attempts) return;
        const attempts=current.attempts+1;
        tx.put('automation',{...current,attempts,state:attempts>=8?'dead':'ready',
          nextAt:new Date(now+Math.min(3600,15*2**attempts)*1000).toISOString()});
        if(attempts>=8) audit(tx,operator,'automation.dead_letter',e.subject,{correlation:e.id});
      });retried++;
    }
  }
  return {processed,retried,reconciled:await pollPayments(now)};
}

