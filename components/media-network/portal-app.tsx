'use client';

import { statusCopy } from '@/lib/media-network/status-copy';
import { localized, copyFor } from '@/lib/media-network/localize';
import { mediaLocale } from '@/lib/media-network/routes';
import { useCallback, useEffect, useRef, useState } from 'react';
import { adCategories } from '@/lib/media-network/catalog';
import { MarketplaceCheckout } from './marketplace-checkout';
import { categoryLabels } from '@/lib/media-network/labels';
import type { Lang } from '@/lib/media-network/routes';

type Dict = { en: string; es: string };
const D = (en: string, es: string): Dict => ({ en, es });
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const T = {
  title: D('Customer portal', 'Portal de clientes'),
  loginIntro: D('Sign in with the email address you used for your campaign request or partner application. We will send a one-time code — there is no password.', 'Acceda con el correo que usó en su solicitud de campaña o de socio. Le enviaremos un código de un solo uso: no hay contraseña.'),
  email: D('Email', 'Correo electrónico'), sendCode: D('Send code', 'Enviar código'), code: D('6-digit code', 'Código de 6 dígitos'), signIn: D('Sign in', 'Acceder'),
  codeSent: D('If that address has an account, a code is on its way. It expires in 15 minutes.', 'Si esa dirección tiene cuenta, le llegará un código. Caduca en 15 minutos.'),
  devMode: D('Development mode: no email service is configured, so the code is shown here:', 'Modo de desarrollo: no hay servicio de correo configurado, por lo que el código se muestra aquí:'),
  badCode: D('That code is not right or has expired.', 'Ese código no es correcto o ha caducado.'), tooMany: D('Too many attempts. Please wait a few minutes.', 'Demasiados intentos. Espere unos minutos.'),
  generic: D('Something went wrong. Please try again.', 'Algo ha salido mal. Inténtelo de nuevo.'),
  signedInAs: D('Signed in as', 'Sesión iniciada como'), signOut: D('Sign out', 'Cerrar sesión'),
  tabCampaigns: D('My campaigns', 'Mis campañas'), tabPartner: D('Partner:', 'Socio:'),
  noCampaigns: D('No campaigns yet.', 'Aún no hay campañas.'), newCampaign: D('Request a new campaign', 'Solicitar una nueva campaña'), open: D('Open', 'Abrir'), back: D('← All campaigns', '← Todas las campañas'),
  noAccount: D('This address has no campaigns or partner organisation yet.', 'Esta dirección aún no tiene campañas ni organización de socio.'),
  dates: D('Dates', 'Fechas'), channels: D('Channels', 'Canales'), placements: D('Where it runs', 'Dónde se emite'), noPlacements: D('Specific placements are assigned when your campaign is approved.', 'Los espacios concretos se asignan cuando se aprueba su campaña.'),
  next: D('What happens next', 'Qué ocurre ahora'),
  step: {
    awaiting_review: D('Our team is reviewing your campaign and creatives.', 'Nuestro equipo está revisando su campaña y sus creatividades.'),
    changes_requested: D('We need a change from you. Update your files if needed, then send it back for review.', 'Necesitamos un cambio por su parte. Actualice sus archivos si es necesario y vuelva a enviarla a revisión.'),
    rejected: D('This request was not accepted. See the note below, or contact us.', 'Esta solicitud no ha sido aceptada. Vea la nota o contacte con nosotros.'),
    preparing_quote: D('Your campaign is approved. We are preparing your quotation.', 'Su campaña está aprobada. Estamos preparando su presupuesto.'),
    review_quote: D('Your quotation is ready. Nothing is booked or charged until you accept it.', 'Su presupuesto está listo. No se reserva ni se cobra nada hasta que lo acepte.'),
    awaiting_payment: D('Quotation accepted. We will confirm once your payment arrives and is verified.', 'Presupuesto aceptado. Se lo confirmaremos cuando recibamos y verifiquemos su pago.'),
    awaiting_activation: D('Payment verified. Your campaign will go live on its start date once every check has passed.', 'Pago verificado. Su campaña se emitirá en la fecha de inicio cuando se hayan superado todas las comprobaciones.'),
    scheduled: D('Scheduled. It will start automatically.', 'Programada. Empezará automáticamente.'),
    live: D('Your campaign is live. It ends automatically on its end date.', 'Su campaña está en emisión. Termina automáticamente en la fecha de fin.'),
    paused: D('Paused. It is not being shown.', 'En pausa. No se está emitiendo.'),
    suspended: D('This campaign was suspended by SaaSolution. Please contact us.', 'SaaSolution ha suspendido esta campaña. Contacte con nosotros.'),
    ended: D('This campaign has ended.', 'Esta campaña ha terminado.'), cancelled: D('This campaign was cancelled.', 'Esta campaña se ha cancelado.'),
  } as Record<string, Dict>,
  reviewNote: D('Note from our team', 'Nota de nuestro equipo'),
  quote: D('Quotation', 'Presupuesto'), qDesc: D('Description', 'Descripción'), qQty: D('Qty', 'Cant.'), qUnit: D('Unit', 'Unidad'), qTotal: D('Total', 'Total'), valid: D('Valid until', 'Válido hasta'),
  accept: D('Accept quotation', 'Aceptar presupuesto'), decline: D('Decline', 'Rechazar'),
  confirmAccept: D('Accept this quotation? An invoice will be issued. Payment is arranged with us — nothing is charged online.', '¿Aceptar este presupuesto? Se emitirá una factura. El pago se acuerda con nosotros: no se cobra nada en línea.'),
  confirmDecline: D('Decline this quotation?', '¿Rechazar este presupuesto?'),
  pause: D('Pause campaign', 'Pausar campaña'), resume: D('Resume campaign', 'Reanudar campaña'), resubmit: D('Send back for review', 'Enviar de nuevo a revisión'),
  confirmPause: D('Pause this campaign? It stops being shown immediately and stays paused until you resume it. The end date does not move.', '¿Pausar esta campaña? Deja de emitirse de inmediato y sigue en pausa hasta que la reanude. La fecha de fin no cambia.'),
  creatives: D('Your creatives', 'Sus creatividades'), addFile: D('Add a file', 'Añadir un archivo'), remove: D('Remove', 'Quitar'),
  approved: D('approved', 'aprobada'), pending: D('awaiting approval', 'pendiente de aprobación'), rejected: D('not approved', 'no aprobada'), issues: D('Needs changes', 'Requiere cambios'),
  scanned: D('malware scan clean', 'análisis antimalware correcto'), scanPending: D('malware scan pending', 'análisis antimalware pendiente'),
  results: D('Results', 'Resultados'), playbacks: D('Verified playbacks (device proof-of-play)', 'Reproducciones verificadas (prueba de emisión del dispositivo)'), impressions: D('Measured impressions (website)', 'Impresiones medidas (web)'), clicks: D('Clicks (website)', 'Clics (web)'),
  notMeasured: D('not measured on this channel', 'no se mide en este canal'), resultsNote: D('These are different kinds of number and are never added together. We do not report estimated audience as results.', 'Son tipos de cifra distintos y nunca se suman. No presentamos la audiencia estimada como resultado.'),
  // partner
  overview: D('Your screens and websites', 'Sus pantallas y sitios web'), status: D('Status', 'Estado'), share: D('Your share', 'Su participación'), live: D('Live campaigns', 'Campañas activas'), audience: D('Estimated weekly audience', 'Audiencia semanal estimada'),
  holdOn: D('Pause this placement', 'Pausar este espacio'), holdOff: D('Resume this placement', 'Reanudar este espacio'), held: D('Paused by you', 'Pausado por usted'),
  confirmHold: D('Pause this placement? No advertising will be shown on it until you resume it.', '¿Pausar este espacio? No se mostrará publicidad en él hasta que lo reanude.'),
  policy: D('Which advertising may appear here', 'Qué publicidad puede aparecer aquí'),
  policyHelp: D('“Any” follows the default. “Only” builds an allow-list: when anything is set to Only, every other category is excluded. “Never” always blocks a category. Campaigns that no longer fit are paused automatically.', '«Cualquiera» sigue el valor por defecto. «Solo» crea una lista de permitidas: si algo está en Solo, el resto se excluye. «Nunca» bloquea siempre una categoría. Las campañas que dejen de encajar se pausan automáticamente.'),
  any: D('Any', 'Cualquiera'), only: D('Only', 'Solo'), never: D('Never', 'Nunca'), savePolicy: D('Save policy', 'Guardar política'), saved: D('Saved.', 'Guardado.'), policyInvalid: D('That combination is not valid.', 'Esa combinación no es válida.'),
  devices: D('Device health', 'Estado de los dispositivos'), online: D('online', 'en línea'), offline: D('offline', 'sin conexión'), lastSeen: D('last seen', 'visto por última vez'), never_: D('never', 'nunca'),
  statement: D('Revenue statement — last 30 days', 'Liquidación — últimos 30 días'), yourTotal: D('Your total', 'Su total'), basis: D('Invoiced', 'Facturado'), noLines: D('No paid invoices in this period.', 'No hay facturas pagadas en este periodo.'),
  estimated: D('Estimated audience (planning figure)', 'Audiencia estimada (cifra de planificación)'),
  noPlacementsYet: D('No placements are registered for your organisation yet. Our team adds them after the technical check.', 'Aún no hay espacios registrados para su organización. Nuestro equipo los añade tras la revisión técnica.'),
};

