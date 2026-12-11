'use client';

import { localized } from '@/lib/media-network/localize';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { adCategories } from '@/lib/media-network/catalog';
import { partnerSchema } from '@/lib/media-network/schemas';
import { mnPath, type Lang } from '@/lib/media-network/routes';

type Dict = { en: string; es: string };
const D = (en: string, es: string): Dict => ({ en, es });

const T = {
  industry: D('Type of business', 'Tipo de negocio'), choose: D('Choose…', 'Elija…'),
  company: D('Company name', 'Nombre de la empresa'), reg: D('Company registration number (optional)', 'Nº de registro mercantil (opcional)'),
  contact: D('Contact person', 'Persona de contacto'), email: D('Business email', 'Correo electrónico profesional'), phone: D('Telephone', 'Teléfono'), website: D('Website (optional)', 'Sitio web (opcional)'),
  property: D('Property or venue type', 'Tipo de inmueble o local'), countries: D('Countries', 'Países'), cities: D('Cities (comma separated)', 'Ciudades (separadas por comas)'),
  locations: D('Number of locations', 'Número de ubicaciones'), screens: D('Number of screens (0 if a website)', 'Número de pantallas (0 si es un sitio web)'),
  hardware: D('Existing hardware', 'Hardware existente'), sizes: D('Screen dimensions', 'Dimensiones de las pantallas'), resolution: D('Resolution', 'Resolución'),
  formats: D('Supported media formats', 'Formatos multimedia admitidos'), image: D('Images', 'Imágenes'), video: D('Video', 'Vídeo'), html5: D('HTML5', 'HTML5'), banner: D('Web banners', 'Banners web'),
  hours: D('Operating hours', 'Horario de apertura'), conn: D('Internet connectivity', 'Conectividad a Internet'),
  connOpts: [['fibre', D('Fibre', 'Fibra')], ['broadband', D('Broadband', 'Banda ancha')], ['mobile', D('Mobile data', 'Datos móviles')], ['limited', D('Limited / unreliable', 'Limitada / poco fiable')], ['unknown', D('Not sure', 'No lo sé')]] as [string, Dict][],
  volume: D('Estimated visitors or guests per month', 'Visitantes o huéspedes estimados al mes'), software: D('Existing digital-signage software', 'Software de cartelería digital existente'),
  permitted: D('Advertising categories you would allow', 'Categorías de publicidad que permitiría'), restricted: D('Categories you do NOT want', 'Categorías que NO desea'),
  model: D('Preferred commercial model', 'Modelo comercial preferido'),
  modelOpts: [['revenue_share', D('Revenue share', 'Reparto de ingresos')], ['fixed_placement_rental', D('Fixed placement rental', 'Alquiler fijo del espacio')], ['fixed_fee', D('Fixed fee', 'Tarifa fija')], ['managed_private_network', D('Managed private network', 'Red privada gestionada')], ['to_discuss', D('To be discussed', 'A convenir')]] as [string, Dict][],
  hotelTitle: D('Hotel details', 'Datos del hotel'), rooms: D('Number of rooms', 'Número de habitaciones'), tvModels: D('Television models', 'Modelos de televisor'), tvOs: D('TV operating systems', 'Sistemas operativos de los televisores'),
  iptv: D('IPTV infrastructure', 'Infraestructura IPTV'), htv: D('Interested in HospitalityTV integration?', '¿Le interesa la integración con HospitalityTV?'), yes: D('Yes', 'Sí'), maybe: D('Maybe', 'Quizá'), no: D('No', 'No'),
  notes: D('Anything else we should know (optional)', 'Algo más que debamos saber (opcional)'),
  consent: D('I have read the privacy information below and agree that SaaSolution SL may use these details to assess my application and contact me about it.', 'He leído la información de privacidad que figura debajo y acepto que SaaSolution SL use estos datos para evaluar mi solicitud y contactar conmigo al respecto.'),
  privacyTitle: D('How we use your data', 'Cómo usamos sus datos'),
  privacyText: D('Controller: SaaSolution SL, Ceuta, Spain. Purpose: to assess your media-partner application and, if you proceed, prepare an agreement. Legal basis: pre-contractual measures at your request and your consent. Unverified applications are deleted automatically after a short period. You can request access, correction or deletion at hello@saasolution.es and complain to the Spanish Data Protection Agency (AEPD).', 'Responsable: SaaSolution SL, Ceuta, España. Finalidad: evaluar su solicitud de socio de medios y, si continúa, preparar un acuerdo. Base jurídica: medidas precontractuales a petición suya y su consentimiento. Las solicitudes no verificadas se eliminan automáticamente pasado un tiempo breve. Puede solicitar el acceso, la rectificación o la supresión en hello@saasolution.es y reclamar ante la AEPD.'),
  submit: D('Send application', 'Enviar solicitud'), sending: D('Sending…', 'Enviando…'),
  verifyTitle: D('Confirm your email', 'Confirme su correo'), verifyText: D('We sent a 6-digit code to your email. Enter it to complete your application.', 'Le hemos enviado un código de 6 dígitos. Introdúzcalo para completar su solicitud.'), code: D('6-digit code', 'Código de 6 dígitos'), confirm: D('Confirm', 'Confirmar'),
  devMode: D('Development mode: no email service is configured, so the code is shown here:', 'Modo de desarrollo: no hay servicio de correo configurado, por lo que el código se muestra aquí:'),
  uploadTitle: D('Add photographs or technical documents (optional)', 'Añada fotografías o documentación técnica (opcional)'), uploadHint: D('Images and PDF only. Files are scanned before anyone opens them.', 'Solo imágenes y PDF. Los archivos se analizan antes de que nadie los abra.'),
  uploaded: D('Uploaded', 'Subido'), doneTitle: D('Application received', 'Solicitud recibida'),
  doneText: D('Thank you. Our team will review your application and contact you. Nothing is installed or shown on your property without your written agreement.', 'Gracias. Nuestro equipo revisará su solicitud y se pondrá en contacto con usted. No se instala ni se muestra nada en su establecimiento sin su acuerdo por escrito.'),
  finish: D('Finish', 'Terminar'),
  portalHint: D('Once our team approves your application you can manage your screens, content policy and statements in the partner portal (sign in with this email).', 'Cuando nuestro equipo apruebe su solicitud podrá gestionar sus pantallas, su política de contenidos y sus liquidaciones en el portal de socios (acceda con este correo).'),
  portalLink: D('Open the portal', 'Abrir el portal'),
  fix: D('Please correct the highlighted fields.', 'Corrija los campos marcados.'), generic: D('Something went wrong. Please try again or write to hello@saasolution.es.', 'Algo ha salido mal. Inténtelo de nuevo o escriba a hello@saasolution.es.'), badCode: D('That code is not right or has expired.', 'Ese código no es correcto o ha caducado.'),
  rate: D('Too many attempts. Please wait a few minutes.', 'Demasiados intentos. Espere unos minutos.'),
  errors: { required: D('This field is required.', 'Este campo es obligatorio.'), email: D('Enter a valid email address.', 'Introduzca un correo válido.'), phone: D('Enter a valid phone number.', 'Introduzca un teléfono válido.'), url: D('Enter a full URL starting with https://', 'Introduzca una URL completa que empiece por https://'), consent: D('Consent is required.', 'Se requiere consentimiento.'), tooLong: D('Too long.', 'Demasiado largo.') } as Record<string, Dict>,
  catLabels: { 'food-drink': D('Food & drink', 'Alimentación'), retail: D('Retail', 'Comercio'), 'tourism-leisure': D('Tourism & leisure', 'Turismo y ocio'), 'local-services': D('Local services', 'Servicios locales'), 'real-estate': D('Real estate', 'Inmobiliaria'), automotive: D('Automotive', 'Automoción'), finance: D('Finance', 'Finanzas'), 'health-wellness': D('Health & wellness', 'Salud y bienestar'), education: D('Education', 'Educación'), technology: D('Technology', 'Tecnología'), events: D('Events', 'Eventos'), 'public-institutional': D('Public / institutional', 'Público / institucional'), alcohol: D('Alcohol', 'Alcohol'), gambling: D('Gambling', 'Juego'), political: D('Political', 'Político'), adult: D('Adult', 'Adultos'), 'tobacco-vaping': D('Tobacco & vaping', 'Tabaco y vapeo') } as Record<string, Dict>,
};

