'use client';

import { useCallback, useEffect, useState } from 'react';
import { availabilityStatuses } from '@/lib/media-network/types';
import { InventoryManager } from './inventory-manager';
import { industryKeys } from '@/lib/media-network/types';

/**
 * Internal administration console (English only, not indexed). Credentials live ONLY in memory for the tab's lifetime:
 * a scoped API key plus the TOTP code for administrative roles. Every action is authorised again on the server.
 */
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const tabs = ['Channels', 'Campaigns', 'Partners', 'Inventory', 'Marketplace', 'Leads', 'Reports', 'Audit', 'Privacy'] as const;
type Tab = (typeof tabs)[number];

export function AdminConsole() {
  const [auth, setAuth] = useState<{ key: string; mfa: string } | null>(null);
  const [me, setMe] = useState<Json | null>(null);
  const [tab, setTab] = useState<Tab>('Channels');
  const [msg, setMsg] = useState('');

  const call = useCallback(async (path: string, method = 'GET', body?: unknown, creds = auth): Promise<{ ok: boolean; data: Json }> => {
    if (!creds) return { ok: false, data: {} };
    const r = await fetch(`/api/media-network/admin/${path}`, {
      method, headers: { Authorization: `Bearer ${creds.key}`, ...(creds.mfa ? { 'X-MFA-Code': creds.mfa } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) setMsg(`Error: ${data.error ?? r.status}${data.detail ? ` — ${data.detail}` : ''}`);
    else setMsg('');
    return { ok: r.ok, data };
  }, [auth]);

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const creds = { key: String(f.get('key')).trim(), mfa: String(f.get('mfa') ?? '').trim() };
    const r = await call('me', 'GET', undefined, creds);
    if (r.ok) { setAuth(creds); setMe(r.data); } else setMsg(`Sign-in failed (${r.data.error ?? 'error'}).`);
  }

  if (!auth || !me) {
    return (
      <form onSubmit={login} className="mn-form mn-admin-login">
        <h1>Media Network administration</h1>
        <p className="mn-hint">Sign in with your scoped API credential. Administrative roles also need the current 6-digit authenticator code.</p>
        <div className="mn-field"><label htmlFor="key">API credential</label><input id="key" name="key" type="password" autoComplete="off" required /></div>
        <div className="mn-field"><label htmlFor="mfa">Authenticator code</label><input id="mfa" name="mfa" inputMode="numeric" maxLength={6} autoComplete="one-time-code" /></div>
        <button className="mn-btn">Sign in</button>
        <div aria-live="polite">{msg && <p className="mn-error">{msg}</p>}</div>
      </form>
    );
  }

  return (
    <div className="mn-admin">
      <header className="mn-admin-head"><h1>Media Network administration</h1><span>{me.name} · {me.role}</span><button className="mn-link" onClick={() => { setAuth(null); setMe(null); }}>Sign out</button></header>
      <div role="tablist" aria-label="Sections" className="mn-tabs">
        {tabs.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => { setTab(t); setMsg(''); }}>{t}</button>)}
      </div>
      <div aria-live="polite">{msg && <p className="mn-error">{msg}</p>}</div>
      {tab === 'Channels' && <Channels call={call} />}
      {tab === 'Campaigns' && <Campaigns call={call} />}
      {tab === 'Partners' && <Partners call={call} />}
      {tab === 'Inventory' && <Inventory call={call} />}
      {tab === 'Marketplace' && <SandboxGovernance call={call}/>}
      {tab === 'Leads' && <Leads call={call} />}
      {tab === 'Reports' && <Reports call={call} />}
      {tab === 'Audit' && <Audit call={call} />}
      {tab === 'Privacy' && <Privacy call={call} />}
    </div>
  );
}