const stepClass: Record<string, string> = { live: 'available', review_quote: 'coming_soon', paused: 'temporarily_unavailable', suspended: 'temporarily_unavailable', ended: 'disabled', cancelled: 'disabled', rejected: 'disabled' };
const money = (cents: number, currency: string, lang: Lang) => new Intl.NumberFormat(mediaLocale[lang], { style: 'currency', currency }).format(cents / 100);

export function PortalApp({ lang, advertiseHref }: { lang: Lang; advertiseHref: string }) {
  const tl = (d: Dict) => localized(d, lang);
  const [me, setMe] = useState<Json | null | undefined>(undefined);
  const [tab, setTab] = useState<string>('campaigns');
  const headingRef = useRef<HTMLHeadingElement>(null);

  const api = useCallback(async (path: string, init: RequestInit = {}) => {
    const res = await fetch(`/api/media-network/portal/${path}`, { ...init, headers: { ...(init.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) } });
    let json: Json = {};
    try { json = await res.json(); } catch { /* empty */ }
    return { ok: res.ok, status: res.status, json };
  }, []);

  const loadMe = useCallback(async () => {
    const r = await api('me');
    if (r.ok) { setMe(r.json); setTab((t) => (t === 'campaigns' && !r.json.advertiser && r.json.partners.length ? `partner:${r.json.partners[0].id}` : t)); } else setMe(null);
  }, [api]);
  useEffect(() => { const timer = window.setTimeout(() => void loadMe(), 0); return () => window.clearTimeout(timer); }, [loadMe]);
  const signedOut = me === null || me === undefined;
  useEffect(() => { headingRef.current?.focus(); }, [signedOut]);

  async function signOut() { await api('logout', { method: 'POST' }); setMe(null); }

  if (me === undefined) return <p className="mn-hint" role="status">…</p>;
  if (me === null) return <Login lang={lang} api={api} onDone={loadMe} headingRef={headingRef} />;

  const partners = me.partners as { id: string; name: string }[];
  return (
    <div className="mn-portal">
      <header className="mn-portal-head">
        <h1 ref={headingRef} tabIndex={-1}>{tl(T.title)}</h1>
        <span className="mn-hint">{tl(T.signedInAs)} {me.email}</span>
        <button type="button" className="mn-link" onClick={signOut}>{tl(T.signOut)}</button>
      </header>
      {!me.advertiser && partners.length === 0 && <p className="mn-callout">{tl(T.noAccount)}</p>}
      <div role="tablist" aria-label={tl(T.title)} className="mn-tabs">
        {me.advertiser && <button role="tab" aria-selected={tab === 'campaigns'} className={tab === 'campaigns' ? 'on' : ''} onClick={() => setTab('campaigns')}>{tl(T.tabCampaigns)}</button>}
        {partners.map((p) => <button key={p.id} role="tab" aria-selected={tab === `partner:${p.id}`} className={tab === `partner:${p.id}` ? 'on' : ''} onClick={() => setTab(`partner:${p.id}`)}>{tl(T.tabPartner)} {p.name}</button>)}
      </div>
      {tab === 'campaigns' && me.advertiser && <Campaigns lang={lang} api={api} advertiseHref={advertiseHref} />}
      {tab.startsWith('partner:') && <Partner key={tab} lang={lang} api={api} partnerId={tab.slice(8)} />}
    </div>
  );
}

