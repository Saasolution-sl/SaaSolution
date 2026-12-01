import { audit, type Actor } from './audit.ts';
import { issueDeviceCredentials } from './inventory.ts';
import { newId } from './security.ts';
import { base, type Tx } from './store.ts';
import { NETWORK_TENANT, type AvailabilityStatus } from './types.ts';

/**
 * CLEARLY MARKED demonstration inventory (`demo: true`, names prefixed "[DEMO]"). It does not describe real
 * infrastructure. Use it to try the admin tools and workflows on a staging site; never enable it on production.
 * Rate cards here use illustrative amounts that exist only in demonstration data.
 */
export function seedDemo(tx: Tx, actor: Actor, status: AvailabilityStatus = 'pilot') {
  if (tx.list('partners', (p) => p.demo === true).length > 0) return { seeded: false as const };
  const partner = tx.put('partners', { ...base(NETWORK_TENANT, newId('par'), true), name: '[DEMO] Example Hotel Ceuta', industry: 'hotel', country: 'ES', cities: ['Ceuta'], status: 'active' });
  const location = tx.put('locations', { ...base(NETWORK_TENANT, newId('loc'), true), partnerId: partner.id, name: '[DEMO] Lobby', country: 'ES', city: 'Ceuta', status, ownerPermission: true, regulatoryPermission: 'not_required', timeZone: 'Europe/Madrid' });
  const screen = tx.put('screens', { ...base(NETWORK_TENANT, newId('scr'), true), locationId: location.id, kind: 'screen', name: '[DEMO] Lobby TV', adapter: 'android-tv-player', status, width: 1920, height: 1080 });
  const placement = tx.put('placements', {
    ...base(NETWORK_TENANT, newId('plc'), true), screenId: screen.id, locationId: location.id, channelKey: 'hotel-tv', name: '[DEMO] Lobby TV — full screen', status,
    maxConcurrentCampaigns: 2, loopSeconds: 60, hours: [], timeZone: 'Europe/Madrid', allowedCategories: ['food-drink', 'tourism-leisure', 'local-services', 'events'],
    restrictedCategories: ['alcohol', 'gambling', 'political', 'adult', 'tobacco-vaping'], measurement: { proofOfPlay: true, impressions: false, clicks: false }, estimatedWeeklyAudience: 400,
  });
  tx.put('rateCards', { ...base(NETWORK_TENANT, newId('rte'), true), placementId: placement.id, model: 'weekly', currency: 'EUR', amountCents: 5000, label: '[DEMO] illustrative', partnerSharePct: 30 });
  const creds = issueDeviceCredentials(tx, actor, screen);
  audit(tx, actor, 'demo.seeded', partner.id);
  return { seeded: true as const, partnerId: partner.id, placementId: placement.id, screenId: screen.id, deviceToken: creds.token };
}
