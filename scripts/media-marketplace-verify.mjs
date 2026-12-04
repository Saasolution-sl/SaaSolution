/** Cross-check the latest real sandbox purchase against Stripe, PostgreSQL and the three portal downloads. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { request } from '@playwright/test';
import { stripeClient } from '../lib/media-network/marketplace-payments.ts';
import { read, closeStorage } from '../lib/media-network/store.ts';

const origin=new URL(process.env.MEDIA_MARKETPLACE_ORIGIN || 'http://invalid');
assert.ok(process.env.MEDIA_MARKETPLACE_MODE==='sandbox' && ['localhost','127.0.0.1'].includes(origin.hostname));
const acceptance=JSON.parse(await readFile(join(process.env.MEDIA_NETWORK_DATA_DIR,'last-acceptance.json')));
const http=await request.newContext({baseURL:origin.origin,extraHTTPHeaders:{Origin:origin.origin}});
try {
  const {campaign,booking,invoice,ledger}=await read(tx=>{
    const campaign=tx.get('campaigns',acceptance.campaign);
    assert.ok(campaign?.resumeEmail.endsWith('@example.com'));
    const booking=tx.get('bookings',campaign.quoteId),invoice=tx.get('invoices','inv_'+booking.id);
    return {campaign,booking,invoice,ledger:tx.list('ledger',entry=>entry.quoteId===booking.id)};
  });
  const session=await stripeClient().checkout.sessions.retrieve(booking.sessionId);
  assert.equal(session.livemode,false);assert.equal(session.status,'complete');assert.equal(session.payment_status,'paid');
  assert.equal(session.client_reference_id,campaign.id);assert.equal(session.metadata.quote,booking.id);
  assert.equal(session.amount_total,invoice.totalCents);assert.equal(session.currency,invoice.currency.toLowerCase());
  const post=async(path,data)=>{
    const r=await http.post('/api/media-network/portal/'+path,{data});assert.equal(r.status(),200);return r.json();
  };
  const {devCode}=await post('login',{email:campaign.resumeEmail});
  await post('verify',{email:campaign.resumeEmail,code:devCode});
  const get=async kind=>{
    const r=await http.get('/api/media-network/portal/campaigns/'+campaign.id+'/v1/'+kind);
    assert.equal(r.status(),200);assert.match(r.headers()['content-disposition'],/attachment/);return r.json();
  };
  const [approval,bill,report]=await Promise.all(['confirmation','invoice','report'].map(get));
  assert.equal(approval.approval.confirmed.length,9);assert.equal(bill.status,'paid');assert.equal(bill.total,session.amount_total);
  assert.equal(report.verifiedEvents.length,1);assert.equal(report.lines[0].verified,1);assert.equal(report.lines[0].missed,0);
  assert.equal(report.lines[0].cacheReceipts[0].digest,report.verifiedEvents[0].sha256);
  assert.equal(report.verifiedEvents[0].sha256,approval.media[0].sha256);
  assert.equal(campaign.status,'expired');
  const pending=ledger.filter(entry=>entry.kind==='pending').reduce((n,entry)=>n+entry.amount,0);
  assert.ok(ledger.some(entry=>entry.kind==='pending' && entry.amount>0));
  console.log(JSON.stringify({campaign:campaign.id,currency:bill.currency,paidMinor:bill.paidMinor,approvalChecks:approval.approval.confirmed.length,
    cacheAcknowledgements:report.lines[0].cacheReceipts.length,verified:report.verifiedEvents.length,missed:report.lines[0].missed,
    started:report.verifiedEvents[0].started,ended:report.verifiedEvents[0].ended,status:campaign.status,partnerPendingMinor:pending}));
} finally {await http.dispose();await closeStorage();}