type Api = (path: string, init?: RequestInit) => Promise<{ ok: boolean; status: number; json: Json }>;

function Login({ lang, api, onDone, headingRef }: { lang: Lang; api: Api; onDone: () => void; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const tl = (d: Dict) => localized(d, lang);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [dev, setDev] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('');
    const r = await api('login', { method: 'POST', body: JSON.stringify({ email, locale: lang }) });
    setBusy(false);
    if (r.ok) { setSent(true); setDev(r.json.devCode ?? null); setMsg(tl(T.codeSent)); } else setMsg(tl(r.status === 429 ? T.tooMany : T.generic));
  }
  async function verify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true);
    const code = String(new FormData(e.currentTarget).get('code') ?? '');
    const r = await api('verify', { method: 'POST', body: JSON.stringify({ email, code }) });
    setBusy(false);
    if (r.ok) onDone(); else setMsg(tl(r.status === 429 ? T.tooMany : T.badCode));
  }
  return (
    <section className="mn-section mn-wizard" aria-labelledby="login-h">
      <h1 id="login-h" ref={headingRef} tabIndex={-1}>{tl(T.title)}</h1>
      <p className="mn-lead-sm">{tl(T.loginIntro)}</p>
      <form onSubmit={send} className="mn-form mn-form-inline">
        <div className="mn-field"><label htmlFor="pe">{tl(T.email)}</label><input id="pe" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <button className="mn-btn" disabled={busy}>{tl(T.sendCode)}</button>
      </form>
      {sent && (
        <form onSubmit={verify} className="mn-form mn-form-inline">
          <div className="mn-field"><label htmlFor="pc">{tl(T.code)}</label><input id="pc" name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" required /></div>
          <button className="mn-btn" disabled={busy}>{tl(T.signIn)}</button>
        </form>
      )}
      {dev && <p className="mn-hint">{tl(T.devMode)} <code>{dev}</code></p>}
      <div aria-live="polite" className="mn-live">{msg && <p className={msg === tl(T.codeSent) ? 'mn-success' : 'mn-error'}>{msg}</p>}</div>
    </section>
  );
}

