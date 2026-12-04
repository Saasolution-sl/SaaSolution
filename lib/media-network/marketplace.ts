import type { Lang } from './routes.ts';
import { z } from 'zod';
import { audit } from './audit.ts';
import { regulatedCategories } from './catalog.ts';
import { validateAgainstSpec, type Sniffed } from './creatives.ts';
import { categoryBlocked,channelDefinition, placementBlockers, sameCountry } from './inventory.ts';
import { base, type Tx } from './store.ts';
import { newId, sha256 } from './security.ts';
import { inHourWindows } from './time.ts';
import type { Campaign, Placement, Quote } from './records.ts';
import type { Booking, BookingInput, BookingLine, Slot, Tariff } from './marketplace-types.ts';

export const cycleMs = 300_000;
const maxPeriod = 31 * 86400_000;
export const marketplaceEnabled = () => process.env.MEDIA_MARKETPLACE_MODE === 'sandbox';
export const bookingsOpen = () => marketplaceEnabled() && process.env.MEDIA_MARKETPLACE_BOOKINGS_PAUSED !== '1';
export const confirmations = ['media','previews','locations','schedule','frequency','priceAndTax','rights','policies','cancellation'] as const;
export const selection = z.strictObject({
  placementIds: z.array(z.string().regex(/^[\w-]{1,80}$/)).min(1).max(12)
    .refine(ids => new Set(ids).size === ids.length),
  seconds: z.number().int().min(5).max(30), everyMinutes: z.union([z.literal(5),z.literal(10),z.literal(15)]),
  exclusive: z.boolean(), packageId:z.string().regex(/^[\w-]{1,60}$/).optional()
});
export class BookingError extends Error {}
export function requireBooking(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new BookingError(reason);
}
export function ownedCampaign(tx: Tx, email: string, id: string) {
  const c = tx.get('campaigns', id);
  requireBooking(c && c.emailVerified && c.resumeEmail === email.toLowerCase(), 'campaign_not_found');
  return c;
}
export function roundRatio(n: bigint, d: bigint) {
  const result = Number((n + d / 2n) / d);
  requireBooking(Number.isSafeInteger(result), 'amount_out_of_range');
  return result;
}
const integer = (n: unknown, min: number, max: number) => typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
export function validateTariff(t?: Tariff): asserts t is Tariff {
  requireBooking(t && t.version && t.termsVersion && t.policyVersion && t.taxLabel && ['EUR','GBP','USD'].includes(t.currency)
    && integer(t.hourlyMinor, 1, 10000000) && integer(t.capacitySeconds, 1, 295)
    && integer(t.floorMinor, 1, t.ceilingMinor) && integer(t.ceilingMinor, t.floorMinor, 10000000)
    && integer(t.peakBps, 1, 100000) && integer(t.taxBps, 0, 10000) && integer(t.partnerBps, 0, 10000)
    && t.demand.every((v,i,a) => integer(v.factorBps, 1, 100000) && integer(v.fromBps,0,10000)
      && (i === 0 || v.fromBps > a[i-1].fromBps)), 'tariff_incomplete');
  const periods = [...(t.periods ?? [])].sort((a,b) => Date.parse(a.from) - Date.parse(b.from));
  requireBooking(periods.every((period,i) => period.label && integer(period.factorBps,1,100000)
    && Date.parse(period.from) < Date.parse(period.until)
    && (!i || Date.parse(period.from) >= Date.parse(periods[i-1].until))), 'overlapping_or_invalid_price_period');
}
export function notify(tx: Tx, tenant: string, topic: string, subject: string, key = subject) {
  const id = sha256(topic + '|' + key);
  if (!tx.get('automation', id)) tx.put('automation', {
    ...base(tenant,id), topic, subject, state:'ready', attempts:0, nextAt:new Date().toISOString()
  });
}
// Canonical encoding also agrees after PostgreSQL jsonb has reordered object keys.
function canonical(value: unknown): string {
  return JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k,v[k]])) : v);
}
function placementFor(tx: Tx, c: Campaign, id: string, now: number) {
  const p = tx.get('placements',id);
  const s = p && tx.get('screens',p.screenId);
  const l = p && tx.get('locations',p.locationId);
  const partner = l && tx.get('partners',l.partnerId);
  requireBooking(p?.demo && s?.demo && l?.demo && partner?.demo && partner.status === 'active' &&
    [p,s,l,partner].every(v => v.tenantId === c.tenantId) && s.locationId === l.id &&
    s.adapter === 'browser-signage-player' && s.lastSeenAt && Date.parse(s.lastSeenAt) >= now - 30 * 60000 &&
    p.measurement.proofOfPlay && placementBlockers(tx,p).length === 0, 'placement_unavailable');
  requireBooking(!categoryBlocked(p,c.data.category), 'category_restricted');
  validateTariff(p.marketplaceTariff);
  return {p,t:p.marketplaceTariff,s,l};
}
export function candidates(tx: Tx,c: Campaign, now = Date.now()) {
  return tx.list('placements').flatMap(p => {
    if (!c.data.channels?.includes(p.channelKey)) return [];
    try {
      const {t,l} = placementFor(tx,c,p.id,now);
      if (l.city.toLowerCase() !== c.data.city?.toLowerCase() || !sameCountry(l.country,c.data.country)) return [];
      return [{id:p.id,name:p.name,city:l.city,timeZone:p.timeZone,hourlyMinor:t.hourlyMinor,currency:t.currency}];
    } catch (e) { if (e instanceof BookingError) return []; throw e; }
  });
}
function verifyMedia(tx: Tx,c: Campaign, placements: Placement[], allowApproval: boolean) {
  requireBooking(c.data.category && !regulatedCategories.some(k => k === c.data.category)
    && !c.data.destinationUrl, 'exceptional_review');
  requireBooking(c.creativeIds.length >= 1, 'upload_required');
  return c.creativeIds.map(id => {
    const cr = tx.get('creatives',id);
    requireBooking(cr && cr.ownerOrgId === c.ownerOrgId && cr.campaignId === c.id && cr.tenantId === c.tenantId &&
      cr.scan === 'clean' && cr.mime === 'image/png' && cr.review !== 'rejected', 'media_not_validated');
    for (const p of placements) {
      const spec = p.spec ?? channelDefinition(tx,p.channelKey)?.spec;
      const screen = tx.get('screens',p.screenId);
      requireBooking(spec && cr.width === screen?.width && cr.height === screen?.height &&
        !validateAgainstSpec({...cr,mime:cr.mime as Sniffed['mime']},spec).length, 'media_dimensions');
      requireBooking(p.marketplaceTariff?.approvedImages.includes(cr.sha256), 'exceptional_review');
    }
    if (allowApproval && cr.review === 'pending') tx.put('creatives',{...cr, review:'approved',reviewNotes:'Matched approved immutable sandbox image.'});
    return {id,sha256:cr.sha256};
  });
}
function evidence(tx: Tx,c: Campaign, ids: string[], now: number, approveMedia: boolean) {
  const targets = ids.map(id => placementFor(tx,c,id,now));
  const media = verifyMedia(tx,c,targets.map(x=>x.p),approveMedia);
  const fingerprint = sha256(canonical({
    owner:c.ownerOrgId, data:c.data, start:c.startUtc,end:c.endUtc, media,
    targets:targets.map(({p,t,s,l})=>({id:p.id,screen:s.id,partner:l.partnerId,width:s.width,height:s.height,
      zone:p.timeZone,hours:p.hours,blackouts:t.blackoutUtc ?? [],spec:p.spec ?? channelDefinition(tx,p.channelKey)?.spec,
      terms:t.termsVersion,policy:t.policyVersion}))
  }));
  return {targets,media,fingerprint};
}
export function validEvidence(tx: Tx,c: Campaign,b: Booking,now = Date.now()) {
  try {
    return marketplaceEnabled() && canonical(c.placementIds) === canonical(b.lines.map(l=>l.placementId)) &&
      evidence(tx,c,c.placementIds,now,false).fingerprint === b.fingerprint;
  } catch(e) { if(e instanceof BookingError) return false; throw e; }
}
export function expireHolds(tx: Tx,now = Date.now()) {
  for (const b of tx.list('bookings', x => ['held','pending'].includes(x.status) && Date.parse(x.expiresAt)<=now)) {
    tx.put('bookings',{...b,status:'expired',updatedAt:new Date(now).toISOString()});
    const q=tx.get('quotes',b.id);
    if(q) tx.put('quotes',{...q,status:'expired'});
    notify(tx,b.tenantId,'reservation.expired',b.id);
  }
}
function heldSlots(tx: Tx,screenId: string,c: Campaign,now: number) {
  const byTime = new Map<number, Slot[]>();
  for (const b of tx.list('bookings',x => x.campaignId!==c.id && (x.status==='confirmed' ||
    (['held','pending'].includes(x.status) && Date.parse(x.expiresAt)>now)))) {
    for(const line of b.lines.filter(l=>l.screenId===screenId)) for(const slot of line.slots) {
      const existing=byTime.get(slot.at) ?? [];
      existing.push(slot);
      byTime.set(slot.at,existing);
    }
  }
  return byTime;
}
export function hourlyPrice(t:Tariff,demand:number,peak:number,period=10000,packageBps=10000) {
  const basis = BigInt(t.hourlyMinor)*BigInt(demand)*BigInt(peak)*BigInt(period)*BigInt(packageBps);
  return Math.max(t.floorMinor,Math.min(t.ceilingMinor,roundRatio(basis,10000000000000000n)));
}
function makeSlots(c: Campaign, p: Placement,t: Tariff,input: BookingInput,held: Map<number,Slot[]>,start: number,end: number,packageBps:number) {
  const slots: Slot[]=[];
  let sum = 0n;
  const period = input.everyMinutes * 60000;
  for(let at=start; at<end; at+=cycleMs) {
    if (!inHourWindows(at,p.timeZone,p.hours) || !inHourWindows(at,p.timeZone,c.data.displayHours ?? [])) continue;
    if (t.blackoutUtc?.some(b=>Date.parse(b.from)<at+cycleMs && at<Date.parse(b.until))) continue;
    const playDue = (at-start)%period === 0;
    if (!input.exclusive && !playDue) continue;
    const existing = (held.get(at) ?? []).slice().sort((a,b)=>a.offset-b.offset);
    const reserved = input.exclusive ? t.capacitySeconds : input.seconds + 2;
    let offset=0;
    for(const s of existing) {
      if(offset+reserved<=s.offset) break;
      offset=Math.max(offset,s.offset+s.reserved);
    }
    requireBooking(offset+reserved<=t.capacitySeconds && input.seconds+2<=reserved,'insufficient_capacity');
    const used=existing.reduce((n,s)=>n+s.reserved,0);
    const demand=t.dynamic ? t.demand.filter(v=>used*10000>=v.fromBps*t.capacitySeconds).at(-1)?.factorBps ?? 10000 : 10000;
    const peak=t.peakHours.length && inHourWindows(at,p.timeZone,t.peakHours) ? t.peakBps : 10000;
    const periodRule = t.periods?.find(p => Date.parse(p.from) <= at && at < Date.parse(p.until));
    const hourlyMinor=hourlyPrice(t,demand,peak,periodRule?.factorBps,packageBps);
    slots.push({at,offset,reserved,factorBps:demand,peakBps:peak,hourlyMinor,
      ...(periodRule ? {period:periodRule.label,periodBps:periodRule.factorBps} : {})});
    sum+=BigInt(hourlyMinor)*BigInt(input.exclusive?t.capacitySeconds:input.seconds);
  }
  requireBooking(slots.length,'schedule_closed');
  return {slots, subtotal:roundRatio(sum,180n)};
}
function budgetMinor(budget:number) {
  requireBooking(Number.isFinite(budget) && budget>=0 && budget<=10000000,'invalid_budget');
  const decimal = String(budget);
  if (decimal.includes('e-')) return 0;
  const [whole,fraction=''] = decimal.split('.');
  return Number(BigInt(whole)*100n + BigInt(fraction.padEnd(2,'0').slice(0,2)));
}

