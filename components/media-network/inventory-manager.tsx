'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { adCategories, channels } from '@/lib/media-network/catalog';
import { categoryLabels } from '@/lib/media-network/labels';
import { adapterKinds, availabilityStatuses, commercialModelLabels, commercialModels, partnerIndustries, type AdapterKind } from '@/lib/media-network/types';

/**
 * Inventory management for staff: create, edit, retire and delete partners, locations, screens/websites and placements, manage
 * rate cards, pair players, and copy website embed snippets. Validation is done by the server (field-level messages shown here);
 * the form only guides.
 */
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Call = (path: string, method?: string, body?: unknown) => Promise<{ ok: boolean; data: Json }>;
type Kind = 'partners' | 'locations' | 'screens' | 'placements';
type Sel = { kind: Kind; id: string };
type Create = { kind: Kind; parentId?: string; parentName?: string; parentAdapter?: string };

const singular: Record<Kind, string> = { partners: 'partner', locations: 'location', screens: 'screen / website', placements: 'placement' };
const playerAdapters: string[] = ['android-tv-player', 'browser-signage-player'];
const partnerStatuses = ['applicant', 'onboarding', 'active', 'paused', 'offboarded'];
const zones = ['Europe/Madrid', 'Africa/Ceuta', 'Atlantic/Canary', 'Europe/London', 'Europe/Lisbon', 'Europe/Paris', 'Europe/Berlin', 'UTC'];
const adapterLabels: Record<AdapterKind, string> = { 'website-tag': 'Website tag (embed script)', 'android-tv-player': 'Android TV player', 'browser-signage-player': 'Browser signage player', 'led-controller': 'LED controller (vendor-specific)', 'manual-ops': 'Manual operations (no automation)' };
const pretty = (s: string) => s.replaceAll('_', ' ');

/* ---------------- small form kit ---------------- */
function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return <div className={`mn-field${error ? ' has-error' : ''}`}><label htmlFor={id}>{label}</label>{children}{hint && <p className="mn-hint">{hint}</p>}{error && <p className="mn-error" role="alert">{error}</p>}</div>;
}
const errFor = (errors: Record<string, string>, name: string) => errors[name] ?? Object.entries(errors).find(([k]) => k.startsWith(`${name}.`))?.[1];

function Errors({ errors }: { errors: Record<string, string> }) {
  const entries = Object.entries(errors);
  if (entries.length === 0) return null;
  return <div className="mn-callout" role="alert"><strong>Please fix:</strong><ul>{entries.map(([k, v]) => <li key={k}>{k === 'form' ? '' : `${k}: `}{v}</li>)}</ul></div>;
}

type Policy = 'any' | 'only' | 'never';
function CategoryPolicy({ allowed, restricted, onChange }: { allowed: string[]; restricted: string[]; onChange: (a: string[], r: string[]) => void }) {
  const value = (k: string): Policy => (restricted.includes(k) ? 'never' : allowed.includes(k) ? 'only' : 'any');
  const set = (k: string, p: Policy) => onChange(adCategories.filter((c) => (c === k ? p === 'only' : allowed.includes(c))), adCategories.filter((c) => (c === k ? p === 'never' : restricted.includes(c))));
  return (
    <fieldset className="mn-fieldset"><legend>Advertising categories</legend>
      <p className="mn-hint">Any = default · Only = allow-list (when anything is “Only”, every other category is excluded) · Never = always blocked. The partner can also change this, and pause the placement, from their portal.</p>
      <div className="mn-policy">{adCategories.map((k) => (
        <div key={k} className="mn-field"><label htmlFor={`cat-${k}`}>{categoryLabels[k].en}</label>
          <select id={`cat-${k}`} value={value(k)} onChange={(e) => set(k, e.target.value as Policy)}><option value="any">Any</option><option value="only">Only</option><option value="never">Never</option></select></div>))}</div>
    </fieldset>
  );
}

