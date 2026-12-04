import { audit } from './audit.ts';
import { safeEqual, sha256, signToken, verifyToken } from './security.ts';
import type { Tx } from './store.ts';
import type { Screen } from './records.ts';

export type CacheReceipt = {quote: string; placement: string; creative: string; digest: string; token: string};
type ReceiptData = Omit<CacheReceipt,'token'>;

export function authenticatedScreen(tx:Tx, token:string) {
  const hash=sha256(token);
  return tx.list('screens',screen=>!!screen.deviceTokenHash && safeEqual(screen.deviceTokenHash,hash))[0];
}
function subject(screenId:string,data:ReceiptData) {
  return JSON.stringify([screenId,data.quote,data.placement,data.creative,data.digest]);
}
export function cacheChallenge(screenId:string,data:ReceiptData,expires:number):CacheReceipt {
  return {...data,token:signToken('cache-receipt',subject(screenId,data),expires)};
}
export function acceptCacheReceipt(tx:Tx,screen:Screen,receipt:CacheReceipt,now=Date.now()) {
  if (!verifyToken('cache-receipt',subject(screen.id,receipt),receipt.token,now)) return false;
  const booking=tx.get('bookings',receipt.quote);
  if (!booking || booking.tenantId!==screen.tenantId || booking.status!=='confirmed'
    || !booking.lines.some(line=>line.placementId===receipt.placement && line.screenId===screen.id)
    || !booking.media.some(media=>media.id===receipt.creative && media.sha256===receipt.digest)) return false;
  const previous=tx.list('audit',entry=>entry.action==='device.media_cached' && entry.target===booking.id
    && entry.actor===screen.id && entry.detail?.placement===receipt.placement && entry.detail?.creative===receipt.creative);
  if (!previous.length) audit(tx,{id:screen.id,role:'device'},'device.media_cached',booking.id,
    {placement:receipt.placement,creative:receipt.creative,digest:receipt.digest});
  return true;
}