export function reserve(tx: Tx,email: string,id: string,input: BookingInput,now = Date.now(), simulate: boolean | 'recommendation-line'=false) {
  requireBooking(bookingsOpen(),'marketplace_disabled');
  requireBooking(selection.safeParse(input).success,'invalid_selection');
  const c=ownedCampaign(tx,email,id);
  if(!simulate) expireHolds(tx,now);
  requireBooking(['submitted','quoted'].includes(c.status) && !c.paymentVerified && !c.quoteAccepted,'campaign_locked');
  const old=c.quoteId && tx.get('bookings',c.quoteId);
  requireBooking(!c.quoteId || (old && (['held','expired','failed'].includes(old.status) ||
    (old.status==='pending' && Date.parse(old.expiresAt)<=now))), 'checkout_in_progress');
  const start=Date.parse(c.startUtc ?? ''),end=Date.parse(c.endUtc ?? '');
  requireBooking(start>now && end>start && end-start<=maxPeriod && start%cycleMs===0 && end%cycleMs===0,'five_minute_window_required');
  const eligible = new Set(candidates(tx,c,now).map(p=>p.id));
  requireBooking(input.placementIds.every(pid=>eligible.has(pid)),'placement_unavailable');
  const group = input.packageId ? tx.get('packages',input.packageId) : undefined;
  if (input.packageId) {
    requireBooking(group && group.tenantId===c.tenantId && group.definition.enabled
      && group.definition.placementIds.length===input.placementIds.length
      && group.definition.placementIds.every(pid=>input.placementIds.includes(pid)), 'package_unavailable');
  }
  const {targets,media,fingerprint}=evidence(tx,c,input.placementIds,now,!simulate);
  requireBooking(new Set(targets.map(x=>x.s.id)).size===targets.length,'duplicate_screen');
  const lines: BookingLine[]=targets.map(({p,t,s,l})=>{
    requireBooking(c.data.currency===t.currency,'currency_mismatch');
    const legacy = tx.list('campaigns', x=> x.id!==id && x.quoteAccepted && !tx.get('bookings',x.quoteId ?? '') &&
      !['expired','cancelled','rejected'].includes(x.status) && !!x.startUtc && !!x.endUtc && x.startUtc<c.endUtc! && x.endUtc>c.startUtc! &&
      x.placementIds.some(pid=>tx.get('placements',pid)?.screenId===s.id));
    requireBooking(!legacy.length,'existing_commitment');
    const {slots,subtotal}=makeSlots(c,p,t,input,heldSlots(tx,s.id,c,now),start,end,group?.definition.factorBps ?? 10000);
    return {placementId:p.id,name:p.name,timeZone:p.timeZone,screenId:s.id,partnerId:l.partnerId,width:s.width!,height:s.height!,
      version:t.version,terms:t.termsVersion,policy:t.policyVersion,partnerBps:t.partnerBps,taxBps:t.taxBps,taxLabel:t.taxLabel,
      ...(group ? {package:{id:group.id,name:group.definition.name,version:group.definition.version,factorBps:group.definition.factorBps}} : {}),
      slots,subtotal,tax:roundRatio(BigInt(subtotal)*BigInt(t.taxBps),10000n)};
  });
  const total=lines.reduce((n,l)=>n+l.subtotal+l.tax,0);
  requireBooking((simulate === 'recommendation-line' || total >= 50) && total <= 99999999,'checkout_amount_out_of_range');
  if(c.data.budget !== undefined) requireBooking(total <= budgetMinor(c.data.budget),'budget_exceeded');
  if(!simulate && old && old.status==='held') {
    tx.put('bookings',{...old,status:'expired'});
    tx.put('quotes',{...tx.get('quotes',old.id)!,status:'expired'});
  }
  const qid=newId('quo');
  const ttl=Number(process.env.MEDIA_MARKETPLACE_HOLD_MINUTES ?? 45);
  requireBooking(integer(ttl,31,1440),'hold_configuration');
  const expiresAt=new Date(Math.min(now+ttl*60000,start)).toISOString();
  const booking: Booking={...base(c.tenantId,qid),campaignId:id,ownerOrgId:c.ownerOrgId,status:'held',expiresAt,
    seconds:input.seconds,everyMinutes:input.everyMinutes,exclusive:input.exclusive,lines,media,fingerprint};
  const quote: Quote={...base(c.tenantId,qid),campaignId:id,ownerOrgId:c.ownerOrgId,status:'sent',currency:c.data.currency!,
    totalCents:total,validUntil:expiresAt,lines:lines.map(l=>({placementId:l.placementId,description:l.name,model:'fixed_campaign',
      quantity:1,unitCents:l.subtotal+l.tax,totalCents:l.subtotal+l.tax})),note:'DEMO · Stripe sandbox'};
  if(simulate) return {booking,quote};
  tx.put('quotes',quote); tx.put('bookings',booking);
  tx.put('campaigns',{...c,quoteId:qid,placementIds:input.placementIds,status:'quoted'});
  notify(tx,c.tenantId,'reservation.held',qid);
  audit(tx,{id:c.ownerOrgId,role:'advertiser'},'marketplace.reserved',qid,{total});
  return {booking,quote};
}
export const recommendationInput = selection.omit({placementIds:true,packageId:true});
/** Rank eligible sites by their tax-inclusive quote, keeping a single allocation per screen. */
export function recommend(tx: Tx, email: string, id: string, input: Omit<BookingInput,'placementIds'>, now=Date.now()) {
  const c = ownedCampaign(tx,email,id);
  requireBooking(c.data.budget !== undefined,'budget_required');
  const eligible = candidates(tx,c,now).sort((a,b)=>a.hourlyMinor-b.hourlyMinor || a.id.localeCompare(b.id)).slice(0,12);
  const priced = eligible.flatMap(p => {
    try {
      const offer = reserve(tx,email,id,{...input,placementIds:[p.id]},now,'recommendation-line');
      return [{id:p.id,screen:offer.booking.lines[0].screenId,total:offer.quote.totalCents}];
    } catch (error) {
      if (!(error instanceof BookingError)) throw error;
      return [];
    }
  }).sort((a,b)=>a.total-b.total || a.id.localeCompare(b.id));
  const ids:string[] = [];
  const screens = new Set<string>();
  let total = 0;
  const limit = budgetMinor(c.data.budget);
  for (const p of priced) {
    if (screens.has(p.screen) || total+p.total > limit) continue;
    ids.push(p.id);
    screens.add(p.screen);
    total+=p.total;
  }
  requireBooking(ids.length && total>=50,'no_budget_match');
  const {quote} = reserve(tx,email,id,{...input,placementIds:ids},now,true);
  return {placementIds:ids,total:quote.totalCents,currency:quote.currency};
}