type Phase = 'form' | 'verify' | 'files' | 'done';

const FormCtx = createContext<{ errors: Record<string, string>; lang: Lang }>({ errors: {}, lang: 'en' });
function Field({ id, label, children, hint }: { id: string; label: string; children: React.ReactNode; hint?: string }) {
  const { errors, lang } = useContext(FormCtx);
  const error = errors[id] ? localized((T.errors[errors[id]] ?? T.errors.required), lang) : undefined;
  return (
    <div className={`mn-field${error ? ' has-error' : ''}`}><label htmlFor={id}>{label}</label>{children}{hint && <p className="mn-hint">{hint}</p>}{error && <p id={`${id}-e`} className="mn-error" role="alert">{error}</p>}</div>
  );
}

export function PartnerForm({ lang, industries, email }: { lang: Lang; email?:string; industries: { key: string; label: string }[] }) {
  const tl = (d: Dict) => localized(d, lang);
  const [industry, setIndustry] = useState('');
  const [phase, setPhase] = useState<Phase>('form');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [app, setApp] = useState<{ id: string; token: string } | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState<string[]>([]);
  const startedAt = useRef(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    startedAt.current = Date.now();
    const q = new URLSearchParams(window.location.search).get('industry');
    const timer = window.setTimeout(() => { if (q && industries.some((i) => i.key === q)) setIndustry(q); }, 0);
    return () => window.clearTimeout(timer);
  }, [industries]);
  useEffect(() => { headingRef.current?.focus(); }, [phase]);

  const err = (k: string) => (errors[k] ? tl(T.errors[errors[k]] ?? T.errors.required) : undefined);
  const attrs = (id: string) => ({ id, name: id, 'aria-invalid': errors[id] ? true : undefined, 'aria-describedby': errors[id] ? `${id}-e` : undefined });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const txt = (k: string) => String(f.get(k) ?? '').trim();
    const opt = (k: string) => txt(k) || undefined;
    const num = (k: string) => (txt(k) === '' ? undefined : Number(txt(k)));
    const payload = {
      industry, company: txt('company'), registrationNumber: opt('registrationNumber'), contactName: txt('contactName'), email: txt('email'), phone: txt('phone'), website: opt('website'),
      propertyType: txt('propertyType'), countries: txt('countries'), cities: txt('cities'), locationCount: num('locationCount') ?? 0, screenCount: num('screenCount') ?? 0,
      existingHardware: opt('existingHardware'), screenSizes: opt('screenSizes'), resolution: opt('resolution'), mediaFormats: f.getAll('mediaFormats').map(String), operatingHours: opt('operatingHours'),
      connectivity: txt('connectivity'), visitorVolume: opt('visitorVolume'), signageSoftware: opt('signageSoftware'),
      permittedCategories: f.getAll('permittedCategories').map(String), restrictedCategories: f.getAll('restrictedCategories').map(String), commercialModel: txt('commercialModel'),
      hotel: industry === 'hotel' ? { rooms: num('rooms'), tvModels: opt('tvModels'), tvOperatingSystems: opt('tvOperatingSystems'), iptv: opt('iptv'), hospitalityTvInterest: opt('hospitalityTvInterest') } : undefined,
      notes: opt('notes'), privacyAccepted: f.get('privacyAccepted') === 'on', website_hp: txt('website_hp'), startedAt: startedAt.current, locale: lang,
    };
    const parsed = partnerSchema.safeParse(payload);
    if (!parsed.success) {
      const out: Record<string, string> = {};
      for (const i of parsed.error.issues) { const k = String(i.path[0]); out[k] ??= i.message in T.errors ? i.message : 'required'; if (k === 'locationCount' || k === 'screenCount') out[k] = 'required'; }
      setErrors(out); setNote(tl(T.fix)); return;
    }
    setErrors({}); setNote(''); setBusy(true);
    try {
      const r = await fetch('/api/media-network/partners', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parsed.data) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setNote(tl(r.status === 429 ? T.rate : T.generic)); return; }
      setApp({ id: j.id, token: j.resumeToken }); setDevCode(j.devCode ?? null); setPhase('verify');
    } catch { setNote(tl(T.generic)); } finally { setBusy(false); }
  }

  async function confirm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!app) return;
    setBusy(true);
    const r = await fetch(`/api/media-network/partners/${app.id}/verify`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-draft-token': app.token }, body: JSON.stringify({ code: String(new FormData(e.currentTarget).get('code') ?? '') }) });
    setBusy(false);
    if (r.ok) { setNote(''); setPhase('files'); } else setNote(tl(r.status === 429 ? T.rate : T.badCode));
  }

  async function upload(files: File[]) {
    if (files.length === 0 || !app) return;
    setBusy(true); setNote('');
    for (const file of files) {
      const form = new FormData(); form.append('file', file);
      const r = await fetch(`/api/media-network/partners/${app.id}/uploads`, { method: 'POST', headers: { 'x-draft-token': app.token }, body: form });
      if (r.ok) setUploaded((u) => [...u, file.name]); else setNote(tl(T.generic));
    }
    setBusy(false);
  }

  if (phase === 'done') return <section className="mn-section mn-wizard mn-success-panel"><h2 ref={headingRef} tabIndex={-1}>{tl(T.doneTitle)}</h2><p>{tl(T.doneText)}</p><p>{tl(T.portalHint)} <a href={mnPath(lang, 'portal')}>{tl(T.portalLink)}</a></p></section>;

  if (phase === 'verify') return (
    <section className="mn-section mn-wizard" aria-labelledby="pv-h">
      <h2 id="pv-h" ref={headingRef} tabIndex={-1}>{tl(T.verifyTitle)}</h2><p>{tl(T.verifyText)}</p>
      <form onSubmit={confirm} className="mn-inline">
        <div className="mn-field"><label htmlFor="pcode">{tl(T.code)}</label><input id="pcode" name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" required /></div>
        <button className="mn-btn" disabled={busy}>{tl(T.confirm)}</button>
      </form>
      {devCode && <p className="mn-hint">{tl(T.devMode)} <code>{devCode}</code></p>}
      <div aria-live="polite">{note && <p className="mn-error">{note}</p>}</div>
    </section>
  );

  if (phase === 'files') return (
    <section className="mn-section mn-wizard" aria-labelledby="pf-h">
      <h2 id="pf-h" ref={headingRef} tabIndex={-1}>{tl(T.uploadTitle)}</h2><p className="mn-hint">{tl(T.uploadHint)}</p>
      <div className="mn-field"><label htmlFor="pfiles">{tl(T.uploadTitle)}</label><input id="pfiles" type="file" multiple accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(e) => { const picked = Array.from(e.target.files ?? []); e.target.value = ''; void upload(picked); }} disabled={busy} /></div>
      {uploaded.length > 0 && <ul className="mn-files">{uploaded.map((n, i) => <li key={i} className="good">{tl(T.uploaded)}: {n}</li>)}</ul>}
      <div aria-live="polite">{note && <p className="mn-error">{note}</p>}</div>
      <button type="button" className="mn-btn" onClick={() => setPhase('done')}>{tl(T.finish)}</button>
    </section>
  );

  return (
    <FormCtx.Provider value={{ errors, lang }}>
    <section className="mn-section mn-wizard" aria-labelledby="pform-h">
      <h2 id="pform-h" ref={headingRef} tabIndex={-1}>{tl(T.industry)}</h2>
      <form onSubmit={submit} noValidate>
        <div className="mn-grid-form">
          <Field id="industry" label={tl(T.industry)}>
            <select {...attrs('industry')} value={industry} onChange={(e) => setIndustry(e.target.value)}><option value="">{tl(T.choose)}</option>{industries.map((i) => <option key={i.key} value={i.key}>{i.label}</option>)}</select></Field>
          <Field id="company" label={tl(T.company)}><input {...attrs('company')} autoComplete="organization" /></Field>
          <Field id="registrationNumber" label={tl(T.reg)}><input {...attrs('registrationNumber')} /></Field>
          <Field id="contactName" label={tl(T.contact)}><input {...attrs('contactName')} autoComplete="name" /></Field>
          <Field id="email" label={tl(T.email)}><input type="email" defaultValue={email} readOnly={Boolean(email)} {...attrs('email')} autoComplete="email" /></Field>
          <Field id="phone" label={tl(T.phone)}><input type="tel" {...attrs('phone')} autoComplete="tel" /></Field>
          <Field id="website" label={tl(T.website)}><input type="url" placeholder="https://" {...attrs('website')} autoComplete="url" /></Field>
          <Field id="propertyType" label={tl(T.property)}><input {...attrs('propertyType')} /></Field>
          <Field id="countries" label={tl(T.countries)}><input {...attrs('countries')} defaultValue="Spain" /></Field>
          <Field id="cities" label={tl(T.cities)}><input {...attrs('cities')} defaultValue="Ceuta" /></Field>
          <Field id="locationCount" label={tl(T.locations)}><input type="number" min="1" {...attrs('locationCount')} defaultValue="1" /></Field>
          <Field id="screenCount" label={tl(T.screens)}><input type="number" min="0" {...attrs('screenCount')} defaultValue="0" /></Field>
          <div className="mn-span2"><Field id="existingHardware" label={tl(T.hardware)}><input {...attrs('existingHardware')} /></Field></div>
          <Field id="screenSizes" label={tl(T.sizes)}><input {...attrs('screenSizes')} placeholder='e.g. 55" · 1× 98"' /></Field>
          <Field id="resolution" label={tl(T.resolution)}><input {...attrs('resolution')} placeholder="1920×1080" /></Field>
          <fieldset className="mn-fieldset mn-span2"><legend>{tl(T.formats)}</legend>
            {([['image', T.image], ['video', T.video], ['html5', T.html5], ['web-banner', T.banner]] as [string, Dict][]).map(([v, l]) => <label key={v} className="mn-check mn-chip"><input type="checkbox" name="mediaFormats" value={v} /> {tl(l)}</label>)}</fieldset>
          <Field id="operatingHours" label={tl(T.hours)}><input {...attrs('operatingHours')} placeholder="Mon–Sun 08:00–23:00" /></Field>
          <Field id="connectivity" label={tl(T.conn)}><select {...attrs('connectivity')} defaultValue=""><option value="">{tl(T.choose)}</option>{T.connOpts.map(([v, l]) => <option key={v} value={v}>{tl(l)}</option>)}</select></Field>
          <Field id="visitorVolume" label={tl(T.volume)}><input {...attrs('visitorVolume')} /></Field>
          <Field id="signageSoftware" label={tl(T.software)}><input {...attrs('signageSoftware')} /></Field>
          <fieldset className="mn-fieldset mn-span2"><legend>{tl(T.permitted)}</legend>{adCategories.map((k) => <label key={k} className="mn-check mn-chip"><input type="checkbox" name="permittedCategories" value={k} /> {tl(T.catLabels[k])}</label>)}</fieldset>
          <fieldset className="mn-fieldset mn-span2"><legend>{tl(T.restricted)}</legend>{adCategories.map((k) => <label key={k} className="mn-check mn-chip"><input type="checkbox" name="restrictedCategories" value={k} /> {tl(T.catLabels[k])}</label>)}</fieldset>
          <Field id="commercialModel" label={tl(T.model)}><select {...attrs('commercialModel')} defaultValue=""><option value="">{tl(T.choose)}</option>{T.modelOpts.map(([v, l]) => <option key={v} value={v}>{tl(l)}</option>)}</select></Field>
        </div>

        {industry === 'hotel' && (
          <fieldset className="mn-fieldset mn-hotel"><legend>{tl(T.hotelTitle)}</legend>
            <div className="mn-grid-form">
              <Field id="rooms" label={tl(T.rooms)}><input type="number" min="1" name="rooms" id="rooms" /></Field>
              <Field id="tvModels" label={tl(T.tvModels)}><input name="tvModels" id="tvModels" /></Field>
              <Field id="tvOperatingSystems" label={tl(T.tvOs)}><input name="tvOperatingSystems" id="tvOperatingSystems" placeholder="Android TV, webOS, Tizen…" /></Field>
              <Field id="iptv" label={tl(T.iptv)}><input name="iptv" id="iptv" /></Field>
              <Field id="hospitalityTvInterest" label={tl(T.htv)}><select name="hospitalityTvInterest" id="hospitalityTvInterest" defaultValue=""><option value="">{tl(T.choose)}</option><option value="yes">{tl(T.yes)}</option><option value="maybe">{tl(T.maybe)}</option><option value="no">{tl(T.no)}</option></select></Field>
            </div>
          </fieldset>
        )}

        <div className="mn-field"><label htmlFor="notes">{tl(T.notes)}</label><textarea id="notes" name="notes" rows={3} /></div>
        <input className="mn-hp" name="website_hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <label className={`mn-check${errors.privacyAccepted ? ' has-error' : ''}`}><input type="checkbox" name="privacyAccepted" aria-invalid={errors.privacyAccepted ? true : undefined} /> <span>{tl(T.consent)}</span></label>
        {errors.privacyAccepted && <p className="mn-error" role="alert">{err('privacyAccepted')}</p>}
        <details className="mn-privacy-box"><summary>{tl(T.privacyTitle)}</summary><p>{tl(T.privacyText)}</p></details>
        <div aria-live="polite" className="mn-live">{note && <p className="mn-error">{note}</p>}</div>
        <button className="mn-btn" disabled={busy}>{busy ? tl(T.sending) : tl(T.submit)}</button>
      </form>
    </section>
    </FormCtx.Provider>
  );
}
