import type { Campaign, CampaignData } from './records.ts';
import { audit, type Actor } from './audit.ts';
import { capacityIssues, categoryBlocked, deviceKey, placementBlockers } from './inventory.ts';
import { hmac, signToken } from './security.ts';
import { nowIso, type Tx } from './store.ts';
import { zonedLocalToUtc } from './time.ts';
import { validEvidence } from './marketplace.ts';

const SYSTEM: Actor = { id: 'scheduler', role: 'system' };

export function computeWindow(data: Pick<CampaignData, 'startLocal' | 'endLocal' | 'timeZone'>) {
  return { startUtc: zonedLocalToUtc(data.startLocal, data.timeZone).toISOString(), endUtc: zonedLocalToUtc(data.endLocal, data.timeZone).toISOString() };
}

/** Everything that must be true before a campaign may reach screens. Returns reasons when it may not. */
export function activationBlockers(tx: Tx, c: Campaign): string[] {
  const reasons: string[] = [];
  const booking = c.quoteId ? tx.get('bookings',c.quoteId) : undefined;
  if(booking && (booking.status!=='confirmed' || !validEvidence(tx,c,booking))) reasons.push('Marketplace authorization invalid.');
  if (!['approved', 'accepted', 'scheduled', 'active', 'paused'].includes(c.status)) reasons.push(`Campaign status is ${c.status}.`);
  if (!c.quoteAccepted) reasons.push('Quotation/agreement not accepted.');
  if (!c.paymentVerified) reasons.push('Payment not verified.');
  if (!c.startUtc || !c.endUtc) reasons.push('No campaign window.');
  if (c.placementIds.length === 0) reasons.push('No placements assigned.');
  const creatives = c.creativeIds.map((id) => tx.get('creatives', id)).filter((x) => x && x.mime !== 'application/pdf');
  if (creatives.length === 0) reasons.push('No display creative uploaded.');
  for (const cr of creatives) {
    if (cr!.scan !== 'clean') reasons.push(`Creative ${cr!.filename} has not passed the malware scan.`);
    if (cr!.review !== 'approved') reasons.push(`Creative ${cr!.filename} is not approved.`);
  }
  for (const pid of c.placementIds) {
    const p = tx.get('placements', pid);
    if (p) {
      reasons.push(...placementBlockers(tx, p));
      if (categoryBlocked(p, c.data.category)) reasons.push(`Placement "${p.name}" does not accept the "${c.data.category}" category.`);
    }
  }
  if(!booking) reasons.push(...capacityIssues(tx, c));
  return reasons;
}

/**
 * Lifecycle sweep — safe to run as often as you like (idempotent) from a scheduler/cron:
 *   approved|accepted → scheduled → active → expired; active/scheduled → paused when conditions stop holding.
 * Every change is audited exactly once because a sweep that finds nothing to change writes nothing.
 */
export function sweep(tx: Tx, now = new Date()): { activated: string[]; scheduled: string[]; expired: string[]; paused: string[]; resumed: string[] } {
  const out = { activated: [] as string[], scheduled: [] as string[], expired: [] as string[], paused: [] as string[], resumed: [] as string[] };
  const t = now.toISOString();
  const move = (c: Campaign, status: Campaign['status'], action: string, bucket: string[]) => {
    if (c.status === status) return;
    tx.put('campaigns', { ...c, status, lifecycleAt: t, updatedAt: nowIso() });
    audit(tx, SYSTEM, action, c.id, { from: c.status, to: status });
    bucket.push(c.id);
  };
  for (const c of tx.list('campaigns', (x) => ['approved', 'accepted', 'scheduled', 'active', 'paused'].includes(x.status))) {
    if (c.endUtc && c.endUtc <= t) { move(c, 'expired', 'campaign.expired', out.expired); continue; }
    if (c.pausedByAdvertiser) continue; // paused by the advertiser: only the advertiser (or staff) resumes it
    const blockers = activationBlockers(tx, c);
    if (blockers.length > 0) {
      if (c.status === 'active' || c.status === 'scheduled') move(c, 'paused', 'campaign.paused_conditions_failed', out.paused);
      continue;
    }
    if (c.startUtc && c.startUtc <= t) {
      if (c.status === 'paused') move(c, 'active', 'campaign.resumed', out.resumed);
      else move(c, 'active', 'campaign.activated', out.activated);
    } else if (c.status !== 'scheduled') move(c, 'scheduled', 'campaign.scheduled', out.scheduled);
  }
  return out;
}

/** Immediate stop. Recorded as a revocation so offline players drop it at their next sync or lease expiry. */
export function suspendCampaign(tx: Tx, actor: Actor, id: string, reason: string) {
  const c = tx.get('campaigns', id);
  if (!c) throw new Error('not_found');
  tx.put('campaigns', { ...c, status: 'suspended', suspendedReason: reason, lifecycleAt: nowIso(), updatedAt: nowIso() });
  tx.put('revocations', { id: `rev_${id}_${Date.now()}`, tenantId: c.tenantId, createdAt: nowIso(), updatedAt: nowIso(), campaignId: id, reason, at: nowIso() });
  audit(tx, actor, 'campaign.suspended', id, { reasonLength: reason.length });
}

