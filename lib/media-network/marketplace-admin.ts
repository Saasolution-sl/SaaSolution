import {z} from 'zod';
import {audit,type Actor} from './audit.ts';
import {hourlyPrice,marketplaceEnabled,requireBooking,validateTariff} from './marketplace.ts';
import type {Tx} from './store.ts';
import {base} from './store.ts';
import {NETWORK_TENANT} from './types.ts';
import {sha256} from './security.ts';

const bps=z.number().int().min(0).max(10000), text=z.string().trim().min(1).max(120);
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const tariffSchema=z.strictObject({
 version:text,hourlyMinor:z.number().int().positive(),currency:z.string().regex(/^[A-Z]{3}$/),capacitySeconds:z.number().int().min(1).max(295),
 floorMinor:z.number().int().positive(),ceilingMinor:z.number().int().positive(),
 peakHours:z.array(z.strictObject({start:time,end:time,days:z.array(z.number().int().min(0).max(6)).max(7).optional()})).max(14),
 peakBps:z.number().int().positive(),dynamic:z.boolean(),demand:z.array(z.strictObject({fromBps:bps,factorBps:z.number().int().positive()})).max(20),
 taxBps:bps,taxLabel:text,partnerBps:bps,policyVersion:text,termsVersion:text,approvedImages:z.array(z.string().regex(/^[a-f0-9]{64}$/)).min(1).max(100),
 blackoutUtc:z.array(z.strictObject({from:z.iso.datetime(),until:z.iso.datetime()}).refine(v=>v.from<v.until)).max(100).optional(),
 periods:z.array(z.strictObject({label:text,from:z.iso.datetime(),until:z.iso.datetime(),factorBps:z.number().int().min(1).max(100000)})).max(60).optional()
});
export const tariffChange=z.strictObject({expectedVersion:z.string().nullable(),simulate:z.boolean(),tariff:tariffSchema});
export function configureTariff(tx:Tx,actor:Actor,id:string,input:z.infer<typeof tariffChange>) {
 requireBooking(marketplaceEnabled(),'disabled');
 const p=tx.get('placements',id);
 requireBooking(p?.demo,'demo_required');const t=input.tariff;validateTariff(t);
 requireBooking((p.marketplaceTariff?.version ?? null)===input.expectedVersion && t.version!==input.expectedVersion,'version_conflict');
 const thresholds = t.demand.some(d=>d.fromBps===0) ? t.demand : [{fromBps:0,factorBps:10000},...t.demand];
 const example=thresholds.map(d=>({fromBps:d.fromBps,peakHourlyMinor:hourlyPrice(t,t.dynamic?d.factorBps:10000,t.peakBps)}));
 if(!input.simulate) {
   requireBooking(!tx.list('audit',a=>a.target===id && a.action==='marketplace.tariff_changed' && a.detail?.version===t.version).length,'version_reused');
   tx.put('placements',{...p,marketplaceTariff:t});
   audit(tx,actor,'marketplace.tariff_changed',id,{version:t.version,previous:input.expectedVersion,tariff:t});
 }
 return {id,version:t.version,simulated:input.simulate,example};
}
export const packageChange = z.strictObject({
 expectedVersion:text.nullable(), simulate:z.boolean().optional(), definition:z.strictObject({
  version:text, name:z.strictObject({en:text,es:text}),enabled:z.boolean(),
  placementIds:z.array(z.string().regex(/^[\w-]{1,60}$/)).min(2).max(12).refine(ids=>new Set(ids).size===ids.length),
  factorBps:z.number().int().min(1).max(100000)
 })
});
export function configurePackage(tx:Tx,actor:Actor,id:string,input:z.infer<typeof packageChange>) {
 requireBooking(marketplaceEnabled() && /^[\w-]{1,60}$/.test(id),'package_unavailable');
 const current = tx.get('packages',id);
 const definition = input.definition;
 requireBooking((current?.definition.version ?? null)===input.expectedVersion && definition.version!==input.expectedVersion,'version_conflict');
 requireBooking(!tx.list('audit',entry=>entry.action==='marketplace.package_changed' && entry.target===id
    && entry.detail?.version===definition.version).length,'version_reused');
 const placements=definition.placementIds.map(pid=>tx.get('placements',pid));
 requireBooking(placements.every(p=>p?.demo && p.tenantId===NETWORK_TENANT && p.marketplaceTariff)
   && new Set(placements.map(p=>p!.screenId)).size===placements.length
   && new Set(placements.map(p=>p!.marketplaceTariff!.currency)).size===1,'package_placements');
 if (input.simulate) {
   return {id,simulated:true,currency:placements[0]!.marketplaceTariff!.currency,
     referenceHourlyMinor:placements.reduce((sum,p)=>sum+hourlyPrice(p!.marketplaceTariff!,10000,10000,10000,definition.factorBps),0)};
 }
 const record=tx.put('packages',{...(current ?? base(NETWORK_TENANT,id)),updatedAt:new Date().toISOString(),definition});
 audit(tx,actor,'marketplace.package_changed',id,{version:definition.version,definition});
 return record;
}
export const observationSchema=z.strictObject({
 reference:text,source:text,methodology:z.string().trim().min(3).max(400),
 metric:z.enum(['foot_traffic','potential_audience','estimated_exposure','measured_exposure','dwell_seconds','occupancy']),
 classification:z.enum(['estimated','measured']),confidence:z.enum(['low','medium','high']),
 from:z.iso.datetime(),until:z.iso.datetime(),value:z.number().int().min(0).max(1000000000)
}).refine(v=>v.from<v.until && Date.parse(v.until)<=Date.now()+60000);
export function observe(tx:Tx,actor:Actor,pid:string,input:z.infer<typeof observationSchema>) {
 const p=tx.get('placements',pid);requireBooking(p,'placement_missing');
 const id=sha256([p.tenantId,pid,input.source,input.reference].join('|'));
 const existing=tx.get('observations',id);
 if(existing) {
   requireBooking(Object.entries(input).every(([k,v])=>existing.measurement[k as keyof typeof input]===v),'reference_conflict');
   return existing;
 }
 const record=tx.put('observations',{...base(p.tenantId,id),placementId:pid,measurement:input});
 audit(tx,actor,'insights.observed',pid,{observation:id,metric:input.metric});return record;
}

