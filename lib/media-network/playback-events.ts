import type { Screen } from './records.ts';
import { base,type Tx } from './store.ts';
import { sha256 } from './security.ts';
import { withinShowingHours } from './web.ts';
export type Play = {placementId:string;campaignId:string;creativeId?:string;at:string;endedAt?:string;bookingSlot?:string;mediaHash?:string};
export function recordPlay(tx:Tx,screen:Screen,p:Play,now=Date.now()) {
  const place=tx.get('placements',p.placementId),c=tx.get('campaigns',p.campaignId);
  const at=Date.parse(p.at);
  if(!place || !c || place.screenId!==screen.id || !place.measurement.proofOfPlay || c.tenantId!==screen.tenantId ||
    !c.placementIds.includes(place.id) || !c.startUtc || !c.endUtc || at<Date.parse(c.startUtc) || at>=Date.parse(c.endUtc) ||
    at>now+5000 || at<now-7*86400000 || !c.paymentVerified || !c.quoteAccepted ||
    !['scheduled','active','expired','paused'].includes(c.status) || !withinShowingHours(c,place,new Date(at))) return false;
  const creative=p.creativeId && tx.get('creatives',p.creativeId);
  if(!creative || !c.creativeIds.includes(creative.id) || creative.scan!=='clean' || creative.review!=='approved') return false;
  const b=c.quoteId && tx.get('bookings',c.quoteId);
  let dedup=[screen.id,c.id,place.id,creative.id,new Date(at).toISOString()].join('|');
  if(b) {
    if(b.status!=='confirmed' || !p.bookingSlot || !p.endedAt || !p.mediaHash) return false;
    const slot=b.lines.find(l=>l.placementId===place.id)?.slots.find(s=>s.at===Date.parse(p.bookingSlot!));
    if(!slot) return false;
    const index=(slot.at-Date.parse(c.startUtc))/(b.everyMinutes*60000);
    if(!Number.isInteger(index)) return false;
    const media=b.media[index%b.media.length];
    const start=slot.at+slot.offset*1000, end=Date.parse(p.endedAt);
    if(media.id!==creative.id || p.mediaHash!==media.sha256 || at<start || end-at<b.seconds*1000 ||
      end>start+(b.seconds+2)*1000 || end>now+5000 || end>Date.parse(c.endUtc)) return false;
    dedup=[screen.id,c.id,place.id,slot.at].join('|');
  }
  const id='evt_'+sha256(dedup);
  if(!tx.get('events',id)) tx.put('events',{...base(c.tenantId,id),kind:'verified_playback',placementId:place.id,campaignId:c.id,
    creativeId:creative.id,deviceId:screen.id,at:new Date(at).toISOString(),endedAt:p.endedAt,bookingSlot:b ? p.bookingSlot:undefined,
    mediaHash:b ? p.mediaHash:undefined});
  return true;
}