type Call = (path: string, method?: string, body?: unknown) => Promise<{ ok: boolean; data: Json }>;
function PackageEditor({call,groups,placements,reload}:{call:Call;groups:Json[];placements:Json[];reload:()=>Promise<void>}) {
  const [selected,setSelected]=useState(''),[preview,setPreview]=useState(''),[message,setMessage]=useState('');
  const current=groups.find(group=>group.id===selected);
  return <section><h3>Location packages</h3>
    <label>Package <select value={selected} onChange={e=>{setSelected(e.target.value);setPreview('');setMessage('');}}>
      <option value="">New package</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name.en}</option>)}</select></label>
    <form key={selected} onChange={()=>setPreview('')} onSubmit={async e=>{
      e.preventDefault();
      const f=new FormData(e.currentTarget), id=String(f.get('id'));
      const definition={version:f.get('version'),name:{en:f.get('en'),es:f.get('es')},enabled:f.has('enabled'),
        placementIds:f.getAll('placements'),factorBps:Number(f.get('factor'))};
      const fingerprint=JSON.stringify({id,definition});
      const simulate=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')!=='save';
      if(!simulate && preview!==fingerprint) return;
      const result=await call('v1/packages/'+encodeURIComponent(id),'POST',{expectedVersion:current?.version ?? null,definition,simulate});
      if(!result.ok){setMessage(String(result.data.error));return;}
      if(simulate){setPreview(fingerprint);setMessage('Base hourly reference before tax: '+result.data.referenceHourlyMinor+' minor units ('+result.data.currency+').');}
      else {await reload();setSelected(id);setPreview('');setMessage('Sandbox package version saved.');}
    }}>
      <label>Identifier <input name="id" required readOnly={!!current} defaultValue={selected} pattern="[A-Za-z0-9_-]{1,60}"/></label>
      <label>English name <input name="en" required defaultValue={current?.name.en}/></label>
      <label>Spanish name <input name="es" required defaultValue={current?.name.es}/></label>
      <label>New version <input name="version" required/></label>
      <label>Price multiplier in basis points <input name="factor" type="number" min="1" max="100000" defaultValue={current?.factorBps ?? 10000} required/></label>
      <fieldset><legend>Included placements</legend>{placements.map(p=><label key={p.id}><input type="checkbox" name="placements" value={p.id}
        defaultChecked={current?.placementIds.includes(p.id) ?? false}/>{p.name}</label>)}</fieldset>
      <label><input type="checkbox" name="enabled" defaultChecked={current?.enabled ?? false}/> Offer in sandbox</label>
      <button className="mn-btn" value="simulate">Simulate package</button> <button className="mn-btn" value="save" disabled={!preview}>Save version</button>
    </form><p role="status">{message}</p></section>;
}
function SandboxGovernance({call}:{call:Call}) {
  const [data,reload]=useLoad(call,'v1/marketplace');
  const [id,setId]=useState(''),[rate,setRate]=useState(''),[version,setVersion]=useState(''),[result,setResult]=useState(''),[sim,setSim]=useState(false);
  if(!data) return <p>Sandbox marketplace configuration requires a pricing administrator.</p>;
  const list=data.placements as Json[];
  const placement=list.find(p=>p.id===id);
  async function save(simulate:boolean) {
    if(!placement?.tariff) return;
    const tariff={...placement.tariff,hourlyMinor:Number(rate),version};
    const answer=await call('v1/placements/'+id+'/tariff','POST',{expectedVersion:placement.tariff.version,tariff,simulate});
    setResult(answer.ok?(simulate?'Simulated peak rates by demand tier (minor units): '+answer.data.example.map((v:Json)=>v.peakHourlyMinor).join(', '):'Sandbox tariff activated.'):String(answer.data.error));
    setSim(simulate && answer.ok);
    if(answer.ok && !simulate) await reload();
  }
  return <section><h2>MediaHQ · Sandbox pricing</h2>
    <label>Placement <select value={id} onChange={e=>{setId(e.target.value);setSim(false);setResult('');setRate(String(list.find(p=>p.id===e.target.value)?.tariff?.hourlyMinor ?? ''));}}><option value="">Select a placement</option>{list.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    {placement?.tariff && <fieldset><legend>{placement.tariff.version}</legend><label>New version <input value={version} onChange={e=>{setVersion(e.target.value);setSim(false);}}/></label>
    <label>Hourly rate in minor units <input type="number" min="1" value={rate} onChange={e=>{setRate(e.target.value);setSim(false);}}/></label>
    <button className="mn-btn" onClick={()=>save(true)}>Simulate</button> <button className="mn-btn" disabled={!sim} onClick={()=>save(false)}>Activate sandbox version</button></fieldset>}
    <PackageEditor call={call} placements={list} groups={data.packages} reload={reload}/>
    <p role="status">{result}</p><h3>Operational exceptions</h3><ul>{[...data.exceptions,...data.deadLetters].map((e:Json)=><li key={e.id}>{e.id} · {e.status ?? e.topic}</li>)}</ul>
    <h3>MediaInsights</h3>{data.observations.length===0?<p>No audience measurements have been supplied.</p>:<table className="mn-table"><thead><tr><th>Placement</th><th>Metric</th><th>Value</th><th>Source</th></tr></thead><tbody>{data.observations.map((o:Json)=><tr key={o.placementId+o.reference}><td>{o.placementId}</td><td>{o.metric} · {o.classification}</td><td>{o.value}</td><td>{o.source}</td></tr>)}</tbody></table>}
  </section>;
}
function useLoad(call: Call, path: string) {
  const [data, setData] = useState<Json | null>(null);
  const reload = useCallback(async () => { const r = await call(path); setData(r.ok ? r.data : null); }, [call, path]);
  useEffect(() => { const timer = window.setTimeout(() => void reload(), 0); return () => window.clearTimeout(timer); }, [reload]);
  return [data, reload] as const;
}

function Channels({ call }: { call: Call }) {
  const [data, reload] = useLoad(call, 'channels');
  const [message,setMessage]=useState('');
  if (!data) return <p>Loading…</p>;
  return (
    <><form className="mn-card" onSubmit={async e=>{
      e.preventDefault();const form=e.currentTarget,d=new FormData(form);
      const r=await call('v1/channels','POST',{key:'custom-'+d.get('slug'),name:{en:d.get('en'),es:d.get('es')},template:d.get('template'),
        sizes:[[Number(d.get('width')),Number(d.get('height'))]]});
      setMessage(r.ok?'Channel created with planned availability.':String(r.data.error));
      if(r.ok){form.reset();await reload();}
    }}><h3>Add a channel type</h3><label>Identifier <input name="slug" required pattern="[a-z0-9][a-z0-9-]{0,40}"/></label>
    <label>English name <input name="en" required/></label> <label>Spanish name <input name="es" required/></label>
    <label>Delivery template <select name="template">{data.channels.filter((c:Json)=>!c.key.startsWith('custom-')).map((c:Json)=><option key={c.key} value={c.key}>{c.name}</option>)}</select></label>
    <label>Width (px) <input name="width" type="number" min="1" max="8192" required/></label> <label>Height (px) <input name="height" type="number" min="1" max="8192" required/></label>
    <button className="mn-btn">Create channel</button><p role="status">{message}</p></form>
    <table className="mn-table"><caption>Channel availability</caption>
      <thead><tr><th>Channel</th><th>Phase</th><th>Status</th></tr></thead>
      <tbody>{data.channels.map((c: Json) => (
        <tr key={c.key}><th scope="row">{c.name}</th><td>{c.phase}</td>
          <td><select aria-label={`Status of ${c.name}`} value={c.status} onChange={async (e) => { await call(`channels/${c.key}`, 'PUT', { status: e.target.value }); void reload(); }}>
            {availabilityStatuses.map((s) => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}</select></td></tr>))}</tbody></table></>
  );
}

function Campaigns({ call }: { call: Call }) {
  const [data, reload] = useLoad(call, 'campaigns');
  const [open, setOpen] = useState<Json | null>(null);
  const show = async (id: string) => { const r = await call(`campaigns/${id}`); if (r.ok) setOpen(r.data); };
  const act = async (path: string, body?: unknown) => { await call(path, 'POST', body ?? {}); await reload(); if (open) await show(open.id); };
  if (!data) return <p>Loading…</p>;
  return (
    <div className="mn-two">
      <table className="mn-table"><thead><tr><th>Campaign</th><th>Status</th><th>Kind</th></tr></thead>
        <tbody>{data.campaigns.map((c: Json) => (
          <tr key={c.id}><th scope="row"><button className="mn-link" onClick={() => show(c.id)}>{c.summary.name ?? c.id}</button><br /><small>{c.summary.company}</small></th><td>{c.status}</td><td>{(c.kind ?? '').replace('_', ' ')}</td></tr>))}
          {data.campaigns.length === 0 && <tr><td colSpan={3}>No submitted campaigns.</td></tr>}</tbody></table>
      {open && (
        <div className="mn-detail">
          <h3>{open.summary.name}</h3>
          <p>{open.summary.company} · {open.status}{open.reviewNotes ? ` · ${open.reviewNotes}` : ''}</p>
          <p>Window (UTC): {open.startUtc} → {open.endUtc} ({open.timeZone})</p>
          <p>Estimate: {open.estimate.priced ? `${(open.estimate.totalCents / 100).toFixed(2)} ${open.estimate.currency} (indicative)` : `not priceable — ${open.estimate.reasons.join(' ')}`}</p>
          <p>Gates: quote accepted {String(open.quoteAccepted)} · payment verified {String(open.paymentVerified)}</p>
          <h4>Creatives</h4>
          <ul>{open.creatives.map((cr: Json) => (
            <li key={cr.id}><a href={cr.url} target="_blank" rel="noopener noreferrer">{cr.filename}</a> — scan {cr.scan}, review {cr.review}{cr.issues.length ? `, issues: ${cr.issues.join('; ')}` : ''}{' '}
              <button className="mn-link" onClick={() => act(`creatives/${cr.id}/moderate`, { decision: 'approved' })}>Approve</button>{' · '}
              <button className="mn-link" onClick={() => act(`creatives/${cr.id}/moderate`, { decision: 'rejected' })}>Reject</button></li>))}</ul>
          <div className="mn-actions">
            <button className="mn-btn mn-btn-small" onClick={() => act(`campaigns/${open.id}/review`, { decision: 'approve' })}>Approve campaign</button>
            <button className="mn-btn mn-btn-small mn-btn-ghost" onClick={() => act(`campaigns/${open.id}/review`, { decision: 'request_changes', notes: window.prompt('Notes for the advertiser') ?? '' })}>Request changes</button>
            <button className="mn-btn mn-btn-small mn-btn-ghost" onClick={() => act(`campaigns/${open.id}/review`, { decision: 'reject', notes: window.prompt('Reason') ?? '' })}>Reject</button>
            <button className="mn-btn mn-btn-small mn-btn-ghost" onClick={() => act(`campaigns/${open.id}/quote`, {})}>Create quote from rate cards</button>
            <button className="mn-btn mn-btn-small mn-btn-ghost" onClick={() => act(`campaigns/${open.id}/quote/send`)}>Send quote to advertiser (portal)</button>
            <button className="mn-btn mn-btn-small mn-btn-ghost" onClick={() => act(`campaigns/${open.id}/accept-quote`)}>Record quote accepted</button>
            <button className="mn-btn mn-btn-small mn-btn-ghost" onClick={() => act(`campaigns/${open.id}/verify-payment`, { reference: window.prompt('Payment reference') ?? '' })}>Record payment verified</button>
            <button className="mn-btn mn-btn-small mn-btn-danger" onClick={() => { const reason = window.prompt('Reason for emergency suspension'); if (reason) void act(`campaigns/${open.id}/suspend`, { reason }); }}>Emergency suspend</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Partners({ call }: { call: Call }) {
  const [data, reload] = useLoad(call, 'partners/applications');
  if (!data) return <p>Loading…</p>;
  return (
    <table className="mn-table"><thead><tr><th>Company</th><th>Industry</th><th>Status</th><th>Locations / screens</th><th>Decision</th></tr></thead>
      <tbody>{data.applications.map((a: Json) => (
        <tr key={a.id}><th scope="row">{a.data.company}<br /><small>{a.data.email}</small></th><td>{a.industry}</td><td>{a.status}</td><td>{a.data.locationCount} / {a.data.screenCount} · {a.files} files</td>
          <td>{(['in_review', 'approved', 'rejected'] as const).map((d) => <button key={d} className="mn-link" onClick={async () => { await call(`partners/applications/${a.id}/review`, 'POST', { decision: d }); void reload(); }}>{d.replace('_', ' ')}</button>)}</td></tr>))}
        {data.applications.length === 0 && <tr><td colSpan={5}>No verified applications yet.</td></tr>}</tbody></table>
  );
}

function Inventory({ call }: { call: Call }) {
  return <InventoryManager call={call} />;
}

function Leads({ call }: { call: Call }) {
  const [data, reload] = useLoad(call, 'leads');
  const [out, reloadOut] = useLoad(call, 'outreach');
  const [segment, setSegment] = useState('hotel');
  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const r = await call('leads', 'POST', { segment, organisation: f.get('organisation'), contactName: f.get('contactName') || undefined, email: f.get('email') || undefined, city: 'Ceuta', source: f.get('source') || 'manual', language: f.get('language'), contactPermission: f.get('permission'), channelPreference: 'any' });
    if (r.ok) { e.currentTarget.reset(); void reload(); }
  }
  return (
    <div>
      <form onSubmit={add} className="mn-form mn-form-inline">
        <div className="mn-field"><label htmlFor="seg">Segment</label><select id="seg" value={segment} onChange={(e) => setSegment(e.target.value)}>{industryKeys.map((k) => <option key={k}>{k}</option>)}</select></div>
        <div className="mn-field"><label htmlFor="org">Organisation</label><input id="org" name="organisation" required /></div>
        <div className="mn-field"><label htmlFor="cn">Contact</label><input id="cn" name="contactName" /></div>
        <div className="mn-field"><label htmlFor="em">Email</label><input id="em" name="email" type="email" /></div>
        <div className="mn-field"><label htmlFor="src">Source</label><input id="src" name="source" /></div>
        <div className="mn-field"><label htmlFor="lg">Language</label><select id="lg" name="language"><option value="es">Español</option><option value="en">English</option></select></div>
        <div className="mn-field"><label htmlFor="perm">Lawful basis for email</label><select id="perm" name="permission"><option value="none">None recorded</option><option value="opt_in">Opt-in consent</option><option value="inbound_request">They contacted us</option><option value="existing_customer">Existing customer</option></select></div>
        <button className="mn-btn mn-btn-small">Add lead</button>
      </form>
      <table className="mn-table"><thead><tr><th>Lead</th><th>Segment</th><th>Status</th><th>Email basis</th><th>Outreach</th></tr></thead>
        <tbody>{(data?.leads ?? []).map((l: Json) => (
          <tr key={l.id}><th scope="row">{l.organisation}<br /><small>{l.email ?? 'no email'}</small></th><td>{l.segment}</td><td>{l.status}</td><td>{l.contactPermission}</td>
            <td><button className="mn-link" onClick={async () => { await call(`leads/${l.id}/outreach`, 'POST', {}); void reloadOut(); }}>Draft from template</button></td></tr>))}</tbody></table>
      <h3>Outreach drafts — nothing is sent without review and approval</h3>
      <ul className="mn-outreach">{(out?.outreach ?? []).map((o: Json) => (
        <li key={o.id}><strong>{o.subject}</strong> <em>[{o.status}]</em>{o.blockedReason ? <span className="mn-error"> blocked: {o.blockedReason}</span> : null}
          <pre>{o.body}</pre>
          <button className="mn-link" onClick={async () => { await call(`outreach/${o.id}/approve`, 'POST', {}); void reloadOut(); }}>Approve</button>{' · '}
          <button className="mn-link" onClick={async () => { await call(`outreach/${o.id}/send`, 'POST', {}); void reloadOut(); void reload(); }}>Send (runs the compliance gate)</button></li>))}</ul>
    </div>
  );
}

function Reports({ call }: { call: Call }) {
  const [data] = useLoad(call, 'reports/summary');
  if (!data) return <p>Loading…</p>;
  const m = data.measurement;
  return (
    <div>
      <h3>Measurement — three separate tiers, never summed</h3>
      <dl className="mn-dl">
        {([['Estimated audience', m.estimatedAudience], ['Measured impressions', m.measuredImpressions], ['Clicks', m.clicks], ['Verified playbacks', m.verifiedPlaybacks]] as [string, Json][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v.value ?? '—'} <small>({v.kind})</small></dd></div>)}
      </dl>
      <h3>Campaigns by status</h3><pre>{JSON.stringify(data.campaigns, null, 2)}</pre>
      <h3>Devices</h3><ul>{data.devices.map((d: Json) => <li key={d.id}>{d.name} — {d.status}, last seen {d.lastSeenAt ?? 'never'}</li>)}</ul>
    </div>
  );
}

function Audit({ call }: { call: Call }) {
  const [data] = useLoad(call, 'audit?limit=100');
  if (!data) return <p>Loading…</p>;
  return (
    <div><p className={data.chain.ok ? 'mn-success' : 'mn-error'}>Hash chain: {data.chain.ok ? 'intact' : `BROKEN at #${data.chain.brokenAt}`}</p>
      <table className="mn-table"><thead><tr><th>#</th><th>When</th><th>Who</th><th>Action</th><th>Target</th></tr></thead>
        <tbody>{data.entries.map((e: Json) => <tr key={e.seq}><td>{e.seq}</td><td>{e.at}</td><td>{e.actor} ({e.role})</td><td>{e.action}</td><td>{e.target}</td></tr>)}</tbody></table></div>
  );
}

function Privacy({ call }: { call: Call }) {
  const [data, reload] = useLoad(call, 'privacy/requests');
  const [result, setResult] = useState('');
  async function run(kind: 'export' | 'erase', e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email'));
    if (kind === 'erase' && !window.confirm(`Erase all data held for ${email}? This cannot be undone.`)) return;
    const r = await call(`privacy/${kind}`, 'POST', { email });
    setResult(JSON.stringify(r.data, null, 2));
  }
  return (
    <div>
      <h3>Open data-subject requests (due within one month)</h3>
      <ul>{(data?.requests ?? []).map((r: Json) => <li key={r.id}>{r.kind} · {r.status} · due {r.dueBy.slice(0, 10)} · {r.email} {r.status !== 'completed' && <button className="mn-link" onClick={async () => { await call(`privacy/requests/${r.id}/complete`, 'POST', {}); void reload(); }}>Mark completed</button>}</li>)}</ul>
      <p className="mn-hint">Verify the requester’s identity before exporting or erasing.</p>
      <form onSubmit={(e) => run('export', e)} className="mn-form mn-form-inline"><div className="mn-field"><label htmlFor="pe">Email</label><input id="pe" name="email" type="email" required /></div><button className="mn-btn mn-btn-small mn-btn-ghost">Export subject data</button></form>
      <form onSubmit={(e) => run('erase', e)} className="mn-form mn-form-inline"><div className="mn-field"><label htmlFor="pd">Email</label><input id="pd" name="email" type="email" required /></div><button className="mn-btn mn-btn-small mn-btn-danger">Erase subject data</button></form>
      {result && <pre>{result}</pre>}
    </div>
  );
}