export function approve(tx: Tx,email: string,id: string,qid: string,checks: string[],now=Date.now(),locale: Lang = 'en') {
  const c=ownedCampaign(tx,email,id), b=tx.get('bookings',qid);
  requireBooking(bookingsOpen() && b && c.quoteId===qid && b.campaignId===id && c.status==='quoted' &&
    ['held','pending'].includes(b.status) && Date.parse(b.expiresAt)>now,'quote_expired_or_changed');
  requireBooking(checks.length===confirmations.length && confirmations.every(k=>checks.includes(k)),'confirmations_required');
  requireBooking(validEvidence(tx,c,b,now),'approval_invalidated');
  if(b.approval) return b;
  const quote = tx.get('quotes', qid);
  requireBooking(quote && c.startUtc && c.endUtc, 'quote_incomplete');
  const approval = {
    by: sha256(email.toLowerCase()), at: new Date(now).toISOString(),
    fingerprint: b.fingerprint, confirmations: [...checks], locale,
    snapshot: {
      version: 1 as const, owner: c.ownerOrgId, campaign: c.id, quote: qid,
      start: c.startUtc, end: c.endUtc, totalMinor: quote.totalCents, currency: quote.currency,
      previewRenderer: 'contain-v1'
    }
  };
  const next=tx.put('bookings',{...b,status:'pending',approval,sessionCreatedAt:Math.floor(now/1000)});
  tx.put('quotes',{...tx.get('quotes',qid)!,status:'accepted'});
  audit(tx,{id:c.ownerOrgId,role:'advertiser'},'marketplace.preview_approved',qid,{fingerprint:b.fingerprint});
  return next;
}

