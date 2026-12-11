'use client';
import { statusCopy } from '@/lib/media-network/status-copy';
import { mediaLocale } from '@/lib/media-network/routes';
import { localized, copyFor } from '@/lib/media-network/localize';
import {useEffect,useState} from 'react';
import type {marketplaceView} from '@/lib/media-network/marketplace-report';
import type {Lang} from '@/lib/media-network/routes';
type View=NonNullable<ReturnType<typeof marketplaceView>>;
type Props={lang:Lang;campaignId:string;market:View;creatives:{id:string;url:string;filename:string}[];reload:()=>Promise<void>};
const checks=[
 ['media','The creative is correct','La creatividad es correcta'],
 ['previews','I reviewed each placement preview','He revisado cada vista previa'],
 ['locations','I accept the selected locations','Acepto las ubicaciones'],
 ['schedule','I accept the dates and local times','Acepto las fechas y horas locales'],
 ['frequency','I accept the duration and frequency','Acepto la duración y la frecuencia'],
 ['priceAndTax','I accept the total and tax breakdown','Acepto el total y los impuestos'],
 ['rights','I hold the rights to this media','Tengo los derechos del anuncio'],
 ['policies','I accept the sandbox advertising policy','Acepto la política publicitaria de prueba'],
 ['cancellation','I accept the sandbox cancellation terms','Acepto las condiciones de cancelación de prueba']
] as const;
const errors:Record<string,[string,string]>={
 budget_required:['Enter a budget in your campaign to receive suggestions.','Indique un presupuesto para recibir sugerencias.'],
 no_budget_match:['No eligible combination fits this budget and schedule.','Ninguna combinación disponible se ajusta al presupuesto y al horario.'],
 insufficient_capacity:['A placement has filled up. Choose another placement or schedule.','Un espacio está completo. Elija otro espacio u horario.'],
 exceptional_review:['This media, category or destination needs policy review before checkout.','El medio, la categoría o el destino requiere revisión antes del pago.'],
 media_not_validated:['Upload a scanned, validated PNG.','Suba un PNG validado y analizado.'],
 media_dimensions:['The image must match every selected display.','La imagen debe coincidir con las dimensiones de cada pantalla.'],
 five_minute_window_required:['Use a future window of up to 31 days, starting and ending on five-minute boundaries.','Use fechas futuras de hasta 31 días, en intervalos de cinco minutos.'],
 quote_expired_or_changed:['Refresh the quote and approve the new preview.','Actualice el presupuesto y apruebe la nueva vista previa.'],
 checkout_amount_out_of_range:['The selected amount is outside the sandbox checkout limits.','El importe seleccionado supera los límites del pago de prueba.']
};
export function MarketplaceCheckout({lang,campaignId,market,creatives,reload}:Props) {
 const t=(en:string,sp:string)=>copyFor(lang,en,sp);
 const [ids,setIds]=useState<string[]>([]),[seconds,setSeconds]=useState(15),[frequency,setFrequency]=useState(5);
 const [exclusive,setExclusive]=useState(false),[accepted,setAccepted]=useState<string[]>([]);
 const [packageId,setPackageId]=useState<string>();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const root='/api/media-network/portal/campaigns/'+campaignId+'/v1/';
 const [estimate,setEstimate]=useState<{total:number;currency:string}|null>(null);
 useEffect(()=>{
   const controller=new AbortController();
   const timer=setTimeout(async()=>{
     if(!ids.length) {setEstimate(null);return;}
     try {
       const response=await fetch(root+'estimate',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},
         body:JSON.stringify({placementIds:ids,seconds,everyMinutes:frequency,exclusive,packageId})});
       const data=await response.json();if(!controller.signal.aborted) setEstimate(response.ok?data:null);
     } catch {if(!controller.signal.aborted) setEstimate(null);}
   },250);
   return ()=>{clearTimeout(timer);controller.abort();};
 },[root,ids,seconds,frequency,exclusive,packageId]);
 const offer=market.offer;
 const money=(n:number,currency:string)=>Intl.NumberFormat(mediaLocale[lang],{style:'currency',currency}).format(n/100);
 const date=(v:string,tz:string)=>new Intl.DateTimeFormat(mediaLocale[lang],{dateStyle:'medium',timeStyle:'short',timeZone:tz}).format(new Date(v));
 async function post(action:string,data:object) {
   setBusy(true);setError('');
   try {
     const res=await fetch(root+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
     const result=await res.json();
     if(!res.ok) {const copy=errors[result.error];setError(copy?t(...copy):t('Booking could not proceed','No se pudo continuar')+' ('+result.error+')');return;}
     if(action==='recommendations') {setPackageId(undefined);setIds(result.placementIds);setEstimate(result);return;}
     if(action==='checkout') {window.location.assign(result.url);return;}
     setAccepted([]);await reload();
   } catch {setError(t('Connection interrupted. Try again.','Conexión interrumpida. Inténtelo de nuevo.'));}
   finally {setBusy(false);}
 }
 return <section className="mn-card" aria-label={t('Sandbox booking','Reserva de prueba')}>
   <h3>{t('Book demonstration inventory','Reservar inventario de demostración')}</h3>
   {(!offer || ['held','expired','failed'].includes(offer.status)) && <fieldset disabled={busy}>
     <legend>{t('Select placements','Seleccione los espacios')}</legend>
     {market.packages.length>0 && <label>{t('Location package','Paquete de espacios')} <select value={packageId ?? ''} onChange={event=>{
       const group=market.packages.find(p=>p.id===event.target.value);
       setPackageId(group?.id);setIds(group?.placementIds ?? []);
     }}><option value="">{t('Individual placements','Espacios individuales')}</option>
       {market.packages.map(group=><option key={group.id} value={group.id}>{localized(group.name, lang)}</option>)}</select></label>}
     {market.eligible.map(p=><label key={p.id} style={{display:'block'}}><input type="checkbox" checked={ids.includes(p.id)}
       onChange={e=>{setPackageId(undefined);setIds(e.target.checked?[...ids,p.id]:ids.filter(x=>x!==p.id));}}/> {p.name} · {p.timeZone} · {money(p.hourlyMinor,p.currency)}/{t('hour','hora')}</label>)}
     <label>{t('Seconds per play','Segundos por reproducción')} <input type="number" min={5} max={30} value={seconds} onChange={e=>setSeconds(Number(e.target.value))}/></label>
     <label> {t('Repeat every','Repetir cada')} <select value={frequency} onChange={e=>setFrequency(Number(e.target.value))}>
       {[5,10,15].map(n=><option key={n} value={n}>{n} min</option>)}</select></label>
     <label style={{display:'block'}}><input type="checkbox" checked={exclusive} onChange={e=>setExclusive(e.target.checked)}/> {t('Exclusive placement','Espacio exclusivo')}</label>
     <button type="button" className="mn-btn" onClick={()=>post('recommendations',{seconds,everyMinutes:frequency,exclusive})}>{t('Suggest locations within my budget','Sugerir espacios para mi presupuesto')}</button>
     <p aria-live="polite">{estimate && t('Estimated total','Total estimado')+' · '+money(estimate.total,estimate.currency)}</p>
     <button className="mn-btn" disabled={!ids.length} onClick={()=>post('quote',{placementIds:ids,seconds,everyMinutes:frequency,exclusive,packageId})}>{t('Reserve and review price','Reservar y revisar el precio')}</button>
   </fieldset>}
   {offer && <div>
     {offer.package && <p>{localized(offer.package.name, lang)} · {offer.package.version}</p>}
     <p><strong>{money(offer.total,offer.currency)}</strong> · {statusCopy(offer.status, lang)} · {offer.seconds}s / {offer.everyMinutes} min</p>
     {offer.lines.map(l=><details key={l.id} open><summary>{l.name} · {l.plays} {t('booked plays','reproducciones reservadas')}</summary>
       <p>{date(offer.start!,l.timeZone)} – {date(offer.end!,l.timeZone)} ({l.timeZone})</p>
       <p>{money(l.subtotal,offer.currency)} + {money(l.tax,offer.currency)} ({l.taxLabel})</p>
       <p>{t('Exact display preview','Vista previa exacta')} · {l.width} × {l.height}</p>
       {offer.media.map(m=>{const cr=creatives.find(v=>v.id===m.id);
         // The preview uses the existing signed media URL at its original dimensions.
         // eslint-disable-next-line @next/next/no-img-element
         return cr && <img key={m.id} src={cr.url} alt={cr.filename} width={l.width} height={l.height}
         style={{background:'black',width:'100%',height:'auto',maxWidth:480,aspectRatio:l.width+'/'+l.height,objectFit:'contain'}}/>;})}
       <p>{t('Policy','Política')} {l.policy} · {t('Terms','Condiciones')} {l.terms}</p>
       {l.cacheReceipts.length>0 && <p>{t('Device confirmed cached media','El dispositivo confirmó la descarga')} · {date(l.cacheReceipts[0].at,l.timeZone)}</p>}
       <p>{t('Verified plays','Reproducciones verificadas')} {l.verified} · {t('Missed','Omitidas')} {l.missed}</p>
     </details>)}
     {['held','pending'].includes(offer.status) && <fieldset disabled={busy}><legend>{t('Review and approve','Revisar y aprobar')}</legend>
       <p>{t('Sandbox terms apply only to fictional inventory. Cancel before payment by allowing the hold to expire. A paid sandbox booking that cannot be fulfilled is referred for recovery.','Las condiciones de prueba se aplican al inventario ficticio. Antes del pago puede dejar que caduque la reserva. Los pagos de prueba que no puedan entregarse pasan a revisión.')}</p>
       <p>{t('Sandbox policy accepts pre-reviewed images without links for eligible categories.','La política de prueba admite imágenes revisadas sin enlaces en las categorías autorizadas.')}</p>
       <p>{t('Reservation expires','La reserva caduca')} {date(offer.expires,offer.lines[0].timeZone)}</p>
       {checks.map(([key,en,sp])=><label key={key} style={{display:'block'}}><input type="checkbox" checked={accepted.includes(key)} onChange={e=>setAccepted(e.target.checked?[...accepted,key]:accepted.filter(v=>v!==key))}/> {t(en,sp)}</label>)}
       <button className="mn-btn" disabled={accepted.length!==checks.length} onClick={()=>post('checkout',{quoteId:offer.id,confirmations:accepted,locale:lang})}>{t('Pay with Stripe test mode','Pagar con Stripe en modo de prueba')}</button>
     </fieldset>}
     <p><a href={root+'report'} download>{t('Download delivery report','Descargar informe')}</a> {offer.approvedAt && <a href={root+'confirmation'} download>{t('Download approval','Descargar aprobación')}</a>} {offer.invoice && <a href={root+'invoice'} download>{t('Download test invoice','Descargar factura de prueba')}</a>}</p>
   </div>}
   <p role="status">{error}</p>
 </section>;
}

