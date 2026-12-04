import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import type {PaymentSnapshot} from './marketplace-payments.ts';
import {PGlite} from '@electric-sql/pglite';
import {createPostgresAdapter,singleConnectionSource} from './store-postgres.ts';
import {base,transaction,read,setAdapter,closeStorage,type Tx} from './store.ts';
import {approve,candidates,confirmations,expireHolds,recommend,reserve,selection,validateTariff} from './marketplace.ts';
import {reconcilePayment, recordRefund} from './marketplace-payments.ts';
import {applyInventoryBatch} from './inventory-batch.ts';
import {channelDefinition,channelDirectory} from './inventory.ts';
import {channelByKey} from './catalog.ts';
import {channelIdSchema} from './schemas.ts';
import {readBytes} from './http.ts';
import {configurePackage,observationSchema,observe} from './marketplace-admin.ts';
import {demoImageHash,seedMarketplaceDemo} from './marketplace-demo.ts';
import {buildManifest,sweep} from './scheduling.ts';
import {campaignDocument,marketplaceView} from './marketplace-report.ts';
import {settleDelivery} from './marketplace-operations.ts';
import {recordPlay} from './playback-events.ts';
import {acceptCacheReceipt} from './device-receipts.ts';
import {acceptQuote} from './portal.ts';
import {registerCreative} from './service.ts';
import {newId} from './security.ts';
import type {BookingInput} from './marketplace-types.ts';