function when(iso: string | undefined, tz: string | undefined, lang: Lang) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat(mediaLocale[lang], { timeZone: tz || 'UTC', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}

function Campaigns({ lang, api, advertiseHref }: { lang: Lang; api: Api; advertiseHref: string }) {
  const tl = (d: Dict) => localized(d, lang);
  const [list, setList] = useState<Json[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const reload = useCallback(async () => { const r = await api('campaigns'); if (r.ok) setList(r.json.campaigns); }, [api]);
  useEffect(() => { const timer = window.setTimeout(() => void reload(), 0); return () => window.clearTimeout(timer); }, [reload]);
  if (openId) return <CampaignDetail lang={lang} api={api} id={openId} onBack={() => { setOpenId(null); void reload(); }} />;
  if (!list) return <p className="mn-hint">…</p>;
  return (
    <div>
      {list.length === 0 ? <p>{tl(T.noCampaigns)}</p> : (
        <ul className="mn-grid">{list.map((c) => (
          <li key={c.id} className="mn-card">
            <div className="mn-card-top"><span className={`mn-badge mn-badge-${stepClass[c.nextStep] ?? 'planned'}`}><span className="mn-dot" aria-hidden="true" />{statusCopy(c.status, lang)}</span></div>
            <h3>{c.name}</h3>
            <p>{tl(T.step[c.nextStep] ?? T.step.awaiting_review)}</p>
            <p className="mn-hint">{when(c.startUtc, c.timeZone, lang)} → {when(c.endUtc, c.timeZone, lang)}</p>
            <button type="button" className="mn-btn mn-btn-small mn-btn-ghost" onClick={() => setOpenId(c.id)}>{tl(T.open)}</button>
          </li>))}</ul>
      )}
      <p><a className="mn-btn" href={advertiseHref}>{tl(T.newCampaign)}</a></p>
    </div>
  );
}

function CampaignDetail({ lang, api, id, onBack }: { lang: Lang; api: Api; id: string; onBack: () => void }) {
  const tl = (d: Dict) => localized(d, lang);
  const [c, setC] = useState<Json | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { const r = await api(`campaigns/${id}`); if (r.ok) setC(r.json); }, [api, id]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);

  async function act(path: string, confirmText?: Dict) {
    if (confirmText && !window.confirm(tl(confirmText))) return;
    setBusy(true); setMsg('');
    const r = await api(`campaigns/${id}/${path}`, { method: 'POST' });
    setBusy(false);
    if (!r.ok) setMsg(tl(T.generic));
    await load();
  }
  async function upload(files: File[]) {
    setBusy(true); setMsg('');
    for (const file of files) { const f = new FormData(); f.append('file', file); const r = await api(`campaigns/${id}/uploads`, { method: 'POST', body: f }); if (!r.ok) setMsg(tl(T.generic)); }
    setBusy(false); await load();
  }
  async function removeFile(creativeId: string) { await api(`campaigns/${id}/uploads?creativeId=${encodeURIComponent(creativeId)}`, { method: 'DELETE' }); await load(); }

  if (!c) return <p className="mn-hint">…</p>;
  const q = c.quote as Json | undefined;
  const m = c.measurement as Json;
  const tier = (v: number | null) => (v === null ? <em className="mn-hint">{tl(T.notMeasured)}</em> : <strong>{v}</strong>);
  return (
    <div className="mn-detail">
      <button type="button" className="mn-link" onClick={onBack}>{tl(T.back)}</button>
      <h2>{c.name}</h2>
      <p><span className={`mn-badge mn-badge-${stepClass[c.nextStep] ?? 'planned'}`}><span className="mn-dot" aria-hidden="true" />{statusCopy(c.status, lang)}</span></p>
      <h3>{tl(T.next)}</h3>
      <p>{tl(T.step[c.nextStep] ?? T.step.awaiting_review)}</p>
      {c.reviewNotes && <div className="mn-callout" role="note"><strong>{tl(T.reviewNote)}:</strong> {c.reviewNotes}</div>}
      <dl className="mn-dl">
        <div><dt>{tl(T.dates)}</dt><dd>{when(c.startUtc, c.timeZone, lang)} → {when(c.endUtc, c.timeZone, lang)}</dd></div>
        <div><dt>{tl(T.channels)}</dt><dd>{(c.channelLabels?.map((label: Dict) => tl(label)) ?? c.channelNames).join(', ')}</dd></div>
        <div><dt>{tl(T.placements)}</dt><dd>{(c.placements as Json[]).length ? (c.placements as Json[]).map((p) => p.name).join(', ') : tl(T.noPlacements)}</dd></div>
      </dl>

      {c.marketplace && <MarketplaceCheckout key={c.marketplace.offer?.id ?? c.id} lang={lang} campaignId={id} market={c.marketplace} creatives={c.creatives} reload={load}/>}
      {q && !c.marketplace?.offer && (
        <section aria-labelledby="quote-h">
          <h3 id="quote-h">{tl(T.quote)} <small className="mn-hint">({statusCopy(q.status, lang)})</small></h3>
          <table className="mn-table">
            <thead><tr><th>{tl(T.qDesc)}</th><th>{tl(T.qQty)}</th><th>{tl(T.qUnit)}</th><th>{tl(T.qTotal)}</th></tr></thead>
            <tbody>{(q.lines as Json[]).map((l, i) => <tr key={i}><td>{l.description}</td><td>{l.quantity}</td><td>{money(l.unitCents, q.currency, lang)}</td><td>{money(l.totalCents, q.currency, lang)}</td></tr>)}</tbody>
            <tfoot><tr><th colSpan={3} scope="row">{tl(T.qTotal)}</th><td><strong>{money(q.totalCents, q.currency, lang)}</strong></td></tr></tfoot>
          </table>
          {q.validUntil && <p className="mn-hint">{tl(T.valid)}: {when(q.validUntil, c.timeZone, lang)}</p>}
          {q.note && <p>{q.note}</p>}
          {c.nextStep === 'review_quote' && (
            <div className="mn-actions">
              <button type="button" className="mn-btn" disabled={busy} onClick={() => act('quote/accept', T.confirmAccept)}>{tl(T.accept)}</button>
              <button type="button" className="mn-btn mn-btn-ghost" disabled={busy} onClick={() => act('quote/decline', T.confirmDecline)}>{tl(T.decline)}</button>
            </div>
          )}
        </section>
      )}

      <div className="mn-actions">
        {(c.status === 'active' || c.status === 'scheduled') && <button type="button" className="mn-btn mn-btn-ghost" disabled={busy} onClick={() => act('pause', T.confirmPause)}>{tl(T.pause)}</button>}
        {c.status === 'paused' && c.pausedByYou && <button type="button" className="mn-btn" disabled={busy} onClick={() => act('resume')}>{tl(T.resume)}</button>}
        {c.status === 'changes_requested' && <button type="button" className="mn-btn" disabled={busy} onClick={() => act('resubmit')}>{tl(T.resubmit)}</button>}
      </div>

      <h3>{tl(T.creatives)}</h3>
      <ul className="mn-files">{(c.creatives as Json[]).map((cr) => (
        <li key={cr.id} className={cr.issues.length || cr.review === 'rejected' ? 'bad' : 'good'}>
          <div><a href={cr.url} target="_blank" rel="noopener noreferrer">{cr.filename}</a> <span className="mn-hint">{cr.width ? `${cr.width}×${cr.height} · ` : ''}{(cr.bytes / 1048576).toFixed(2)} MB</span></div>
          <div><b>{cr.review === 'approved' ? tl(T.approved) : cr.review === 'rejected' ? tl(T.rejected) : tl(T.pending)}</b> <span className="mn-hint">· {cr.scan === 'clean' ? tl(T.scanned) : tl(T.scanPending)}</span>
            {cr.issues.length > 0 && <ul><li><b>{tl(T.issues)}:</b></li>{cr.issues.map((i: string) => <li key={i}>{i}</li>)}</ul>}</div>
          {cr.review !== 'approved' && <button type="button" className="mn-link" onClick={() => removeFile(cr.id)}>{tl(T.remove)}</button>}
        </li>))}</ul>
      <div className="mn-field"><label htmlFor="add">{tl(T.addFile)}</label>
        <input id="add" type="file" multiple accept="image/png,image/jpeg,image/webp,video/mp4,application/pdf" disabled={busy} onChange={(e) => { const picked = Array.from(e.target.files ?? []); e.target.value = ''; void upload(picked); }} /></div>

      <h3>{tl(T.results)}</h3>
      <dl className="mn-dl">
        <div><dt>{tl(T.playbacks)}</dt><dd>{tier(m.verifiedPlaybacks)}</dd></div>
        <div><dt>{tl(T.impressions)}</dt><dd>{tier(m.measuredImpressions)}</dd></div>
        <div><dt>{tl(T.clicks)}</dt><dd>{tier(m.clicks)}</dd></div>
      </dl>
      <p className="mn-note">{tl(T.resultsNote)}</p>
      <div aria-live="polite">{msg && <p className="mn-error">{msg}</p>}</div>
    </div>
  );
}

type Policy = 'any' | 'only' | 'never';
function PlacementCard({ lang, api, p, onChanged }: { lang: Lang; api: Api; p: Json; onChanged: () => void }) {
  const tl = (d: Dict) => localized(d, lang);
  const initial = (): Record<string, Policy> => Object.fromEntries(adCategories.map((k) => [k, (p.restrictedCategories as string[]).includes(k) ? 'never' : (p.allowedCategories as string[]).includes(k) ? 'only' : 'any'])) as Record<string, Policy>;
  const [policy, setPolicy] = useState(initial);
  const [msg, setMsg] = useState('');
  async function save() {
    const body = { allowedCategories: adCategories.filter((k) => policy[k] === 'only'), restrictedCategories: adCategories.filter((k) => policy[k] === 'never') };
    const r = await api(`partner/${p.partnerId}/placements/${p.id}`, { method: 'PATCH', body: JSON.stringify(body) });
    setMsg(r.ok ? tl(T.saved) : tl(T.policyInvalid)); if (r.ok) onChanged();
  }
  async function toggleHold() {
    if (!p.hold && !window.confirm(tl(T.confirmHold))) return;
    await api(`partner/${p.partnerId}/placements/${p.id}`, { method: 'PATCH', body: JSON.stringify({ hold: !p.hold }) });
    onChanged();
  }
  return (
    <li className="mn-card mn-placement">
      <div className="mn-card-top"><span className="mn-phase">{p.channelLabel ? tl(p.channelLabel) : p.channelKey}</span><span className={`mn-badge mn-badge-${p.hold ? 'temporarily_unavailable' : p.status}`}><span className="mn-dot" aria-hidden="true" />{p.hold ? tl(T.held) : statusCopy(p.status, lang)}</span></div>
      <h3>{p.name}</h3>
      <p className="mn-hint">{p.location} · {p.screen}</p>
      <dl className="mn-dl">
        <div><dt>{tl(T.share)}</dt><dd>{p.sharePct === null ? '—' : `${p.sharePct}%`}</dd></div>
        <div><dt>{tl(T.live)}</dt><dd>{p.liveCampaigns}</dd></div>
        <div><dt>{tl(T.audience)}</dt><dd>{p.estimatedWeeklyAudience ?? '—'}</dd></div>
      </dl>
      <button type="button" className={`mn-btn mn-btn-small ${p.hold ? '' : 'mn-btn-ghost'}`} onClick={toggleHold}>{p.hold ? tl(T.holdOff) : tl(T.holdOn)}</button>
      <details className="mn-privacy-box"><summary>{tl(T.policy)}</summary>
        <p className="mn-hint">{tl(T.policyHelp)}</p>
        <div className="mn-policy">{adCategories.map((k) => (
          <div key={k} className="mn-field"><label htmlFor={`${p.id}-${k}`}>{tl(categoryLabels[k])}</label>
            <select id={`${p.id}-${k}`} value={policy[k]} onChange={(e) => setPolicy((s) => ({ ...s, [k]: e.target.value as Policy }))}>
              <option value="any">{tl(T.any)}</option><option value="only">{tl(T.only)}</option><option value="never">{tl(T.never)}</option></select></div>))}</div>
        <button type="button" className="mn-btn mn-btn-small" onClick={save}>{tl(T.savePolicy)}</button>
        <div aria-live="polite">{msg && <p className={msg === tl(T.saved) ? 'mn-success' : 'mn-error'}>{msg}</p>}</div>
      </details>
    </li>
  );
}

function Partner({ lang, api, partnerId }: { lang: Lang; api: Api; partnerId: string }) {
  const tl = (d: Dict) => localized(d, lang);
  const [o, setO] = useState<Json | null>(null);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0,7));
  const load = useCallback(async () => { const r = await api(`partner/${partnerId}`); if (r.ok) setO(r.json); }, [api, partnerId]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);
  if (!o) return <p className="mn-hint">…</p>;
  const s = o.statement as Json;
  const balances = s.byCurrency as Json[];
  return (
    <div>
      <h2>{tl(T.overview)}</h2>
      {(o.placements as Json[]).length === 0 ? <p>{tl(T.noPlacementsYet)}</p> : (
        <ul className="mn-grid">{(o.placements as Json[]).map((p) => <PlacementCard key={p.id} lang={lang} api={api} p={{ ...p, partnerId }} onChanged={load} />)}</ul>
      )}
      <h2>{tl(T.devices)}</h2>
      <ul>{(o.devices as Json[]).map((d) => <li key={d.id}>{d.name} — <span className={`mn-badge mn-badge-${d.online ? 'available' : 'temporarily_unavailable'}`}><span className="mn-dot" aria-hidden="true" />{d.online ? tl(T.online) : tl(T.offline)}</span> <span className="mn-hint">{tl(T.lastSeen)}: {d.lastSeenAt ? when(d.lastSeenAt, 'UTC', lang) + ' UTC' : tl(T.never_)}</span></li>)}</ul>
      <h2>{tl(T.statement)}</h2>
      <label>{copyFor(lang, 'Statement month (UTC)', 'Mes del extracto (UTC)')} <input type="month" value={month} onChange={event=>setMonth(event.target.value)} /></label>
      {month && <a href={`/api/media-network/portal/partner/${partnerId}/v1/statements/${month}`} download>{copyFor(lang, 'Download monthly statement', 'Descargar extracto mensual')}</a>}
      {balances.filter(b => b.pendingMinor !== 0).map(b => <p key={b.currency}>{copyFor(lang, 'Pending delivery verification', 'Pendiente de verificar la entrega')} · {money(b.pendingMinor, b.currency, lang)}</p>)}
      {(s.lines as Json[]).length === 0 ? <p>{tl(T.noLines)}</p> : (
        <table className="mn-table"><thead><tr><th>{tl(T.basis)}</th><th>{tl(T.share)}</th><th>{tl(T.yourTotal)}</th></tr></thead>
          <tbody>{(s.lines as Json[]).map((l, i) => <tr key={i}><td>{money(l.invoiceCents, l.currency, lang)}</td><td>{l.partnerSharePct}%</td><td>{money(l.partnerCents, l.currency, lang)}</td></tr>)}</tbody>
          <tfoot>{balances.map(b => <tr key={b.currency}><th colSpan={2} scope="row">{tl(T.yourTotal)} ({b.currency})</th><td><strong>{money(b.periodEarnedMinor, b.currency, lang)}</strong></td></tr>)}</tfoot></table>
      )}
      <dl className="mn-dl">
        <div><dt>{tl(T.estimated)}</dt><dd>{s.measurement.estimatedAudience}</dd></div>
        <div><dt>{tl(T.impressions)}</dt><dd>{s.measurement.measuredImpressions}</dd></div>
        <div><dt>{tl(T.playbacks)}</dt><dd>{s.measurement.verifiedPlaybacks}</dd></div>
      </dl>
      <p className="mn-note">{s.note}</p>
    </div>
  );
}