type Window = { start: string; end: string; days?: number[] };
const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function HoursEditor({ value, onChange }: { value: Window[]; onChange: (w: Window[]) => void }) {
  const upd = (i: number, patch: Partial<Window>) => onChange(value.map((w, j) => (j === i ? { ...w, ...patch } : w)));
  return (
    <fieldset className="mn-fieldset"><legend>Opening hours (when ads may be shown)</legend>
      {value.length === 0 && <p className="mn-hint">No window = any time.</p>}
      {value.map((w, i) => (
        <div key={i} className="mn-inline">
          <label>From <input type="time" value={w.start} onChange={(e) => upd(i, { start: e.target.value })} /></label>
          <label>To <input type="time" value={w.end} onChange={(e) => upd(i, { end: e.target.value })} /></label>
          <span role="group" aria-label="Days (none selected = every day)">{dayNames.map((d, n) => <label key={d} className="mn-chip"><input type="checkbox" checked={w.days?.includes(n) ?? false} onChange={(e) => upd(i, { days: e.target.checked ? [...(w.days ?? []), n].sort() : (w.days ?? []).filter((x) => x !== n) })} /> {d}</label>)}</span>
          <button type="button" className="mn-link" onClick={() => onChange(value.filter((_, j) => j !== i))}>Remove</button>
        </div>))}
      <button type="button" className="mn-btn mn-btn-small mn-btn-ghost" onClick={() => onChange([...value, { start: '09:00', end: '21:00' }])}>Add window</button>
    </fieldset>
  );
}

/* ---------------- forms per kind ---------------- */
type FormProps = { initial: Json; mode: 'create' | 'edit'; errors: Record<string, string>; ctx: Json; onSubmit: (body: Json) => void; busy: boolean };

function PartnerForm({ initial, mode, errors, onSubmit, busy }: FormProps) {
  const [v, setV] = useState({ name: initial.name ?? '', industry: initial.industry ?? 'hotel', country: initial.country ?? 'ES', cities: (initial.cities ?? ['Ceuta']).join(', '), contractRef: initial.contractRef ?? '', status: initial.status ?? 'onboarding' });
  const submit = (e: React.FormEvent) => { e.preventDefault(); onSubmit({ name: v.name, industry: v.industry, country: v.country, cities: v.cities.split(',').map((c: string) => c.trim()).filter(Boolean), contractRef: v.contractRef || undefined, ...(mode === 'edit' ? { status: v.status } : {}) }); };
  return (
    <form onSubmit={submit} className="mn-form"><Errors errors={errors} />
      <div className="mn-grid-form">
        <Field id="p-name" label="Name" error={errFor(errors, 'name')}><input id="p-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required /></Field>
        <Field id="p-ind" label="Type of business" error={errFor(errors, 'industry')}><select id="p-ind" value={v.industry} onChange={(e) => setV({ ...v, industry: e.target.value })}>{partnerIndustries.map((k) => <option key={k} value={k}>{pretty(k)}</option>)}</select></Field>
        <Field id="p-country" label="Country" error={errFor(errors, 'country')}><input id="p-country" value={v.country} onChange={(e) => setV({ ...v, country: e.target.value })} /></Field>
        <Field id="p-cities" label="Cities (comma separated)" error={errFor(errors, 'cities')}><input id="p-cities" value={v.cities} onChange={(e) => setV({ ...v, cities: e.target.value })} /></Field>
        <Field id="p-ref" label="Agreement / contract reference" error={errFor(errors, 'contractRef')} hint="Where the signed agreement is filed. Nothing goes live without one."><input id="p-ref" value={v.contractRef} onChange={(e) => setV({ ...v, contractRef: e.target.value })} /></Field>
        {mode === 'edit' && <Field id="p-status" label="Status" error={errFor(errors, 'status')}><select id="p-status" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })}>{partnerStatuses.map((s) => <option key={s}>{s}</option>)}</select></Field>}
      </div>
      <button className="mn-btn mn-btn-small" disabled={busy}>{mode === 'create' ? 'Create partner' : 'Save changes'}</button>
    </form>
  );
}