export const leaseHours = () => Math.max(1, Math.min(72, Number(process.env.MEDIA_NETWORK_LEASE_HOURS) || 12));

export type ManifestItem = { campaignId: string; placementId: string; creativeId: string; mime: string; validFrom: string; validUntil: string; priority: number; weight: number; slotSeconds: number; hours: unknown; timeZone: string; mediaPath: string; bookingSlot?: string; sha256?: string };
import { cacheChallenge, type CacheReceipt } from './device-receipts.ts';
export type Manifest = { screenId: string; generatedAt: string; leaseExpiresAt: string; syncSeconds: number; items: ManifestItem[]; revoked: string[]; rule: string; cacheReceipts?: CacheReceipt[] };

const frequencyWeight = { low: 1, standard: 2, high: 4, exclusive: 8 } as const;

/**
 * What a player is allowed to show, and until when. Offline rule enforced by the player:
 *   play item only while now < min(item.validUntil, manifest.leaseExpiresAt); drop anything in `revoked`.
 * A device that cannot sync therefore stops showing ads when its lease runs out — never indefinitely.
 */
export function buildManifest(tx: Tx, screenId: string, now = new Date()): { manifest: Manifest; signature: string } {
  const lease = new Date(now.getTime() + leaseHours() * 3600_000);
  const t = now.toISOString();
  const items: ManifestItem[] = [];
  const receipts = new Map<string,CacheReceipt>();
  for (const p of tx.list('placements', (x) => x.screenId === screenId)) {
    if (placementBlockers(tx, p).length > 0) continue;
    for (const c of tx.list('campaigns', (x) => x.placementIds.includes(p.id) && ['active', 'scheduled'].includes(x.status))) {
      if (!c.startUtc || !c.endUtc || c.endUtc <= t || c.startUtc >= lease.toISOString()) continue;
      const b=c.quoteId && tx.get('bookings',c.quoteId);
      if(b) {
        const line=b.lines.find(l=>l.placementId===p.id);
        if(b.status!=='confirmed' || !line || !validEvidence(tx,c,b,now.getTime())) continue;
        const start=Date.parse(c.startUtc);
        for(const slot of line.slots) {
          if((slot.at-start)%(b.everyMinutes*60000)!==0) continue;
          const from=slot.at+slot.offset*1000, until=from+(b.seconds+2)*1000;
          if(until<=now.getTime() || from>=lease.getTime()) continue;
          const media=b.media[((slot.at-start)/(b.everyMinutes*60000))%b.media.length];
          const key = [b.id,p.id,media.id].join('|');
          if (!receipts.has(key)) receipts.set(key,cacheChallenge(screenId,
            {quote:b.id,placement:p.id,creative:media.id,digest:media.sha256},lease.getTime()));
          items.push({campaignId:c.id,placementId:p.id,creativeId:media.id,sha256:media.sha256,mime:'image/png',
            validFrom:new Date(from).toISOString(),validUntil:new Date(until).toISOString(),bookingSlot:new Date(slot.at).toISOString(),
            slotSeconds:b.seconds,priority:c.priority,weight:1,hours:p.hours,timeZone:p.timeZone,
            mediaPath:'/api/media-network/media/'+media.id+'?sig='+encodeURIComponent(signToken('media',media.id,lease.getTime()))});
        }
        continue;
      }
      for (const id of c.creativeIds) {
        const cr = tx.get('creatives', id);
        if (!cr || cr.mime === 'application/pdf' || cr.scan !== 'clean' || cr.review !== 'approved') continue;
        items.push({
          campaignId: c.id, placementId: p.id, creativeId: cr.id, mime: cr.mime, validFrom: c.startUtc, validUntil: c.endUtc,
          priority: c.priority, weight: frequencyWeight[(c.data.frequency ?? 'standard') as keyof typeof frequencyWeight],
          // How long a still image stays up: its share of the placement loop (5–30 s). Videos play to their natural end.
          slotSeconds: Math.min(30, Math.max(5, Math.round(p.loopSeconds / Math.max(1, p.maxConcurrentCampaigns)))),
          hours: c.data.displayHours ?? [], timeZone: p.timeZone,
          mediaPath: `/api/media-network/media/${cr.id}?sig=${encodeURIComponent(signToken('media', cr.id, lease.getTime()))}`,
        });
      }
    }
  }
  const cutoff = new Date(now.getTime() - 30 * 24 * 3600_000).toISOString();
  const revoked = tx.list('revocations', (r) => r.at >= cutoff).map((r) => r.campaignId);
  const manifest: Manifest = {
    screenId, generatedAt: t, leaseExpiresAt: lease.toISOString(), syncSeconds: 60,
    items: items.sort((a, b) => b.priority - a.priority), revoked: [...new Set(revoked)],
    ...(receipts.size ? {cacheReceipts:[...receipts.values()]} : {}),
    rule: 'Play an item only while now < min(validUntil, leaseExpiresAt). Never play anything listed in revoked.',
  };
  return { manifest, signature: hmac(JSON.stringify(manifest), deviceKey(screenId)) };
}
