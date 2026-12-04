import { channelByKey, channels } from './catalog.ts';
import type { Campaign, Placement, Screen } from './records.ts';
import { audit, type Actor } from './audit.ts';
import { newId, randomToken, sha256, hmac } from './security.ts';
import { base, nowIso, type Tx } from './store.ts';
import { channelAction, NETWORK_TENANT, type AvailabilityStatus, type ChannelKey } from './types.ts';

/* ---------------- channel availability (admin-controlled, no redeploy) ---------------- */

/** Environment kill switch: forces every channel to "disabled" and refuses new submissions. */
export const networkKilled = () => process.env.MEDIA_NETWORK_KILL_SWITCH === '1';

export function channelDefinition(tx:Tx,key:ChannelKey) {
  const builtIn=channelByKey(key);
  if(builtIn) return builtIn;
  const custom=tx.list('channelConfig',c=>c.channelKey===key)[0]?.definition;
  const template=custom && channelByKey(custom.template);
  return template && custom ? {...template,key,name:custom.name,spec:custom.spec,defaultStatus:'planned' as const}:undefined;
}
export function channelDirectory(tx:Tx) {
  return [...channels,...tx.list('channelConfig',c=>!!c.definition).flatMap(c=>channelDefinition(tx,c.channelKey) ?? [])];
}

export function channelStatus(tx: Tx, key: ChannelKey): AvailabilityStatus {
  if (networkKilled()) return 'disabled';
  const configured = tx.list('channelConfig', (c) => c.channelKey === key)[0];
  return configured?.status ?? channelByKey(key)?.defaultStatus ?? 'disabled';
}

export const allChannelStatuses = (tx: Tx) =>
  Object.fromEntries(channelDirectory(tx).map((c) => [c.key, channelStatus(tx, c.key)])) as Record<ChannelKey, AvailabilityStatus>;

export function setChannelStatus(tx: Tx, actor: Actor, key: ChannelKey, status: AvailabilityStatus, note?: string) {
  const existing = tx.list('channelConfig', (c) => c.channelKey === key)[0];
  const record = existing
    ? { ...existing, status, note, changedBy: actor.id, updatedAt: nowIso() }
    : { ...base(NETWORK_TENANT, newId('chn')), channelKey: key, status, note, changedBy: actor.id };
  tx.put('channelConfig', record);
  audit(tx, actor, 'channel.status_changed', key, { from: existing?.status ?? channelByKey(key)?.defaultStatus ?? 'planned', to: status });
  return record;
}

/* ---------------- hierarchy ---------------- */
export function sameCountry(left: string | undefined, right: string | undefined) {
  const names=(value: string | undefined)=>{
    const raw=value?.trim() ?? '';
    const forms=[raw.toLocaleLowerCase()];
    if(/^[a-z]{2}$/i.test(raw)) for(const lang of ['en','es']) {
      forms.push(new Intl.DisplayNames(lang,{type:'region'}).of(raw.toUpperCase())!.toLocaleLowerCase());
    }
    return forms;
  };
  return Boolean(left && right && names(left).some(name=>names(right).includes(name)));
}

export type TreeNode = { level: 'network' | 'country' | 'city' | 'partner' | 'location' | 'screen' | 'placement'; id: string; name: string; status?: AvailabilityStatus; demo?: boolean; adapter?: string; children: TreeNode[] };

/** Network → Country → City → Partner → Location → Screen/website → Placement. */
export function buildTree(tx: Tx): TreeNode {
  const root: TreeNode = { level: 'network', id: NETWORK_TENANT, name: 'SaaSolution Media Network', children: [] };
  const child = (parent: TreeNode, level: TreeNode['level'], id: string, name: string, extra: Partial<TreeNode> = {}) => {
    let node = parent.children.find((c) => c.id === id);
    if (!node) { node = { level, id, name, children: [], ...extra }; parent.children.push(node); }
    return node;
  };
  for (const loc of tx.list('locations')) {
    const partner = tx.get('partners', loc.partnerId);
    const country = child(root, 'country', loc.country, loc.country);
    const city = child(country, 'city', `${loc.country}/${loc.city}`, loc.city);
    const pn = child(city, 'partner', loc.partnerId, partner?.name ?? loc.partnerId, { demo: partner?.demo });
    const ln = child(pn, 'location', loc.id, loc.name, { status: loc.status, demo: loc.demo });
    for (const screen of tx.list('screens', (s) => s.locationId === loc.id)) {
      const sn = child(ln, 'screen', screen.id, screen.name, { status: screen.status, demo: screen.demo, adapter: screen.adapter });
      for (const p of tx.list('placements', (x) => x.screenId === screen.id)) child(sn, 'placement', p.id, p.name, { status: p.status, demo: p.demo });
    }
  }
  return root;
}