function LocationForm({ initial, mode, errors, ctx, onSubmit, busy }: FormProps) {
  const [v, setV] = useState({ name: initial.name ?? '', country: initial.country ?? ctx.partnerCountry ?? 'ES', city: initial.city ?? '', timeZone: initial.timeZone ?? 'Europe/Madrid', status: initial.status ?? 'planned', ownerPermission: Boolean(initial.ownerPermission), regulatoryPermission: initial.regulatoryPermission ?? 'pending', permitRef: initial.permitRef ?? '' });
  const submit = (e: React.FormEvent) => { e.preventDefault(); onSubmit({ ...v, permitRef: v.permitRef || undefined, ...(mode === 'create' ? { partnerId: ctx.parentId } : {}) }); };
  return (
    <form onSubmit={submit} className="mn-form"><Errors errors={errors} />
      <div className="mn-grid-form">
        <Field id="l-name" label="Name" error={errFor(errors, 'name')}><input id="l-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required /></Field>
        <Field id="l-city" label="City" error={errFor(errors, 'city')}><input id="l-city" value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} required /></Field>
        <Field id="l-country" label="Country" error={errFor(errors, 'country')}><input id="l-country" value={v.country} onChange={(e) => setV({ ...v, country: e.target.value })} /></Field>
        <Field id="l-tz" label="Time zone" error={errFor(errors, 'timeZone')} hint="Used for opening hours and displayed times."><input id="l-tz" list="zones" value={v.timeZone} onChange={(e) => setV({ ...v, timeZone: e.target.value })} /><datalist id="zones">{zones.map((z) => <option key={z} value={z} />)}</datalist></Field>
        <Field id="l-status" label="Status" error={errFor(errors, 'status')}><select id="l-status" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })}>{availabilityStatuses.map((s) => <option key={s} value={s}>{pretty(s)}</option>)}</select></Field>
        <Field id="l-reg" label="Regulatory permission" error={errFor(errors, 'regulatoryPermission')} hint="“Pending” blocks activation. Use “not required” only for private premises."><select id="l-reg" value={v.regulatoryPermission} onChange={(e) => setV({ ...v, regulatoryPermission: e.target.value })}><option value="pending">pending</option><option value="granted">granted</option><option value="not_required">not required</option></select></Field>
        <Field id="l-permit" label="Permit reference" error={errFor(errors, 'permitRef')}><input id="l-permit" value={v.permitRef} onChange={(e) => setV({ ...v, permitRef: e.target.value })} /></Field>
        <label className="mn-check mn-span2"><input type="checkbox" checked={v.ownerPermission} onChange={(e) => setV({ ...v, ownerPermission: e.target.checked })} /> <span>The property owner has given written permission to show advertising here.</span></label>
      </div>
      <button className="mn-btn mn-btn-small" disabled={busy}>{mode === 'create' ? 'Create location' : 'Save changes'}</button>
    </form>
  );
}

function ScreenForm({ initial, mode, errors, ctx, onSubmit, busy }: FormProps) {
  const [v, setV] = useState({ kind: initial.kind ?? 'screen', name: initial.name ?? '', adapter: initial.adapter ?? 'browser-signage-player', status: initial.status ?? 'planned', width: initial.width ? String(initial.width) : '', height: initial.height ? String(initial.height) : '', domain: initial.domain ?? '' });
  const isWeb = v.kind === 'website';
  const setKind = (kind: string) => setV({ ...v, kind, adapter: kind === 'website' ? 'website-tag' : v.adapter === 'website-tag' ? 'browser-signage-player' : v.adapter });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = (s: string) => (s.trim() === '' ? undefined : Number(s));
    onSubmit({ name: v.name, adapter: v.adapter, status: v.status, ...(isWeb ? { domain: v.domain } : { width: num(v.width), height: num(v.height) }), ...(mode === 'create' ? { kind: v.kind, locationId: ctx.parentId } : {}) });
  };
  const adapters = adapterKinds.filter((a) => (a === 'website-tag') === isWeb);
  return (
    <form onSubmit={submit} className="mn-form"><Errors errors={errors} />
      <div className="mn-grid-form">
        {mode === 'create' && <fieldset className="mn-fieldset mn-span2"><legend>What is it?</legend>
          <label className="mn-check mn-chip"><input type="radio" name="kind" checked={!isWeb} onChange={() => setKind('screen')} /> A physical screen</label>
          <label className="mn-check mn-chip"><input type="radio" name="kind" checked={isWeb} onChange={() => setKind('website')} /> A website</label></fieldset>}
        <Field id="s-name" label="Name" error={errFor(errors, 'name')}><input id="s-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required /></Field>
        <Field id="s-adapter" label="Delivery adapter" error={errFor(errors, 'adapter')} hint="How content reaches it. Not all hardware supports the same protocol."><select id="s-adapter" value={v.adapter} onChange={(e) => setV({ ...v, adapter: e.target.value })}>{adapters.map((a) => <option key={a} value={a}>{adapterLabels[a]}</option>)}</select></Field>
        {isWeb ? <Field id="s-domain" label="Registered domain" error={errFor(errors, 'domain')} hint="Bare domain, e.g. example.com. Only this domain (and its www. form) can request or measure ads. Subdomains need their own website entry."><input id="s-domain" value={v.domain} onChange={(e) => setV({ ...v, domain: e.target.value })} placeholder="example.com" required /></Field>
          : <>
            <Field id="s-w" label="Native width (px)" error={errFor(errors, 'width')}><input id="s-w" type="number" min="1" value={v.width} onChange={(e) => setV({ ...v, width: e.target.value })} /></Field>
            <Field id="s-h" label="Native height (px)" error={errFor(errors, 'height')}><input id="s-h" type="number" min="1" value={v.height} onChange={(e) => setV({ ...v, height: e.target.value })} /></Field></>}
        <Field id="s-status" label="Status" error={errFor(errors, 'status')}><select id="s-status" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })}>{availabilityStatuses.map((s) => <option key={s} value={s}>{pretty(s)}</option>)}</select></Field>
      </div>
      <button className="mn-btn mn-btn-small" disabled={busy}>{mode === 'create' ? 'Create' : 'Save changes'}</button>
    </form>
  );
}