process.env.MEDIA_NETWORK_DATA_DIR=mkdtempSync(join(tmpdir(),'sm-market-test-'));
process.env.MEDIA_NETWORK_SIGNING_SECRET='isolated-tests-only-'.repeat(3);
process.env.MEDIA_MARKETPLACE_MODE='sandbox';
const now=Date.now(), start=Math.ceil((now+3600000)/86400000)*86400000+10*3600000;
const mall='plc_demo_mall',residential='plc_demo_residential',centre='plc_demo_centre';
const email='demo@example.com';
let pg:PGlite|undefined;
before(async()=>{
  if(process.env.MN_TEST_STORAGE==='postgres' && !process.env.MEDIA_NETWORK_DATABASE_URL) {
    pg=new PGlite();
    const dir=new URL('../../db/migrations/',import.meta.url);
    for(const f of readdirSync(dir).filter(v=>v.endsWith('.sql')).sort()) await pg.exec(readFileSync(new URL(f,dir),'utf8'));
    setAdapter(createPostgresAdapter(singleConnectionSource(pg as never)));
  }
  await transaction(tx=>{
    seedMarketplaceDemo(tx);
    for(const s of tx.list('screens')) tx.put('screens',{...s,lastSeenAt:new Date(now).toISOString()});
  });
});
after(async()=>{await closeStorage();await pg?.close();});
test('batch inventory rolls back, resolves parent aliases, persists custom channels and replays safely', async () => {
  const actor = {id:'batch-test',role:'system'} as const;
  const key = 'custom-transit';
  assert.equal(channelIdSchema.safeParse(key).success,true);
  assert.equal(channelIdSchema.safeParse('custom-a/b').success,false);
  const partner = {ref:'owner', kind:'partners' as const,fields:{name:'Demo owner',industry:'transport',country:'ES',cities:['Ceuta']}};
  const location = {ref:'venue', kind:'locations' as const,fields:{name:'Demo terminal',partnerId:'@owner',city:'Ceuta',country:'ES'}};
  const input = {importId:'first-import',rows:[partner,location]};
  const initial = await read(tx=>tx.list('partners').length);
  await assert.rejects(transaction(tx=>applyInventoryBatch(tx,actor,{...input,rows:[partner,{...location,fields:{...location.fields,partnerId:'@missing'}}]})));
  assert.equal(await read(tx=>tx.list('partners').length),initial);
  const ids = await transaction(tx=>applyInventoryBatch(tx,actor,input));
  assert.deepEqual(await transaction(tx=>applyInventoryBatch(tx,actor,input)),ids);
  await assert.rejects(transaction(tx=>applyInventoryBatch(tx,actor,{...input,rows:[partner]})));
  await transaction(tx=>{
    assert.equal(tx.get('locations',ids.venue)?.partnerId,ids.owner);
    const spec = channelByKey('bus-stops')!.spec;
    tx.put('channelConfig',{...base('saasolution','channel_custom_transit'),channelKey:key,status:'planned',
      definition:{name:{en:'Transit',es:'Tránsito'},template:'bus-stops',spec}});
  });
  assert.equal(await read(tx=>channelDirectory(tx).filter(x=>x.key===key).length),1);
  assert.equal(await read(tx=>channelDefinition(tx,key)?.name.es),'Tránsito');
});
test('payment body reader keeps signed bytes intact and enforces the limit without a content length',async()=>{
  const request = (value:string)=>new Request('http://localhost/staging-test',{method:'POST',body:value});
  const body=await readBytes(request('{"value":"é"}'),14);
  assert.ok(body.ok);assert.equal(body.bytes.toString('utf8'),'{"value":"é"}');
  const over=await readBytes(request('€€€'),8);
  assert.ok(!over.ok);assert.equal(over.response.status,413);
});
test('audience observations preserve the original source and reject conflicting retries',async()=>{
  const input=observationSchema.parse({reference:'fixture-week',source:'DEMO operator',methodology:'Manual synthetic count',
    metric:'foot_traffic',classification:'estimated',confidence:'low',from:'2025-01-01T00:00:00Z',until:'2025-01-08T00:00:00Z',value:10});
  const actor={id:'fixture',role:'system'} as const;
  const first=await transaction(tx=>observe(tx,actor,mall,input));
  assert.equal((await transaction(tx=>observe(tx,actor,mall,input))).id,first.id);
  await assert.rejects(transaction(tx=>observe(tx,actor,mall,{...input,value:11})),/reference_conflict/);
});
const options=(placementIds=[mall]):BookingInput=>({placementIds,seconds:15,everyMinutes:5,exclusive:false});
let window=0;
function campaign(tx:Tx,at=start+(++window)*86400000) {
  const id=newId('cmp'),mediaId=newId('crt'),owner=newId('org'),tenant='saasolution';
  const c=tx.put('campaigns',{...base(tenant,id),ownerOrgId:owner,emailVerified:true,resumeEmail:email,draftTokenHash:'test',
    status:'submitted',quoteAccepted:false,paymentVerified:false,priority:1,creativeIds:[mediaId],placementIds:[],
    startUtc:new Date(at).toISOString(),endUtc:new Date(at+3600000).toISOString(),data:{city:'Ceuta',country:'Spain',
      currency:'EUR',category:'food-drink',channels:['shopping-malls','bus-stops'],displayHours:[],frequency:'standard'}});
  tx.put('creatives',{...base(tenant,mediaId),campaignId:id,ownerOrgId:owner,filename:'[DEMO].png',mime:'image/png',
    bytes:2023827,sha256:demoImageHash,storageKey:newId('test'),width:1920,height:1080,scan:'clean',review:'pending',issues:[],scanAttempts:1});
  return c;
}
function payFixture(q:string,tx:Tx):PaymentSnapshot {
  const b=tx.get('bookings',q)!,c=tx.get('campaigns',b.campaignId)!,quote=tx.get('quotes',q)!;
  return {id:'cs_test_'+q,livemode:false,mode:'payment',metadata:{quote:q,owner:c.ownerOrgId,campaign:c.id,fingerprint:b.fingerprint},
    client_reference_id:c.id,customer_email:email,customer:'cus_fixture',currency:'eur',amount_total:quote.totalCents,
    payment_intent:'pi_'+q,payment_status:'paid',status:'complete'};
}
test('three location prices, multiple locations, integer tax and explicit rule snapshots',async()=>{
  await transaction(tx=>{
    const c=campaign(tx);
    const {quote,booking}=reserve(tx,email,c.id,options([mall,residential,centre]),now);
    assert.deepEqual(booking.lines.map(l=>l.subtotal),[400,50,150]);
    assert.equal(quote.totalCents,600);assert.ok(booking.lines.every(l=>l.slots.length===12 && l.version==='demo-rate-1'));
    const p=tx.get('placements',mall)!;
    tx.put('placements',{...p,marketplaceTariff:{...p.marketplaceTariff!,hourlyMinor:999,taxBps:1000}});
    assert.equal(tx.get('quotes',quote.id)?.totalCents,600);
    const next=reserve(tx,email,c.id,options([mall]),now);
    assert.equal(next.quote.totalCents,1099);assert.equal(tx.get('bookings',quote.id)?.status,'expired');
    tx.put('placements',p);
  });
});
test('peak, demand thresholds, floor, ceiling, budget and rejected frontend totals',async()=>{
  assert.equal(selection.safeParse({...options(),totalCents:1}).success,false);
  await transaction(tx=>{
    const p=tx.get('placements',mall)!,t=p.marketplaceTariff!;
    const peakStart=start+100*86400000+7*3600000;
    tx.put('placements',{...p,marketplaceTariff:{...t,peakHours:[{start:'00:00',end:'00:00'}],ceilingMinor:450,capacitySeconds:32,
      demand:[{fromBps:5000,factorBps:20000}]}});
    const opt={...options(),seconds:10};
    const a=campaign(tx,peakStart),b=campaign(tx,peakStart);
    const peak=reserve(tx,email,a.id,opt,now);
    assert.equal(peak.booking.lines[0].slots[0].hourlyMinor,450);
    tx.put('placements',{...p,marketplaceTariff:{...t,dynamic:true,peakHours:[],capacitySeconds:24,
      demand:[{fromBps:5000,factorBps:20000}],ceilingMinor:900}});
    const demand=reserve(tx,email,b.id,opt,now);
    assert.equal(demand.booking.lines[0].slots[0].factorBps,20000);
    assert.equal(demand.booking.lines[0].slots[0].hourlyMinor,800);
    const low=campaign(tx);
    tx.put('placements',{...p,marketplaceTariff:{...t,dynamic:true,demand:[{fromBps:0,factorBps:1}],floorMinor:50}});
    assert.equal(reserve(tx,email,low.id,options(),now).quote.totalCents,50);
    const tiny=campaign(tx);tx.put('campaigns',{...tiny,data:{...tiny.data,budget:0.49}});
    assert.throws(()=>reserve(tx,email,tiny.id,options(),now),/budget_exceeded/);
    tx.put('placements',p);
  });
});
test('budget suggestions use tax-inclusive quotes and seasonal prices apply at half-open boundaries',async()=>{
  await transaction(tx=>{
    const c=campaign(tx);
    tx.put('campaigns',{...c,data:{...c.data,budget:2}});
    const input={seconds:15,everyMinutes:5 as const,exclusive:false};
    const offersBefore=tx.list('bookings').length;
    const suggestion=recommend(tx,email,c.id,input,now);
    assert.deepEqual(suggestion.placementIds,[residential,centre]);
    assert.equal(suggestion.total,200);
    assert.equal(tx.list('bookings').length,offersBefore);
    const p=tx.get('placements',residential)!;
    const period={label:'DEMO festival',from:c.startUtc!,until:new Date(Date.parse(c.startUtc!)+1800000).toISOString(),factorBps:20000};
    const tariff={...p.marketplaceTariff!,periods:[period]};
    assert.throws(()=>validateTariff({...tariff,periods:[period,period]}),/overlapping/);
    tx.put('placements',{...p,marketplaceTariff:tariff});
    const {booking,quote}=reserve(tx,email,c.id,{...input,placementIds:[residential]},now);
    assert.equal(quote.totalCents,75);
    assert.equal(booking.lines[0].slots[5].period,period.label);
    assert.equal(booking.lines[0].slots[6].period,undefined);
    tx.put('placements',p);
  });
});
test('bus-stop draft upload uses the local placements’ actual landscape specification',async()=>{
  await transaction(tx=>{
    const draft=campaign(tx);
    const c=tx.put('campaigns',{...draft,status:'draft',data:{...draft.data,channels:['bus-stops']}});
    const file={filename:'fixture.png',storageKey:'fixture',sha256:demoImageHash,scan:'clean' as const,
      meta:{mime:'image/png' as const,width:1920,height:1080,bytes:1024}};
    assert.deepEqual(registerCreative(tx,c,file).issues,[]);
    const updated=tx.get('campaigns',c.id)!;
    assert.ok(registerCreative(tx,updated,{...file,storageKey:'fixture-small',meta:{...file.meta,width:12,height:12}}).issues.length);
  });
});
test('package membership, discount floor and original quote survive version changes',async()=>{
  await transaction(tx=>{
    const c=campaign(tx);
    const group=tx.get('packages','pkg_demo_city')!;
    const actor={id:'package-admin',role:'system'} as const;
    const def={...group.definition,version:'demo-package-2',factorBps:5000};
    configurePackage(tx,actor,group.id,{definition:def,expectedVersion:group.definition.version});
    const choice={...options(def.placementIds),packageId:group.id};
    assert.throws(()=>reserve(tx,email,c.id,{...choice,placementIds:[mall]},now),/package_unavailable/);
    const original=reserve(tx,email,c.id,choice,now);
    assert.deepEqual(original.booking.lines.map(line=>line.subtotal),[25,75]);
    configurePackage(tx,actor,group.id,{definition:{...def,version:'demo-package-3',factorBps:100},expectedVersion:def.version});
    assert.equal(tx.get('bookings',original.booking.id)?.lines[0].package?.version,def.version);
    assert.equal(tx.get('quotes',original.quote.id)?.totalCents,100);
    const next=reserve(tx,email,c.id,choice,now);
    assert.deepEqual(next.booking.lines.map(line=>line.subtotal),[25,25]);
  });
});
test('two concurrent checkouts contend for one exclusive slot and expired holds release it',async()=>{
  const at=start+110*86400000;
  const [a,b]=await transaction(tx=>[campaign(tx,at),campaign(tx,at)]);
  const opt={...options(),exclusive:true};
  const outcomes=await Promise.allSettled([a,b].map(c=>transaction(tx=>reserve(tx,email,c.id,opt,now))));
  assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
  const win=outcomes.find(x=>x.status==='fulfilled')!.value.booking;
  await transaction(tx=>{
    expireHolds(tx,Date.parse(win.expiresAt));
    for(const s of tx.list('screens')) tx.put('screens',{...s,lastSeenAt:win.expiresAt});
    assert.throws(()=>approve(tx,email,win.campaignId,win.id,[...confirmations],Date.parse(win.expiresAt)),/expired/);
    const retry=reserve(tx,email,win.campaignId===a.id?b.id:a.id,opt,Date.parse(win.expiresAt));
    assert.equal(retry.booking.status,'held');
    for(const s of tx.list('screens')) tx.put('screens',{...s,lastSeenAt:new Date(now).toISOString()});
  });
});
test('ownership, stale screens, moderation, bytes and changed approval evidence fail closed',async()=>{
  await transaction(tx=>{
    const c=campaign(tx),cr=tx.get('creatives',c.creativeIds[0])!;
    assert.throws(()=>reserve(tx,'other@example.com',c.id,options(),now),/not_found/);
    assert.deepEqual(candidates(tx,c,now+31*60000),[]);
    for(const scan of ['pending_scan','infected','scan_failed'] as const) {
      tx.put('creatives',{...cr,scan});assert.throws(()=>reserve(tx,email,c.id,options(),now),/not_validated/);
    }
    tx.put('creatives',{...cr,review:'rejected'});assert.throws(()=>reserve(tx,email,c.id,options(),now),/not_validated/);
    tx.put('creatives',{...cr,sha256:'f'.repeat(64)});assert.throws(()=>reserve(tx,email,c.id,options(),now),/exceptional_review/);
    tx.put('creatives',cr);const {booking}=reserve(tx,email,c.id,options(),now);
    assert.equal(acceptQuote(tx,email,c.id,now).ok,false);
    assert.throws(()=>approve(tx,email,c.id,booking.id,[],now),/confirmations/);
    tx.put('creatives',{...cr,sha256:'f'.repeat(64)});
    assert.throws(()=>approve(tx,email,c.id,booking.id,[...confirmations],now),/invalidated/);
    assert.equal(buildManifest(tx,'scr_demo_mall',new Date(now)).manifest.items.some(i=>i.campaignId===c.id),false);
  });
});
test('failed and late payment never provision or duplicate a booking',async()=>{
  await transaction(tx=>{
    const c=campaign(tx);const {booking}=reserve(tx,email,c.id,options(),now);
    const approved = approve(tx,email,c.id,booking.id,[...confirmations],now,'nl');
    assert.equal(approved.approval?.locale,'nl');
    const retried = approve(tx,email,c.id,booking.id,[...confirmations],now,'fr');
    assert.equal(retried.approval?.locale,'nl');
    const s=payFixture(booking.id,tx);
    reconcilePayment(tx,{...s,payment_status:'unpaid'},now,true);
    assert.equal(tx.get('bookings',booking.id)?.status,'failed');
    reconcilePayment(tx,s,now+3600000);reconcilePayment(tx,s,now+3600000);
    assert.equal(tx.get('bookings',booking.id)?.status,'exception');assert.equal(tx.get('campaigns',c.id)?.paymentVerified,false);
    assert.equal(tx.list('automation',e=>e.subject===booking.id && e.topic==='payment.recovery_required').length,1);
    assert.equal(tx.list('invoices',i=>i.campaignId===c.id).length,0);
  });
});
test('verified payment provisions once; valid proof earns delivery; replay, incomplete play and stale media do not count',async()=>{
  await transaction(tx=>{
    const c=campaign(tx);const {booking}=reserve(tx,email,c.id,options(),now);
    approve(tx,email,c.id,booking.id,[...confirmations],now);
    const approvalDocument=campaignDocument(tx,tx.get('campaigns',c.id)!,'confirmation',now);
    assert.ok(approvalDocument);
    assert.equal(campaignDocument(tx,tx.get('campaigns',c.id)!,'invoice',now),null);
    const s=payFixture(booking.id,tx);
    assert.throws(()=>reconcilePayment(tx,{...s,amount_total:1},now),/mismatch/);
    process.env.MEDIA_MARKETPLACE_BOOKINGS_PAUSED='1';
    try {
      assert.throws(()=>reserve(tx,email,c.id,options(),now),/marketplace_disabled/);
      reconcilePayment(tx,s,now);reconcilePayment(tx,s,now);
    } finally {delete process.env.MEDIA_MARKETPLACE_BOOKINGS_PAUSED;}
    assert.equal(tx.list('ledger',l=>l.quoteId===booking.id).length,1);
    assert.equal(tx.get('campaigns',c.id)?.status,'scheduled');
    const at=Date.parse(c.startUtc!);
    const screen=tx.get('screens','scr_demo_mall')!;
    tx.put('screens',{...screen,lastSeenAt:c.startUtc});
    const {manifest}=buildManifest(tx,screen.id,new Date(at));
    const item=manifest.items.find(i=>i.campaignId===c.id)!;
    const receipt=manifest.cacheReceipts!.find(r=>r.quote===booking.id)!;
    assert.equal(acceptCacheReceipt(tx,screen,{...receipt,digest:'0'.repeat(64)},at),false);
    assert.equal(acceptCacheReceipt(tx,{...screen,id:'other'},receipt,at),false);
    assert.equal(acceptCacheReceipt(tx,screen,receipt,at),true);
    assert.equal(acceptCacheReceipt(tx,screen,receipt,at),true);
    assert.equal(tx.list('audit',e=>e.action==='device.media_cached' && e.target===booking.id).length,1);
    assert.ok(item);assert.equal(item.sha256,demoImageHash);
    const play={placementId:mall,campaignId:c.id,creativeId:c.creativeIds[0],at:c.startUtc!,bookingSlot:item.bookingSlot,
      endedAt:new Date(at+15000).toISOString(),mediaHash:demoImageHash};
    assert.equal(recordPlay(tx,screen,{...play,endedAt:play.at},at+15000),false);
    assert.equal(recordPlay(tx,screen,{...play,mediaHash:'0'.repeat(64)},at+15000),false);
    assert.equal(recordPlay(tx,screen,play,at+15000),true);assert.equal(recordPlay(tx,screen,play,at+15000),true);
    sweep(tx,new Date(c.endUtc!));
    const report=marketplaceView(tx,tx.get('campaigns',c.id)!,Date.parse(c.endUtc!))!.offer!;
    assert.equal(report.lines[0].verified,1);assert.equal(report.lines[0].missed,11);assert.ok(report.invoice);
    const paid = tx.get('bookings',booking.id)!;
    assert.equal(paid.approval?.snapshot?.totalMinor,s.amount_total);
    recordRefund(tx,paid,100,'EUR');
    recordRefund(tx,tx.get('bookings',paid.id)!,100,'EUR');
    settleDelivery(tx,Date.parse(c.endUtc!)+8*86400000);
    const earned=tx.list('ledger',l=>l.quoteId===booking.id && l.kind==='earned');assert.equal(earned.length,1);assert.equal(earned[0].amount,8);
    const balance=(kind:string)=>tx.list('ledger',l=>l.quoteId===booking.id && l.kind===kind).reduce((n,l)=>n+l.amount,0);
    assert.equal(balance('pending'),0);assert.equal(balance('adjustment'),-2);
    recordRefund(tx,tx.get('bookings',paid.id)!,400,'EUR');
    recordRefund(tx,tx.get('bookings',paid.id)!,100,'EUR');
    assert.equal(balance('earned')+balance('adjustment'),0);
    assert.equal(tx.get('bookings',paid.id)?.status,'refunded');
    assert.deepEqual(campaignDocument(tx,tx.get('campaigns',c.id)!,'confirmation',at+9*86400000),approvalDocument);
    assert.equal(buildManifest(tx,screen.id,new Date(c.endUtc!)).manifest.items.some(i=>i.campaignId===c.id),false);
    tx.put('screens',screen);
  });
});

