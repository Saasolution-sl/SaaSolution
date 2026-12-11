/** Local sandbox acceptance. Uses real HTTP, clamd, PostgreSQL, Chromium, and Stripe-hosted test Checkout. */
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '@playwright/test';
const origin=process.env.MEDIA_MARKETPLACE_ORIGIN, dir=process.env.MEDIA_NETWORK_DATA_DIR;
if(process.env.MEDIA_MARKETPLACE_MODE!=='sandbox' || !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin ?? '') ||
  !/^(sk|rk|rkcs)_test_/.test(process.env.MEDIA_MARKETPLACE_STRIPE_KEY ?? '')) throw new Error('Isolated local Stripe sandbox required.');
const base=origin+'/api/media-network/', devices=JSON.parse(await readFile(join(dir,'demo-pairing.json')));
const image=await readFile(process.env.MEDIA_DEMO_PNG ?? '../players/assets/demo-institutional-landscape.png');
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome',headless:true});
const context=await browser.newContext({locale:'en-GB'}),page=await context.newPage();
page.setDefaultTimeout(20000);
const http=context.request;
const post=async(path,data,headers={})=>{
  const res=await http.post(base+path,{data,headers:{Origin:origin,...headers}});
  const body=await res.json();
  assert.ok(res.ok(),path+' returned '+res.status()+' '+(body.error ?? ''));return body;
};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const started=Date.now();
let step='setup';
try {
  const d=devices.find(x=>x.placementId==='plc_demo_mall');
  const player=await browser.newPage();
  const pair=new URLSearchParams({token:d.token,key:d.manifestKey});
  await player.goto(origin+'/media-network-player/index.html#'+pair);
  await player.waitForFunction(()=>JSON.parse(localStorage.getItem('mnp.manifest')||'null')?.manifest.screenId);
  console.log('PASS real browser player paired and synchronized');
  const email='sm-'+Date.now()+'@example.com';
  const start=Math.ceil((Date.now()+120000)/300000)*300000;
  const end=start+300000;
  const iso=ms=>new Date(ms).toISOString().slice(0,16);
  const campaign={company:{name:'[DEMO] Test venue',country:'Spain'},contact:{name:'Demo buyer',email,phone:'+34 600 000 000'},
    industry:'food-drink',category:'food-drink',campaignName:'[DEMO] Marketplace '+Date.now(),objective:'Test delivery to the isolated browser player.',
    channels:['shopping-malls'],country:'Spain',city:'Ceuta',startLocal:iso(start),endLocal:iso(end),timeZone:'UTC',
    displayHours:[],frequency:'standard',budget:100,currency:'EUR',designAssistance:false,sponsoredDisclosure:true,privacyAccepted:true};
  step='draft'; const draft=await post('campaigns',{email,data:campaign},{Authorization:'Bearer '+process.env.MN_BEARER,...(process.env.MN_MFA ? {'X-MFA-Code':process.env.MN_MFA}:{})}),id=draft.id,h={'x-draft-token':draft.draftToken};
  const prefix='campaigns/'+id+'/';
  const code=(await post(prefix+'verify',{action:'send',locale:'en'},h)).devCode;
  await post(prefix+'verify',{action:'confirm',code},h);
  const upload=await http.post(base+prefix+'uploads',{multipart:{file:{name:'DEMO.png',mimeType:'image/png',buffer:image}},headers:{Origin:origin,...h}});
  const cr=await upload.json();assert.equal(cr.scan,'clean','real malware scan required');
  assert.equal(cr.width,1920);assert.equal(cr.height,1080);
  await post(prefix+'submit',undefined,h);
  const login=await post('portal/login',{email});await post('portal/verify',{email,code:login.devCode});
  console.log('PASS verified draft, actual PNG upload, ClamAV scan, submission and OTP portal session');
  step='reserve';
  await page.goto(origin+'/media-network/portal');
  await page.getByRole('button',{name:'Open',exact:true}).first().click();
  await page.getByLabel(/Shopping mall · atrium/).check();
  // Exclusive capacity for one five-minute sandbox slot meets Stripe's minimum payment.
  await page.getByLabel('Exclusive placement').check();
  await page.getByRole('button',{name:'Reserve and review price'}).click();
  await page.getByText('Exact display preview',{exact:false}).first().waitFor();
  await page.getByAltText('DEMO.png').first().waitFor();
  const consent=page.locator('fieldset').filter({has:page.getByText('Review and approve',{exact:true})});
  for(const checkbox of await consent.getByRole('checkbox').all()) {assert.equal(await checkbox.isChecked(),false);await checkbox.check();}
  console.log('PASS buyer selected inventory, reviewed media and explicitly approved nine confirmations');
  step='hosted checkout';
  await page.getByRole('button',{name:'Pay with Stripe test mode'}).click();
  await page.waitForURL(u=>u.hostname==='checkout.stripe.com');
  const checkoutUrl=new URL(page.url());
  assert.equal(checkoutUrl.hostname,'checkout.stripe.com');assert.ok(checkoutUrl.pathname.includes('cs_test_'));
  console.log('PASS real Stripe sandbox Checkout Session created');
  await mkdir(dir,{recursive:true});
  await writeFile(join(dir,'current-attempt.json'),JSON.stringify({campaign:id,start,end}),{mode:0o600});
  let form=page.mainFrame();
  for(let i=0;i<60;i++) {
    for(const frame of page.frames()) {
      if(!['https://js.stripe.com','https://checkout.stripe.com'].includes(new URL(frame.url()||'about:blank').origin)) continue;
      const method=frame.getByText('Card',{exact:true}).first();
      if(await method.isVisible()) {form=frame;await method.click();break;}
    }
    if(await form.locator('input[autocomplete="cc-number"]').count()) break;
    await delay(500);
  }
  const card=form.locator('#cardNumber, input[autocomplete="cc-number"]').first();
  await card.fill('4242424242424242',{timeout:45000});
  await form.locator('#cardExpiry, input[autocomplete="cc-exp"]').first().fill('1234');
  await form.locator('#cardCvc, input[autocomplete="cc-csc"]').first().fill('123');
  const name=form.locator('input[autocomplete="cc-name"]').first(); if(await name.isVisible())await name.fill('Demo Customer');
  const zip=form.locator('input[autocomplete="postal-code"]').first(); if(await zip.isVisible())await zip.fill('51001');
  await form.getByRole('button',{name:/^pay$|^pay €|pagar/i}).last().click();
  await page.waitForURL(u=>u.origin===origin,{timeout:60000});
  step='provider reconciliation';
  const url=base+'portal/campaigns/'+id;
  let view;
  for(let n=0;n<25;n++) {
    await post('v1/operations',undefined,{Authorization:'Bearer '+process.env.MEDIA_NETWORK_JOB_SECRET});
    view=await (await http.get(url)).json();if(view.paymentVerified)break;await delay(2000);
  }
  assert.equal(view.paymentVerified,true);assert.ok(view.marketplace.offer.invoice);
  console.log('PASS verified Stripe payment, invoice, partner allocation and provisioning');
  step='proof and expiry';
  while(Date.now()<end+10000) {
    // Keep the paired player running across a transient reconciliation outage.
    await post('v1/operations',undefined,{Authorization:'Bearer '+process.env.MEDIA_NETWORK_JOB_SECRET}).catch(()=>undefined);
    await delay(5000);
  }
  await post('v1/operations',undefined,{Authorization:'Bearer '+process.env.MEDIA_NETWORK_JOB_SECRET});
  view=await (await http.get(url)).json();
  assert.equal(view.status,'expired');assert.equal(view.marketplace.offer.lines[0].verified,1);
  assert.equal(view.marketplace.offer.lines[0].missed,0);
  const downloaded = {};
  for (const document of ['report','invoice','confirmation']) {
    const response = await http.get(url+'/v1/'+document);
    assert.equal(response.status(),200);
    downloaded[document] = await response.json();
    assert.equal(downloaded[document].campaignId,id);
    assert.equal(downloaded[document].environment,'Stripe sandbox');
  }
  assert.equal(downloaded.confirmation.approval.confirmed.length,9);
  assert.equal(downloaded.invoice.total,downloaded.report.total);
  assert.equal(downloaded.invoice.status,'paid');
  assert.equal(downloaded.report.verifiedEvents.length,1);
  assert.equal(downloaded.report.lines[0].verified,1);
  assert.equal(downloaded.report.lines[0].cacheReceipts.length,1);
  assert.equal(downloaded.report.lines[0].cacheReceipts[0].digest,downloaded.report.media[0].sha256);
  await mkdir(dir,{recursive:true});
  await writeFile(join(dir,'last-acceptance.json'),JSON.stringify({
    campaign:id,start:new Date(start).toISOString(),end:new Date(end).toISOString(),currency:downloaded.report.currency,
    totalMinor:downloaded.report.total,verified:downloaded.report.lines[0].verified,missed:downloaded.report.lines[0].missed
  },null,2));
  console.log('PASS real browser proof, campaign expiry, delivery report verified in '+Math.round((Date.now()-started)/1000)+' seconds');
} catch(e) {
  if(page.url().startsWith(origin)) console.error('Page headings:',await page.locator('h1,h2,h3,[role=status]').allTextContents());
  console.error('FAILED at '+step+': '+String(e.message).split('\n')[0].replace(/https?:\/\/[^\s]+/g,'[URL]').slice(0,200));
  process.exitCode=1;
} finally {await browser.close();}