function PlacementForm({ initial, mode, errors, ctx, onSubmit, busy }: FormProps) {
  const isWeb = ctx.parentAdapter === 'website-tag' || ctx.screenKind === 'website';
  const channelOptions = channels.filter((c) => (c.key === 'websites') === isWeb);
  const [v, setV] = useState({
    channelKey: initial.channelKey ?? channelOptions[0]?.key ?? 'hotel-tv', name: initial.name ?? '', status: initial.status ?? 'planned',
    maxConcurrentCampaigns: String(initial.maxConcurrentCampaigns ?? 1), loopSeconds: String(initial.loopSeconds ?? 60), timeZone: initial.timeZone ?? '', audience: initial.estimatedWeeklyAudience == null ? '' : String(initial.estimatedWeeklyAudience),
    hours: (initial.hours ?? []) as Window[], allowed: (initial.allowedCategories ?? []) as string[], restricted: (initial.restrictedCategories ?? []) as string[],
    measurement: initial.measurement ?? (isWeb ? { proofOfPlay: false, impressions: true, clicks: true } : { proofOfPlay: true, impressions: false, clicks: false }),
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name: v.name, status: v.status, maxConcurrentCampaigns: Number(v.maxConcurrentCampaigns), loopSeconds: Number(v.loopSeconds), ...(v.timeZone ? { timeZone: v.timeZone } : {}),
      hours: v.hours, allowedCategories: v.allowed, restrictedCategories: v.restricted, measurement: v.measurement, ...(v.audience.trim() === '' ? {} : { estimatedWeeklyAudience: Number(v.audience) }),
      ...(mode === 'create' ? { channelKey: v.channelKey, screenId: ctx.parentId } : {}),
    });
  };
  const m = v.measurement as { proofOfPlay: boolean; impressions: boolean; clicks: boolean };
  return (
    <form onSubmit={submit} className="mn-form"><Errors errors={errors} />
      <div className="mn-grid-form">
        {mode === 'create' && <Field id="pl-ch" label="Channel" error={errFor(errors, 'channelKey')}><select id="pl-ch" value={v.channelKey} onChange={(e) => setV({ ...v, channelKey: e.target.value })}>{channelOptions.map((c) => <option key={c.key} value={c.key}>{c.name.en}</option>)}</select></Field>}
        <Field id="pl-name" label="Name" error={errFor(errors, 'name')}><input id="pl-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required /></Field>
        <Field id="pl-status" label="Status" error={errFor(errors, 'status')}><select id="pl-status" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })}>{availabilityStatuses.map((s) => <option key={s} value={s}>{pretty(s)}</option>)}</select></Field>
        <Field id="pl-cap" label="Max concurrent campaigns" error={errFor(errors, 'maxConcurrentCampaigns')} hint="How many advertisers may rotate on this placement at once."><input id="pl-cap" type="number" min="1" value={v.maxConcurrentCampaigns} onChange={(e) => setV({ ...v, maxConcurrentCampaigns: e.target.value })} /></Field>
        <Field id="pl-loop" label="Loop length (seconds)" error={errFor(errors, 'loopSeconds')} hint="Still images stay up for their share of this loop (5–30 s)."><input id="pl-loop" type="number" min="5" value={v.loopSeconds} onChange={(e) => setV({ ...v, loopSeconds: e.target.value })} /></Field>
        <Field id="pl-tz" label="Time zone" error={errFor(errors, 'timeZone')} hint={mode === 'create' ? 'Blank = the location’s time zone.' : undefined}><input id="pl-tz" list="zones" value={v.timeZone} onChange={(e) => setV({ ...v, timeZone: e.target.value })} /><datalist id="zones">{zones.map((z) => <option key={z} value={z} />)}</datalist></Field>
        <Field id="pl-aud" label="Estimated weekly audience (planning figure)" error={errFor(errors, 'estimatedWeeklyAudience')} hint="An estimate only — never reported as measured."><input id="pl-aud" type="number" min="0" value={v.audience} onChange={(e) => setV({ ...v, audience: e.target.value })} /></Field>
        <fieldset className="mn-fieldset"><legend>What this hardware can really report</legend>
          <label className="mn-check"><input type="checkbox" checked={m.proofOfPlay} disabled={isWeb} onChange={(e) => setV({ ...v, measurement: { ...m, proofOfPlay: e.target.checked } })} /> <span>Verified playbacks (proof-of-play)</span></label>
          <label className="mn-check"><input type="checkbox" checked={m.impressions} disabled={!isWeb} onChange={(e) => setV({ ...v, measurement: { ...m, impressions: e.target.checked } })} /> <span>Measured impressions (websites)</span></label>
          <label className="mn-check"><input type="checkbox" checked={m.clicks} disabled={!isWeb} onChange={(e) => setV({ ...v, measurement: { ...m, clicks: e.target.checked } })} /> <span>Clicks (websites)</span></label>
          {errFor(errors, 'measurement') && <p className="mn-error" role="alert">{errFor(errors, 'measurement')}</p>}</fieldset>
      </div>
      <HoursEditor value={v.hours} onChange={(hours) => setV({ ...v, hours })} />
      <CategoryPolicy allowed={v.allowed} restricted={v.restricted} onChange={(allowed, restricted) => setV({ ...v, allowed, restricted })} />
      {errFor(errors, 'restrictedCategories') && <p className="mn-error" role="alert">{errFor(errors, 'restrictedCategories')}</p>}
      <button className="mn-btn mn-btn-small" disabled={busy}>{mode === 'create' ? 'Create placement' : 'Save changes'}</button>
    </form>
  );
}