/** A partner (or its location managers) may only see its own branch of the tree — never other partners or their prices. */
export function pruneTreeToPartner(tree: TreeNode, partnerId: string): TreeNode {
  const prune = (n: TreeNode): TreeNode | null => {
    if (n.level === 'partner') return n.id === partnerId ? n : null;
    const children = n.children.map(prune).filter((c): c is TreeNode => c !== null);
    return n.level === 'network' || children.length > 0 ? { ...n, children } : null;
  };
  return prune(tree) ?? { ...tree, children: [] };
}

/* ---------------- placement availability & capacity ---------------- */

export function placementBlockers(tx: Tx, p: Placement): string[] {
  const reasons: string[] = [];
  if (p.partnerHold) reasons.push('The media partner has paused this placement.');
  if (networkKilled()) reasons.push('Network kill switch is on.');
  if (channelAction(channelStatus(tx, p.channelKey)) !== 'campaign') reasons.push('Channel is not open for live campaigns.');
  if (p.status !== 'available' && p.status !== 'pilot') reasons.push(`Placement status is ${p.status}.`);
  const screen = tx.get('screens', p.screenId);
  if (!screen || (screen.status !== 'available' && screen.status !== 'pilot')) reasons.push('Screen/website is not available.');
  const loc = tx.get('locations', p.locationId);
  if (!loc || (loc.status !== 'available' && loc.status !== 'pilot')) reasons.push('Location is not available.');
  if (loc && !loc.ownerPermission) reasons.push('Owner permission not recorded.');
  if (loc && loc.regulatoryPermission === 'pending') reasons.push('Regulatory permission pending.');
  return reasons;
}

/** The partner's content policy: restricted categories are never shown; if an allow-list exists, only those are. */
export function categoryBlocked(p: Pick<Placement, 'allowedCategories' | 'restrictedCategories'>, category: string | undefined): boolean {
  if (!category) return false;
  if (p.restrictedCategories.includes(category)) return true;
  return p.allowedCategories.length > 0 && !p.allowedCategories.includes(category);
}

const overlaps = (a: Campaign, b: { startUtc?: string; endUtc?: string }) =>
  Boolean(a.startUtc && a.endUtc && b.startUtc && b.endUtc && a.startUtc < b.endUtc && b.startUtc < a.endUtc);

const consumesCapacity = (c: Campaign) => ['approved', 'accepted', 'scheduled', 'active', 'paused'].includes(c.status) && c.quoteAccepted;

/** Does adding `campaign` keep every selected placement within its concurrent-campaign capacity? */
export function capacityIssues(tx: Tx, campaign: Campaign): string[] {
  const issues: string[] = [];
  for (const pid of campaign.placementIds) {
    const p = tx.get('placements', pid);
    if (!p) { issues.push(`Placement ${pid} no longer exists.`); continue; }
    const booked=tx.list('bookings',b=>b.campaignId!==campaign.id && (b.status==='confirmed' ||
      (['held','pending'].includes(b.status) && Date.parse(b.expiresAt)>Date.now())) &&
      b.lines.some(l=>l.screenId===p.screenId && l.slots.some(s=>s.at<Date.parse(campaign.endUtc ?? '') &&
        s.at+300000>Date.parse(campaign.startUtc ?? ''))));
    if(booked.length) issues.push('Reserved playback capacity on '+p.name+'.');
    const concurrent = tx.list('campaigns', (c) => c.id !== campaign.id && consumesCapacity(c) && c.placementIds.includes(pid) && overlaps(c, campaign)).length;
    if (concurrent >= p.maxConcurrentCampaigns) issues.push(`Placement "${p.name}" is at capacity (${p.maxConcurrentCampaigns}) for these dates.`);
  }
  return issues;
}

/* ---------------- screens & devices ---------------- */

/** Registers a delivery endpoint. Returns the device credentials ONCE; only a hash is stored. */
export function issueDeviceCredentials(tx: Tx, actor: Actor, screen: Screen) {
  const token = randomToken(32);
  tx.put('screens', { ...screen, deviceTokenHash: sha256(token), updatedAt: nowIso() });
  audit(tx, actor, 'device.credentials_issued', screen.id);
  return { token, manifestKey: hmac(`device-key|${screen.id}`) };
}
export const deviceKey = (screenId: string) => hmac(`device-key|${screenId}`);