const forms: Record<Kind, (p: FormProps) => React.ReactElement> = { partners: PartnerForm, locations: LocationForm, screens: ScreenForm, placements: PlacementForm };

/* ---------------- rate cards ---------------- */
function RateCards({ call, placementId, cards, onChanged }: { call: Call; placementId: string; cards: Json[]; onChanged: () => void }) {
  const [editing, setEditing] = useState<Json | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const blank = { model: 'weekly', currency: 'EUR', amount: '', share: '', label: '' };
  const [v, setV] = useState(blank);
  const startEdit = (c: Json) => { setEditing(c); setV({ model: c.model, currency: c.currency, amount: (c.amountCents / 100).toFixed(2), share: c.partnerSharePct == null ? '' : String(c.partnerSharePct), label: c.label ?? '' }); };
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const body = { model: v.model, currency: v.currency.toUpperCase(), amountCents: Math.round(parseFloat(v.amount || '0') * 100), ...(v.share.trim() === '' ? {} : { partnerSharePct: Number(v.share) }), ...(v.label ? { label: v.label } : {}) };
    const r = editing ? await call(`rate-cards/${editing.id}`, 'PATCH', body) : await call('rate-cards', 'POST', { ...body, placementId });
    if (r.ok) { setErrors({}); setEditing(null); setV(blank); onChanged(); } else setErrors(r.data.fields ?? { form: r.data.error ?? 'Could not save' });
  }
  async function remove(c: Json) { if (window.confirm(`Delete this ${pretty(c.model)} rate card? Quotations already issued keep their own copy of the amounts.`)) { await call(`rate-cards/${c.id}`, 'DELETE'); onChanged(); } }
  return (
    <section aria-labelledby="rc-h"><h3 id="rc-h">Rate cards</h3>
      <p className="mn-hint">Pricing and revenue shares are data, set here — never in code. No card = every request for this placement becomes a quotation request.</p>
      {cards.length > 0 && <table className="mn-table"><thead><tr><th>Model</th><th>Amount</th><th>Partner share</th><th>Label</th><th /></tr></thead>
        <tbody>{cards.map((c) => <tr key={c.id}><td>{commercialModelLabels[c.model as keyof typeof commercialModelLabels]?.en ?? c.model}</td><td>{(c.amountCents / 100).toFixed(2)} {c.currency}</td><td>{c.partnerSharePct == null ? '—' : `${c.partnerSharePct}%`}</td><td>{c.label ?? ''}</td>
          <td><button className="mn-link" onClick={() => startEdit(c)}>Edit</button> <button className="mn-link" onClick={() => remove(c)}>Delete</button></td></tr>)}</tbody></table>}
      <form onSubmit={save} className="mn-form mn-form-inline"><Errors errors={errors} />
        <Field id="rc-model" label="Model"><select id="rc-model" value={v.model} onChange={(e) => setV({ ...v, model: e.target.value })}>{commercialModels.map((m) => <option key={m} value={m}>{commercialModelLabels[m].en}</option>)}</select></Field>
        <Field id="rc-amount" label="Amount (per unit)" error={errFor(errors, 'amountCents')} hint="Per day/week/month/campaign, or per 1,000 / per playback for those models."><input id="rc-amount" inputMode="decimal" value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} required /></Field>
        <Field id="rc-cur" label="Currency" error={errFor(errors, 'currency')}><input id="rc-cur" maxLength={3} value={v.currency} onChange={(e) => setV({ ...v, currency: e.target.value })} /></Field>
        <Field id="rc-share" label="Partner share %" error={errFor(errors, 'partnerSharePct')}><input id="rc-share" inputMode="decimal" value={v.share} onChange={(e) => setV({ ...v, share: e.target.value })} /></Field>
        <Field id="rc-label" label="Label"><input id="rc-label" value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} /></Field>
        <button className="mn-btn mn-btn-small">{editing ? 'Update rate card' : 'Add rate card'}</button>
        {editing && <button type="button" className="mn-link" onClick={() => { setEditing(null); setV(blank); }}>Cancel edit</button>}
      </form>
    </section>
  );
}

/* ---------------- pairing & embed ---------------- */
function PairPanel({ call, screen }: { call: Call; screen: Json }) {
  const [pairing, setPairing] = useState<string | null>(null);
  async function pair() {
    if (!window.confirm(`Pair "${screen.name}"? This issues NEW credentials and immediately disconnects any player already paired to this screen.`)) return;
    const r = await call(`inventory/screens/${screen.id}/credentials`, 'POST', {});
    if (r.ok) setPairing(`${window.location.origin}/media-network-player/index.html#token=${encodeURIComponent(r.data.deviceToken)}&key=${encodeURIComponent(r.data.manifestKey)}`);
  }
  return (
    <section aria-labelledby="pair-h"><h3 id="pair-h">Player</h3>
      <p>{screen.paired ? 'A player is paired' : 'No player paired yet'}{screen.lastSeenAt ? ` · last seen ${screen.lastSeenAt}` : ''}.</p>
      <button type="button" className="mn-btn mn-btn-small mn-btn-ghost" onClick={pair}>{screen.paired ? 'Re-pair (replaces credentials)' : 'Pair screen'}</button>
      {pairing && (
        <div className="mn-detail" role="region" aria-label="Pairing link">
          <p>Open this link on the screen (or scan the code) <strong>once</strong>. The credentials are in the part after “#”, which is never sent to a server. They are shown only now.</p>
          <div style={{ background: '#fff', padding: 12, display: 'inline-block', borderRadius: 8 }}><QRCodeSVG value={pairing} size={180} /></div>
          <pre>{pairing}</pre>
          {screen.adapter === 'android-tv-player' && <p className="mn-hint">Android TV app: <code>adb shell am start -a android.intent.action.VIEW -d &quot;mnplayer://pair?token=…&amp;key=…&quot;</code></p>}
          <button className="mn-btn mn-btn-small mn-btn-ghost" onClick={() => setPairing(null)}>Done — hide credentials</button>
        </div>)}
    </section>
  );
}

function EmbedSnippet({ placementId }: { placementId: string }) {
  const code = `<div data-mn-placement="${placementId}"></div>\n<script async src="${typeof window === 'undefined' ? '' : window.location.origin}/embed/v1.js"></script>`;
  return (<section aria-labelledby="emb-h"><h3 id="emb-h">Embed code for the publisher</h3><pre>{code}</pre>
    <button type="button" className="mn-btn mn-btn-small mn-btn-ghost" onClick={() => void navigator.clipboard?.writeText(code)}>Copy</button></section>);
}

/* ---------------- panels ---------------- */
function Panel({ call, sel, onChanged, onSelect, onCreate, onDeleted }: { call: Call; sel: Sel; onChanged: () => void; onSelect: (s: Sel | null) => void; onCreate: (c: Create) => void; onDeleted: () => void }) {
  const [view, setView] = useState<Json | null>(null);
  const [screenView, setScreenView] = useState<Json | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const load = useCallback(async () => {
    const r = await call(`inventory/${sel.kind}/${sel.id}`);
    setView(r.ok ? r.data : null);
    if (r.ok && sel.kind === 'placements') { const s = await call(`inventory/screens/${r.data.record.screenId}`); setScreenView(s.ok ? s.data : null); } else setScreenView(null);
  }, [call, sel.kind, sel.id]);
  useEffect(() => { const t = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(t); }, [load]);
  if (!view) return <p className="mn-hint">Loading…</p>;
  const rec = view.record as Json;
  const Form = forms[sel.kind];

  async function save(body: Json) {
    setBusy(true); setNote('');
    const r = await call(`inventory/${sel.kind}/${sel.id}`, 'PATCH', body);
    setBusy(false);
    if (r.ok) { setErrors({}); setNote('Saved.'); onChanged(); await load(); } else setErrors(r.data.fields ?? { form: r.data.error });
  }
  async function remove() {
    if (!window.confirm(`Delete this ${singular[sel.kind]}? This cannot be undone.`)) return;
    const r = await call(`inventory/${sel.kind}/${sel.id}`, 'DELETE');
    if (r.ok) onDeleted(); else setNote(r.data.detail ?? 'Could not delete.');
  }
  const childKind: Partial<Record<Kind, Kind>> = { partners: 'locations', locations: 'screens', screens: 'placements' };
  const ctx = { parentAdapter: undefined, screenKind: sel.kind === 'placements' ? screenView?.record?.kind : undefined };

  return (
    <div className="mn-detail">
      <h2>{rec.name} <small className="mn-hint">({singular[sel.kind]} · {rec.id})</small></h2>
      {sel.kind === 'placements' && (
        <div className={`mn-callout${(view.blockers as string[]).length ? '' : ' mn-ready'}`} role="status">
          {(view.blockers as string[]).length === 0 ? <strong>Ready: this placement can take campaigns.</strong> : <><strong>Cannot take live campaigns yet:</strong><ul>{(view.blockers as string[]).map((b) => <li key={b}>{b}</li>)}</ul></>}
          {rec.partnerHold && <p>The partner has paused this placement from their portal.</p>}
        </div>)}
      <Form key={`${sel.id}-${rec.updatedAt}`} initial={rec} mode="edit" errors={errors} ctx={ctx} onSubmit={save} busy={busy} />
      <div aria-live="polite">{note && <p className={note === 'Saved.' ? 'mn-success' : 'mn-error'}>{note}</p>}</div>

      {sel.kind === 'screens' && playerAdapters.includes(rec.adapter) && <PairPanel call={call} screen={rec} />}
      {sel.kind === 'placements' && <RateCards call={call} placementId={sel.id} cards={view.rateCards as Json[]} onChanged={load} />}
      {sel.kind === 'placements' && screenView?.record?.kind === 'website' && <EmbedSnippet placementId={sel.id} />}

      <div className="mn-actions">
        {childKind[sel.kind] && <button type="button" className="mn-btn mn-btn-small" onClick={() => onCreate({ kind: childKind[sel.kind]!, parentId: sel.id, parentName: rec.name, parentAdapter: rec.adapter })}>Add {singular[childKind[sel.kind]!]}</button>}
        <button type="button" className="mn-btn mn-btn-small mn-btn-danger" onClick={remove}>Delete</button>
        <button type="button" className="mn-link" onClick={() => onSelect(null)}>Close</button>
      </div>
      {(view.dependents as string[]).length > 0 && <p className="mn-hint">Cannot be deleted while it has {(view.dependents as string[]).join(', ')}. To take it out of use, set its status to “disabled”.</p>}
    </div>
  );
}

function CreatePanel({ call, create, onCreated, onCancel }: { call: Call; create: Create; onCreated: (s: Sel) => void; onCancel: () => void }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const Form = forms[create.kind];
  async function submit(body: Json) {
    setBusy(true);
    const r = await call(`inventory/${create.kind}`, 'POST', body);
    setBusy(false);
    if (r.ok) onCreated({ kind: create.kind, id: r.data.id }); else setErrors(r.data.fields ?? { form: r.data.error ?? 'Could not create' });
  }
  return (
    <div className="mn-detail">
      <h2>Add {singular[create.kind]}{create.parentName ? <small className="mn-hint"> to {create.parentName}</small> : null}</h2>
      <Form initial={{}} mode="create" errors={errors} ctx={{ parentId: create.parentId, parentAdapter: create.parentAdapter }} onSubmit={submit} busy={busy} />
      <button type="button" className="mn-link" onClick={onCancel}>Cancel</button>
    </div>
  );
}

/* ---------------- tree + shell ---------------- */
type TreeNode = { level: string; id: string; name: string; status?: string; demo?: boolean; adapter?: string; children: TreeNode[] };
const selectable = new Set(['partner', 'location', 'screen', 'placement']);
const kindOf: Record<string, Kind> = { partner: 'partners', location: 'locations', screen: 'screens', placement: 'placements' };

function Node({ node, sel, onPick }: { node: TreeNode; sel: Sel | null; onPick: (n: TreeNode) => void }) {
  const can = selectable.has(node.level);
  const isSel = sel?.id === node.id;
  return (
    <li>
      {can ? <button type="button" className={`mn-node${isSel ? ' on' : ''}`} aria-current={isSel ? 'true' : undefined} onClick={() => onPick(node)}>
        <span className="mn-lvl">{node.level}</span> {node.name}{node.demo ? ' · DEMO' : ''}{node.status && <em className={`mn-badge mn-badge-${node.status}`}>{pretty(node.status)}</em>}</button>
        : <span><span className="mn-lvl">{node.level}</span> {node.name}</span>}
      {node.children.length > 0 && <ul>{node.children.map((c) => <Node key={c.id} node={c} sel={sel} onPick={onPick} />)}</ul>}
    </li>
  );
}

export function InventoryManager({ call }: { call: Call }) {
  const [tree, setTree] = useState<TreeNode | null>(null);
  const [sel, setSel] = useState<Sel | null>(null);
  const [create, setCreate] = useState<Create | null>(null);
  const reload = useCallback(async () => { const r = await call('inventory/tree'); if (r.ok) setTree(r.data.tree); }, [call]);
  useEffect(() => { const t = window.setTimeout(() => void reload(), 0); return () => window.clearTimeout(t); }, [reload]);
  const pick = (n: TreeNode) => { setCreate(null); setSel({ kind: kindOf[n.level], id: n.id }); };
  const empty = useMemo(() => tree !== null && tree.children.length === 0, [tree]);
  async function seed() { await call('demo/seed', 'POST', {}); await reload(); }
  return (
    <div className="mn-inv">
      <div>
        <p className="mn-callout">Hierarchy: Network → Country → City → <b>Partner</b> → <b>Location</b> → <b>Screen / website</b> → <b>Placement</b>. Nothing starts live: new records are “planned”, with no permission recorded. Items marked DEMO are demonstration data.</p>
        <div className="mn-actions">
          <button type="button" className="mn-btn mn-btn-small" onClick={() => { setSel(null); setCreate({ kind: 'partners' }); }}>Add partner</button>
          <button type="button" className="mn-btn mn-btn-small mn-btn-ghost" onClick={seed}>Seed demonstration inventory (non-production only)</button>
        </div>
        {tree ? <ul className="mn-tree"><Node node={tree} sel={sel} onPick={pick} /></ul> : <p className="mn-hint">Loading…</p>}
        {empty && <p className="mn-hint">Nothing here yet — add the first partner.</p>}
      </div>
      <div>
        {create ? <CreatePanel call={call} create={create} onCancel={() => setCreate(null)} onCreated={(s) => { setCreate(null); setSel(s); void reload(); }} />
          : sel ? <Panel key={`${sel.kind}:${sel.id}`} call={call} sel={sel} onChanged={reload} onSelect={setSel} onCreate={(c) => { setSel(null); setCreate(c); }} onDeleted={() => { setSel(null); void reload(); }} />
            : <p className="mn-hint">Select an item to edit it, or add a partner to start.</p>}
      </div>
    </div>
  );
}

