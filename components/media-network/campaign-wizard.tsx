'use client';

import { localized, copyFor } from '@/lib/media-network/localize';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { adCategories, type ChannelDef, industryOptions } from '@/lib/media-network/catalog';
import { campaignSchema } from '@/lib/media-network/schemas';
import { channelAction, statusLabels, type AvailabilityStatus, type ChannelKey } from '@/lib/media-network/types';
import { mnPath, type Lang } from '@/lib/media-network/routes';

type Dict = { en: string; es: string };
const D = (en: string, es: string): Dict => ({ en, es });

const T = {
  steps: [D('Company', 'Empresa'), D('Campaign', 'Campaña'), D('Schedule & budget', 'Calendario y presupuesto'), D('Creatives', 'Creatividades'), D('Review & send', 'Revisar y enviar')],
  stepOf: D('Step', 'Paso'), of: D('of', 'de'),
  back: D('Back', 'Atrás'), next: D('Continue', 'Continuar'), save: D('Save draft', 'Guardar borrador'), saved: D('Draft saved', 'Borrador guardado'),
  resume: D('You have a saved draft on this device.', 'Tiene un borrador guardado en este dispositivo.'), resumeBtn: D('Resume draft', 'Reanudar borrador'), discard: D('Start over', 'Empezar de nuevo'),
  companyName: D('Company name', 'Nombre de la empresa'), regNo: D('Company registration number (if applicable)', 'Nº de registro mercantil (si procede)'), vat: D('VAT / tax ID (if applicable)', 'NIF / IVA (si procede)'),
  companyCountry: D('Country of registration', 'País de registro'), contactName: D('Contact person', 'Persona de contacto'), email: D('Business email', 'Correo electrónico profesional'),
  emailLocked: D('This address is used to verify and resume your draft. To use another one, start a new request.', 'Esta dirección se usa para verificar y reanudar su borrador. Para usar otra, inicie una nueva solicitud.'),
  phone: D('Telephone', 'Teléfono'), website: D('Website (optional)', 'Sitio web (opcional)'), industry: D('Industry', 'Sector'),
  campaignName: D('Campaign name', 'Nombre de la campaña'), objective: D('Campaign objective', 'Objetivo de la campaña'), category: D('Advertising category', 'Categoría publicitaria'),
  categoryHint: D('Gambling, political, adult and tobacco/vaping advertising go to manual compliance review.', 'La publicidad de juego, política, adultos y tabaco/vapeo pasa a revisión manual de cumplimiento.'),
  channels: D('Advertising channels', 'Canales publicitarios'), channelsHint: D('You can combine several channels in one campaign.', 'Puede combinar varios canales en una misma campaña.'),
  country: D('Country', 'País'), city: D('City', 'Ciudad'), locations: D('Preferred locations (optional)', 'Ubicaciones preferidas (opcional)'), audience: D('Target audience (optional)', 'Público objetivo (opcional)'),
  start: D('Start date and time', 'Fecha y hora de inicio'), end: D('End date and time', 'Fecha y hora de fin'), tz: D('Time zone', 'Zona horaria'),
  tzHint: D('Dates are read in this time zone and stored in UTC; daylight-saving changes are handled for you.', 'Las fechas se interpretan en esta zona horaria y se guardan en UTC; los cambios de horario de verano se gestionan automáticamente.'),
  hours: D('Preferred display hours', 'Horario de emisión preferido'), allDay: D('Any time the venue is open', 'Cualquier hora en que el local esté abierto'), custom: D('Only between…', 'Solo entre…'),
  from: D('From', 'Desde'), to: D('To', 'Hasta'),
  frequency: D('Preferred frequency', 'Frecuencia preferida'), low: D('Low', 'Baja'), standard: D('Standard', 'Estándar'), high: D('High', 'Alta'), exclusive: D('Exclusive (share of time)', 'Exclusiva (cuota de tiempo)'),
  budget: D('Estimated budget (optional)', 'Presupuesto estimado (opcional)'), currency: D('Currency', 'Moneda'), dest: D('Destination URL (optional)', 'URL de destino (opcional)'),
  design: D('I need help designing my advertisement', 'Necesito ayuda para diseñar mi anuncio'), instr: D('Additional instructions (optional)', 'Instrucciones adicionales (opcional)'),
  uploadTitle: D('Upload your advertising material', 'Suba su material publicitario'),
  uploadText: D('Images, video (MP4) and PDF documents. Each file is checked by its real content, scanned for malware and compared with the requirements of your channels.', 'Imágenes, vídeo (MP4) y documentos PDF. Cada archivo se comprueba por su contenido real, se analiza en busca de malware y se compara con los requisitos de sus canales.'),
  needSave: D('Saving your draft first…', 'Guardando primero su borrador…'), uploading: D('Uploading…', 'Subiendo…'), remove: D('Remove', 'Quitar'),
  noFiles: D('No files yet. If you need help creating the ad, tick “design assistance” and continue.', 'Aún no hay archivos. Si necesita ayuda para crear el anuncio, marque «ayuda de diseño» y continúe.'),
  fileOk: D('Meets the requirements', 'Cumple los requisitos'), fileIssues: D('Needs changes', 'Requiere cambios'), scanPending: D('Malware scan pending', 'Análisis antimalware pendiente'), scanClean: D('Scanned: clean', 'Analizado: sin amenazas'),
  uploadErrors: { type: D('That file type is not accepted.', 'Ese tipo de archivo no se acepta.'), tooLarge: D('That file is too large.', 'Ese archivo es demasiado grande.'), empty: D('That file is empty.', 'Ese archivo está vacío.'), infected: D('That file was rejected by the malware scan.', 'El análisis antimalware ha rechazado ese archivo.'), tooManyFiles: D('Too many files for one campaign.', 'Demasiados archivos para una campaña.'), generic: D('Upload failed. Please try again.', 'Error al subir. Inténtelo de nuevo.') },
  disclosure: D('I understand my advertisement will be labelled as sponsored content.', 'Entiendo que mi anuncio se identificará como contenido patrocinado.'),
  privacy: D('I have read the privacy information below and agree that SaaSolution SL may use these details to review and quote my request.', 'He leído la información de privacidad que figura debajo y acepto que SaaSolution SL use estos datos para revisar y presupuestar mi solicitud.'),
  privacyTitle: D('How we use your data', 'Cómo usamos sus datos'),
  privacyText: D('Controller: SaaSolution SL, Ceuta, Spain. Purpose: to verify, review, quote and, if you accept, run your advertising campaign. Legal basis: pre-contractual measures at your request and, for the contact email, your consent. Drafts you never verify are deleted automatically after a short period. We do not profile visitors. You can request access, correction or deletion at hello@saasolution.es and complain to the Spanish Data Protection Agency (AEPD).', 'Responsable: SaaSolution SL, Ceuta, España. Finalidad: verificar, revisar, presupuestar y, si lo acepta, ejecutar su campaña publicitaria. Base jurídica: medidas precontractuales a petición suya y, para el correo de contacto, su consentimiento. Los borradores que no verifique se eliminan automáticamente pasado un tiempo breve. No elaboramos perfiles de visitantes. Puede solicitar el acceso, la rectificación o la supresión en hello@saasolution.es y reclamar ante la Agencia Española de Protección de Datos (AEPD).'),
  reviewTitle: D('Check your request', 'Revise su solicitud'),
  nothingBooked: D('Submitting sends a request for review. Nothing is published, booked or charged. If inventory or pricing is not available yet, you will receive a quotation instead of a booking confirmation.', 'Al enviar, se envía una solicitud de revisión. No se publica, reserva ni cobra nada. Si el inventario o los precios aún no están disponibles, recibirá un presupuesto en lugar de una confirmación de reserva.'),
  verifyTitle: D('Verify your email', 'Verifique su correo'), sendCode: D('Send verification code', 'Enviar código de verificación'), code: D('6-digit code', 'Código de 6 dígitos'), confirm: D('Confirm code', 'Confirmar código'),
  verified: D('Email verified', 'Correo verificado'), codeSent: D('We sent a code to your email. It expires in 15 minutes.', 'Le hemos enviado un código por correo. Caduca en 15 minutos.'),
  devMode: D('Development mode: no email service is configured, so the code is shown here:', 'Modo de desarrollo: no hay servicio de correo configurado, por lo que el código se muestra aquí:'),
  submit: D('Submit request', 'Enviar solicitud'), submitting: D('Sending…', 'Enviando…'),
  doneTitle: D('Request received', 'Solicitud recibida'), reference: D('Your reference', 'Su referencia'),
  doneQuote: D('Because some inventory or prices are not available yet, this is a quotation request. We will contact you with a quotation.', 'Como parte del inventario o de los precios aún no está disponible, esta es una solicitud de presupuesto. Nos pondremos en contacto con usted con un presupuesto.'),
  doneBooking: D('Our team will review your campaign and creatives and contact you with availability and a quotation. Nothing is published until you accept and everything is approved.', 'Nuestro equipo revisará su campaña y sus creatividades y se pondrá en contacto con usted con la disponibilidad y un presupuesto. No se publica nada hasta que usted lo acepte y todo esté aprobado.'),
  portalHint: D('Follow your request, accept your quotation and add files in your customer portal — sign in with this email address.', 'Siga su solicitud, acepte su presupuesto y añada archivos en su portal de clientes: acceda con este correo.'),
  portalLink: D('Open the customer portal', 'Abrir el portal de clientes'),
  doneManual: D('Your category requires an additional manual compliance review.', 'Su categoría requiere una revisión manual adicional de cumplimiento.'),
  summary: { channels: D('Channels', 'Canales'), dates: D('Dates', 'Fechas'), budget: D('Budget', 'Presupuesto'), files: D('Files', 'Archivos') },
  fixErrors: D('Please correct the highlighted fields.', 'Corrija los campos marcados.'),
  errors: {
    required: D('This field is required.', 'Este campo es obligatorio.'), tooLong: D('Too long.', 'Demasiado largo.'), email: D('Enter a valid email address.', 'Introduzca un correo válido.'), url: D('Enter a full URL starting with https://', 'Introduzca una URL completa que empiece por https://'),
    datetime: D('Choose a date and time.', 'Elija fecha y hora.'), time: D('Use HH:MM.', 'Use HH:MM.'), phone: D('Enter a valid phone number.', 'Introduzca un teléfono válido.'), timezone: D('Choose a time zone.', 'Elija una zona horaria.'),
    currency: D('Choose a currency.', 'Elija una moneda.'), channels: D('Choose at least one channel.', 'Elija al menos un canal.'), consent: D('Consent is required to continue.', 'Se requiere consentimiento para continuar.'),
    disclosure: D('Please confirm the sponsored-content label.', 'Confirme la etiqueta de contenido patrocinado.'), endBeforeStart: D('The end must be after the start.', 'El fin debe ser posterior al inicio.'),
  } as Record<string, Dict>,
  server: { unverified: D('Please verify your email first.', 'Verifique primero su correo.'), no_creative: D('Upload at least one creative or tick “design assistance”.', 'Suba al menos una creatividad o marque «ayuda de diseño».'), bad_creative: D('Your files do not meet the channel requirements. Fix them or tick “design assistance”.', 'Sus archivos no cumplen los requisitos de los canales. Corríjalos o marque «ayuda de diseño».'), channel_closed: D('One of the selected channels is not accepting campaigns right now.', 'Alguno de los canales seleccionados no acepta campañas ahora mismo.'), killed: D('Submissions are temporarily paused.', 'Los envíos están temporalmente pausados.'), generic: D('Something went wrong. Your draft is saved; please try again.', 'Algo ha salido mal. Su borrador está guardado; inténtelo de nuevo.'), rateLimit: D('Too many attempts. Please wait a few minutes.', 'Demasiados intentos. Espere unos minutos.'), invalidCode: D('That code is not right.', 'Ese código no es correcto.'), expired: D('That code has expired. Send a new one.', 'Ese código ha caducado. Envíe uno nuevo.'), locked: D('Too many wrong codes. Send a new code later.', 'Demasiados códigos erróneos. Envíe un código nuevo más tarde.'), mailNotConfigured: D('Email verification is not available right now. Please write to hello@saasolution.es.', 'La verificación por correo no está disponible ahora. Escriba a hello@saasolution.es.') } as Record<string, Dict>,
  industries: { hospitality: D('Hospitality & tourism', 'Hostelería y turismo'), retail: D('Retail', 'Comercio'), 'food-drink': D('Food & drink', 'Alimentación y bebidas'), tourism: D('Tourism & leisure', 'Turismo y ocio'), services: D('Local services', 'Servicios locales'), 'real-estate': D('Real estate', 'Inmobiliaria'), automotive: D('Automotive', 'Automoción'), technology: D('Technology', 'Tecnología'), education: D('Education', 'Educación'), 'public-sector': D('Public sector', 'Sector público'), other: D('Other', 'Otro') } as Record<string, Dict>,
  categories: { 'food-drink': D('Food & drink', 'Alimentación y bebidas'), retail: D('Retail', 'Comercio'), 'tourism-leisure': D('Tourism & leisure', 'Turismo y ocio'), 'local-services': D('Local services', 'Servicios locales'), 'real-estate': D('Real estate', 'Inmobiliaria'), automotive: D('Automotive', 'Automoción'), finance: D('Finance (regulated)', 'Finanzas (regulado)'), 'health-wellness': D('Health & wellness (regulated)', 'Salud y bienestar (regulado)'), education: D('Education', 'Educación'), technology: D('Technology', 'Tecnología'), events: D('Events', 'Eventos'), 'public-institutional': D('Public / institutional', 'Público / institucional'), alcohol: D('Alcohol (restricted)', 'Alcohol (restringido)'), gambling: D('Gambling (restricted)', 'Juego (restringido)'), political: D('Political (restricted)', 'Político (restringido)'), adult: D('Adult (restricted)', 'Adultos (restringido)'), 'tobacco-vaping': D('Tobacco & vaping (restricted)', 'Tabaco y vapeo (restringido)') } as Record<string, Dict>,
};

const zones = ['Europe/Madrid', 'Africa/Ceuta', 'Atlantic/Canary', 'Europe/London', 'Europe/Lisbon', 'Europe/Paris', 'Europe/Berlin', 'Europe/Amsterdam', 'Africa/Casablanca', 'UTC'];
const currencies = ['EUR', 'GBP', 'USD', 'MAD'];
const STORAGE = 'mn-draft-v1';

type State = {
  company: { name: string; registrationNumber: string; vatNumber: string; country: string };
  contact: { name: string; email: string; phone: string; website: string };
  industry: string; category: string; campaignName: string; objective: string; channels: ChannelKey[];
  country: string; city: string; preferredLocations: string; audience: string;
  startLocal: string; endLocal: string; timeZone: string; allDay: boolean; hoursFrom: string; hoursTo: string;
  frequency: string; budget: string; currency: string; destinationUrl: string; instructions: string; designAssistance: boolean;
  sponsoredDisclosure: boolean; privacyAccepted: boolean;
};
const blank: State = {
  company: { name: '', registrationNumber: '', vatNumber: '', country: 'Spain' }, contact: { name: '', email: '', phone: '', website: '' },
  industry: '', category: '', campaignName: '', objective: '', channels: [], country: 'Spain', city: 'Ceuta', preferredLocations: '', audience: '',
  startLocal: '', endLocal: '', timeZone: 'Europe/Madrid', allDay: true, hoursFrom: '09:00', hoursTo: '21:00', frequency: 'standard', budget: '', currency: 'EUR',
  destinationUrl: '', instructions: '', designAssistance: false, sponsoredDisclosure: false, privacyAccepted: false,
};

const emptyToUndef = (v: string) => (v.trim() === '' ? undefined : v.trim());
function toPayload(s: State) {
  return {
    company: { name: s.company.name, registrationNumber: emptyToUndef(s.company.registrationNumber), vatNumber: emptyToUndef(s.company.vatNumber), country: s.company.country },
    contact: { name: s.contact.name, email: s.contact.email, phone: s.contact.phone, website: emptyToUndef(s.contact.website) },
    industry: s.industry, category: s.category, campaignName: s.campaignName, objective: s.objective, channels: s.channels,
    country: s.country, city: s.city, preferredLocations: emptyToUndef(s.preferredLocations), audience: emptyToUndef(s.audience),
    startLocal: s.startLocal, endLocal: s.endLocal, timeZone: s.timeZone,
    displayHours: s.allDay ? [] : [{ start: s.hoursFrom, end: s.hoursTo }],
    frequency: s.frequency, budget: s.budget.trim() === '' ? undefined : Number(s.budget), currency: s.currency,
    destinationUrl: emptyToUndef(s.destinationUrl), instructions: emptyToUndef(s.instructions), designAssistance: s.designAssistance,
    sponsoredDisclosure: s.sponsoredDisclosure, privacyAccepted: s.privacyAccepted,
  };
}
function fromPayload(d: Record<string, unknown>): State {
  const g = d as Record<string, never> & { company?: Record<string, string>; contact?: Record<string, string>; displayHours?: { start: string; end: string }[] };
  const hours = g.displayHours?.[0];
  return {
    ...blank, ...(d as Partial<State>),
    company: { ...blank.company, ...(g.company ?? {}) }, contact: { ...blank.contact, ...(g.contact ?? {}) },
    allDay: !hours, hoursFrom: hours?.start ?? blank.hoursFrom, hoursTo: hours?.end ?? blank.hoursTo,
    budget: d.budget === undefined ? '' : String(d.budget), channels: (d.channels as ChannelKey[]) ?? [],
  };
}

const stepFields: string[][] = [
  ['company.name', 'company.registrationNumber', 'company.vatNumber', 'company.country', 'contact.name', 'contact.email', 'contact.phone', 'contact.website', 'industry'],
  ['campaignName', 'objective', 'category', 'channels', 'country', 'city', 'preferredLocations', 'audience'],
  ['startLocal', 'endLocal', 'timeZone', 'displayHours', 'frequency', 'budget', 'currency', 'destinationUrl', 'instructions', 'designAssistance'],
  [],
  ['sponsoredDisclosure', 'privacyAccepted'],
];

type Creative = { id: string; filename: string; mime: string; bytes: number; width?: number; height?: number; issues: string[]; scan: string };
type Done = { reference: string; kind: 'booking_request' | 'quotation_request'; manualReview: boolean; selfService?:boolean };

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className={`mn-field${error ? ' has-error' : ''}`}><label htmlFor={id}>{label}</label>{children}{hint && <p id={`${id}-h`} className="mn-hint">{hint}</p>}{error && <p id={`${id}-e`} className="mn-error" role="alert">{error}</p>}</div>
  );
}

export function CampaignWizard({ lang, statuses,choices:channels, email }: { lang: Lang; statuses: Record<ChannelKey, AvailabilityStatus>;choices:ChannelDef[]; email?:string }) {
  const tl = (d: Dict) => localized(d, lang);
  const [s, setS] = useState<State>(() => ({...blank, contact:{...blank.contact, email:email ?? blank.contact.email}}));
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState<{ id: string; token: string } | null>(null);
  const [resumable, setResumable] = useState<{ id: string; token: string } | null>(null);
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [verified, setVerified] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [zoneOptions, setZoneOptions] = useState(zones);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const set = useCallback(<K extends keyof State>(k: K, v: State[K]) => setS((p) => ({ ...p, [k]: v })), []);
  const setNested = (group: 'company' | 'contact', k: string, v: string) => setS((p) => ({ ...p, [group]: { ...p[group], [k]: v } }));

  // Preselect channel from the link on a channel page; detect saved draft; add the visitor's own time zone.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const ch = new URLSearchParams(window.location.search).get('channel') as ChannelKey | null;
      if (ch && channels.some((c) => c.key === ch)) setS((p) => ({ ...p, channels: [ch] }));
      try { const raw = window.localStorage.getItem(STORAGE); if (raw) setResumable(JSON.parse(raw)); } catch { /* ignore */ }
      const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (local && !zones.includes(local)) setZoneOptions([local, ...zones]);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [channels]);
  useEffect(() => { headingRef.current?.focus(); }, [step, done]);

  const api = useCallback(async (path: string, init: RequestInit & { token?: string } = {}) => {
    const { token, ...rest } = init;
    const res = await fetch(`/api/media-network${path}`, { ...rest, headers: { ...(rest.body && !(rest.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...(token ? { 'x-draft-token': token } : {}) } });
    let json: Record<string, unknown> = {};
    try { json = await res.json(); } catch { /* empty */ }
    return { ok: res.ok, status: res.status, json };
  }, []);

  const validate = useCallback((forStep: number) => {
    const parsed = campaignSchema.safeParse(toPayload(s));
    const out: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const path = issue.path.join('.');
        const key = stepFields[forStep].find((f) => path === f || path.startsWith(`${f}.`));
        if (key && !out[key]) out[key] = issue.message in T.errors ? issue.message : 'required';
        if (key === 'displayHours') out.displayHours = 'time';
      }
    }
    setErrors(out);
    return Object.keys(out).length === 0;
  }, [s]);

  async function ensureDraft(): Promise<{ id: string; token: string } | null> {
    const payload = toPayload(s);
    if (draft) {
      const r = await api(`/campaigns/${draft.id}`, { method: 'PUT', body: JSON.stringify({ data: payload }), token: draft.token });
      return r.ok ? draft : null;
    }
    const r = await api('/campaigns', { method: 'POST', body: JSON.stringify({ email: s.contact.email, data: payload }) });
    if (!r.ok) { setNote(tl(r.status === 429 ? T.server.rateLimit : T.server.generic)); return null; }
    const d = { id: String(r.json.id), token: String(r.json.draftToken) };
    setDraft(d);
    try { window.localStorage.setItem(STORAGE, JSON.stringify(d)); } catch { /* storage may be blocked */ }
    return d;
  }

  async function resume() {
    if (!resumable) return;
    setBusy(true);
    const r = await api(`/campaigns/${resumable.id}`, { token: resumable.token });
    if (r.ok && r.json.status === 'draft') {
      setS(fromPayload(r.json.data as Record<string, unknown>));
      setDraft(resumable); setCreatives((r.json.creatives as Creative[]) ?? []); setVerified(Boolean(r.json.emailVerified));
      setS((p) => ({ ...p, contact: { ...p.contact, email: String(r.json.email) } }));
      setResumable(null);
    } else { window.localStorage.removeItem(STORAGE); setResumable(null); }
    setBusy(false);
  }

  async function next() {
    if (!validate(step)) { setNote(tl(T.fixErrors)); return; }
    setNote(''); setBusy(true);
    const d = await ensureDraft();
    setBusy(false);
    if (!d) { setNote((n) => n || tl(T.server.generic)); return; }
    setStep((x) => x + 1);
  }

  async function saveDraft() {
    if (!s.contact.email) { setNote(tl(T.errors.email)); return; }
    setBusy(true);
    const d = await ensureDraft();
    setBusy(false);
    setNote(d ? tl(T.saved) : tl(T.server.generic));
  }

  async function upload(files: File[]) {
    if (files.length === 0) return;
    setBusy(true); setNote('');
    const d = await ensureDraft();
    if (!d) { setBusy(false); return; }
    for (const file of files) {
      const form = new FormData(); form.append('file', file);
      const r = await api(`/campaigns/${d.id}/uploads`, { method: 'POST', body: form, token: d.token });
      if (r.ok) setCreatives((c) => [...c, r.json as unknown as Creative]);
      else { const e = String(r.json.error ?? 'generic'); setNote(tl((T.uploadErrors as Record<string, Dict>)[e] ?? T.uploadErrors.generic)); }
    }
    setBusy(false);
  }
  async function removeCreative(id: string) {
    if (!draft) return;
    const r = await api(`/campaigns/${draft.id}/uploads?creativeId=${encodeURIComponent(id)}`, { method: 'DELETE', token: draft.token });
    if (r.ok) setCreatives((c) => c.filter((x) => x.id !== id));
  }

  async function sendCode() {
    if (!draft) return;
    setBusy(true); setNote('');
    await api(`/campaigns/${draft.id}`, { method: 'PUT', body: JSON.stringify({ data: toPayload(s) }), token: draft.token });
    const r = await api(`/campaigns/${draft.id}/verify`, { method: 'POST', body: JSON.stringify({ action: 'send', locale: lang }), token: draft.token });
    setBusy(false);
    if (r.ok) { setCodeSent(true); setDevCode((r.json.devCode as string) ?? null); setNote(tl(T.codeSent)); }
    else setNote(tl(T.server[String(r.json.error)] ?? (r.status === 429 ? T.server.rateLimit : T.server.generic)));
  }
  async function confirmCode(code: string) {
    if (!draft) return;
    setBusy(true);
    const r = await api(`/campaigns/${draft.id}/verify`, { method: 'POST', body: JSON.stringify({ action: 'confirm', code }), token: draft.token });
    setBusy(false);
    if (r.ok) { setVerified(true); setNote(''); }
    else { const e = String(r.json.error); setNote(tl(e === 'expired' ? T.server.expired : e === 'locked' ? T.server.locked : T.server.invalidCode)); }
  }
  async function submit() {
    if (!draft || !validate(4)) { setNote(tl(T.fixErrors)); return; }
    setBusy(true); setNote('');
    await api(`/campaigns/${draft.id}`, { method: 'PUT', body: JSON.stringify({ data: toPayload(s) }), token: draft.token });
    const r = await api(`/campaigns/${draft.id}/submit`, { method: 'POST', token: draft.token });
    setBusy(false);
    if (r.ok) { setDone(r.json as unknown as Done); try { window.localStorage.removeItem(STORAGE); } catch { /* ignore */ } return; }
    if (r.json.error === 'validation') { setNote(tl(T.fixErrors)); setStep(0); return; }
    setNote(tl(T.server[String(r.json.error)] ?? T.server.generic));
  }

  const summary = useMemo(() => channels.filter((c) => s.channels.includes(c.key)).map((c) => localized(c.name, lang)).join(', '), [s.channels, lang,channels]);
  const fieldErr = (k: string) => (errors[k] ? tl(T.errors[errors[k]] ?? T.errors.required) : undefined);
  const inputProps = (id: string, value: string, onChange: (v: string) => void, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => ({
    id, value, onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value), 'aria-invalid': errors[id] ? true : undefined,
    'aria-describedby': [errors[id] ? `${id}-e` : '', id === 'contact.email' && draft ? `${id}-h` : ''].filter(Boolean).join(' ') || undefined, ...extra,
  });

  if (done) {
    return (
      <section className="mn-section mn-wizard mn-success-panel" aria-live="polite">
        <h2 ref={headingRef} tabIndex={-1}>{tl(T.doneTitle)}</h2>
        <p className="mn-ref">{tl(T.reference)}: <strong>{done.reference}</strong></p>
        <p>{done.selfService ? (copyFor(lang, 'Open the portal to select placements, review pricing and reserve your sandbox campaign.', 'Abra el portal para seleccionar espacios, revisar el precio y reservar su campaña de prueba.')) : done.kind === 'quotation_request' ? tl(T.doneQuote) : tl(T.doneBooking)}</p>
        {done.manualReview && <p className="mn-note">{tl(T.doneManual)}</p>}
        <p>{tl(T.portalHint)} <a href={mnPath(lang, 'portal')}>{tl(T.portalLink)}</a></p>
      </section>
    );
  }

  return (
    <section className="mn-section mn-wizard" aria-labelledby="wiz-h">
      {resumable && !draft && (
        <div className="mn-banner" role="status"><span>{tl(T.resume)}</span>
          <button type="button" className="mn-btn mn-btn-small" onClick={resume} disabled={busy}>{tl(T.resumeBtn)}</button>
          <button type="button" className="mn-link" onClick={() => { window.localStorage.removeItem(STORAGE); setResumable(null); }}>{tl(T.discard)}</button></div>
      )}
      <ol className="mn-progress" aria-label={`${tl(T.stepOf)} ${step + 1} ${tl(T.of)} ${T.steps.length}`}>
        {T.steps.map((st, i) => <li key={i} aria-current={i === step ? 'step' : undefined} className={i < step ? 'done' : i === step ? 'current' : ''}><span>{i + 1}</span>{tl(st)}</li>)}
      </ol>
      <h2 id="wiz-h" ref={headingRef} tabIndex={-1}>{tl(T.stepOf)} {step + 1} {tl(T.of)} {T.steps.length}: {tl(T.steps[step])}</h2>

      {step === 0 && (
        <div className="mn-grid-form">
          <Field id="company.name" label={tl(T.companyName)} error={fieldErr('company.name')}><input {...inputProps('company.name', s.company.name, (v) => setNested('company', 'name', v), { autoComplete: 'organization', required: true })} /></Field>
          <Field id="company.country" label={tl(T.companyCountry)} error={fieldErr('company.country')}><input {...inputProps('company.country', s.company.country, (v) => setNested('company', 'country', v), { autoComplete: 'country-name' })} /></Field>
          <Field id="company.registrationNumber" label={tl(T.regNo)} error={fieldErr('company.registrationNumber')}><input {...inputProps('company.registrationNumber', s.company.registrationNumber, (v) => setNested('company', 'registrationNumber', v))} /></Field>
          <Field id="company.vatNumber" label={tl(T.vat)} error={fieldErr('company.vatNumber')}><input {...inputProps('company.vatNumber', s.company.vatNumber, (v) => setNested('company', 'vatNumber', v))} /></Field>
          <Field id="contact.name" label={tl(T.contactName)} error={fieldErr('contact.name')}><input {...inputProps('contact.name', s.contact.name, (v) => setNested('contact', 'name', v), { autoComplete: 'name' })} /></Field>
          <Field id="contact.email" label={tl(T.email)} error={fieldErr('contact.email')} hint={draft ? tl(T.emailLocked) : undefined}><input type="email" {...inputProps('contact.email', s.contact.email, (v) => setNested('contact', 'email', v), { autoComplete: 'email', readOnly: Boolean(draft || email) })} /></Field>
          <Field id="contact.phone" label={tl(T.phone)} error={fieldErr('contact.phone')}><input type="tel" {...inputProps('contact.phone', s.contact.phone, (v) => setNested('contact', 'phone', v), { autoComplete: 'tel' })} /></Field>
          <Field id="contact.website" label={tl(T.website)} error={fieldErr('contact.website')}><input type="url" {...inputProps('contact.website', s.contact.website, (v) => setNested('contact', 'website', v), { autoComplete: 'url', placeholder: 'https://' })} /></Field>
          <Field id="industry" label={tl(T.industry)} error={fieldErr('industry')}>
            <select id="industry" value={s.industry} onChange={(e) => set('industry', e.target.value)} aria-invalid={errors.industry ? true : undefined}>
              <option value="">—</option>{industryOptions.map((o) => <option key={o} value={o}>{tl(T.industries[o])}</option>)}
            </select></Field>
        </div>
      )}

      {step === 1 && (
        <div className="mn-grid-form">
          <Field id="campaignName" label={tl(T.campaignName)} error={fieldErr('campaignName')}><input {...inputProps('campaignName', s.campaignName, (v) => set('campaignName', v))} /></Field>
          <Field id="category" label={tl(T.category)} error={fieldErr('category')} hint={tl(T.categoryHint)}>
            <select id="category" value={s.category} onChange={(e) => set('category', e.target.value)} aria-invalid={errors.category ? true : undefined}><option value="">—</option>{adCategories.map((o) => <option key={o} value={o}>{tl(T.categories[o])}</option>)}</select></Field>
          <div className="mn-span2"><Field id="objective" label={tl(T.objective)} error={fieldErr('objective')}><textarea id="objective" rows={3} value={s.objective} onChange={(e) => set('objective', e.target.value)} aria-invalid={errors.objective ? true : undefined} /></Field></div>
          <fieldset className="mn-span2 mn-fieldset" aria-describedby="channels-hint">
            <legend>{tl(T.channels)}</legend><p id="channels-hint" className="mn-hint">{tl(T.channelsHint)}</p>
            <div className="mn-channel-pick">
              {channels.map((ch) => {
                const st = statuses[ch.key]; const action = channelAction(st); const disabled = action === 'none' || action === 'interest';
                return (
                  <label key={ch.key} className={`mn-pick${s.channels.includes(ch.key) ? ' on' : ''}${disabled ? ' off' : ''}`}>
                    <input type="checkbox" disabled={disabled} checked={s.channels.includes(ch.key)} onChange={(e) => set('channels', e.target.checked ? [...s.channels, ch.key] : s.channels.filter((k) => k !== ch.key))} />
                    <span><strong>{localized(ch.name, lang)}</strong><em className={`mn-badge mn-badge-${st}`}>{localized(statusLabels[st], lang)}</em>
                      <small>{action === 'quotation' ? localized(D('Quotation request — no onboarded inventory yet', 'Solicitud de presupuesto: aún sin inventario incorporado'), lang) : disabled ? localized(D('Not open for campaigns — register interest on its page', 'No abierto a campañas: registre su interés en su página'), lang) : ''}</small></span>
                  </label>
                );
              })}
            </div>
            {errors.channels && <p className="mn-error" role="alert">{fieldErr('channels')}</p>}
          </fieldset>
          <Field id="country" label={tl(T.country)} error={fieldErr('country')}><input {...inputProps('country', s.country, (v) => set('country', v))} /></Field>
          <Field id="city" label={tl(T.city)} error={fieldErr('city')}><input {...inputProps('city', s.city, (v) => set('city', v))} /></Field>
          <Field id="preferredLocations" label={tl(T.locations)} error={fieldErr('preferredLocations')}><input {...inputProps('preferredLocations', s.preferredLocations, (v) => set('preferredLocations', v))} /></Field>
          <Field id="audience" label={tl(T.audience)} error={fieldErr('audience')}><input {...inputProps('audience', s.audience, (v) => set('audience', v))} /></Field>
        </div>
      )}

      {step === 2 && (
        <div className="mn-grid-form">
          <Field id="startLocal" label={tl(T.start)} error={fieldErr('startLocal')}><input type="datetime-local" {...inputProps('startLocal', s.startLocal, (v) => set('startLocal', v))} /></Field>
          <Field id="endLocal" label={tl(T.end)} error={fieldErr('endLocal')}><input type="datetime-local" {...inputProps('endLocal', s.endLocal, (v) => set('endLocal', v))} /></Field>
          <Field id="timeZone" label={tl(T.tz)} error={fieldErr('timeZone')} hint={tl(T.tzHint)}>
            <select id="timeZone" value={s.timeZone} onChange={(e) => set('timeZone', e.target.value)}>{zoneOptions.map((z) => <option key={z}>{z}</option>)}</select></Field>
          <Field id="frequency" label={tl(T.frequency)}>
            <select id="frequency" value={s.frequency} onChange={(e) => set('frequency', e.target.value)}>{(['low', 'standard', 'high', 'exclusive'] as const).map((f) => <option key={f} value={f}>{tl(T[f])}</option>)}</select></Field>
          <fieldset className="mn-span2 mn-fieldset"><legend>{tl(T.hours)}</legend>
            <label className="mn-check"><input type="radio" name="hours" checked={s.allDay} onChange={() => set('allDay', true)} /> {tl(T.allDay)}</label>
            <label className="mn-check"><input type="radio" name="hours" checked={!s.allDay} onChange={() => set('allDay', false)} /> {tl(T.custom)}</label>
            {!s.allDay && <div className="mn-inline"><label>{tl(T.from)} <input type="time" value={s.hoursFrom} onChange={(e) => set('hoursFrom', e.target.value)} /></label><label>{tl(T.to)} <input type="time" value={s.hoursTo} onChange={(e) => set('hoursTo', e.target.value)} /></label></div>}
          </fieldset>
          <Field id="budget" label={tl(T.budget)} error={fieldErr('budget')}><input type="number" min="0" step="1" inputMode="decimal" {...inputProps('budget', s.budget, (v) => set('budget', v))} /></Field>
          <Field id="currency" label={tl(T.currency)} error={fieldErr('currency')}><select id="currency" value={s.currency} onChange={(e) => set('currency', e.target.value)}>{currencies.map((cu) => <option key={cu}>{cu}</option>)}</select></Field>
          <div className="mn-span2"><Field id="destinationUrl" label={tl(T.dest)} error={fieldErr('destinationUrl')}><input type="url" placeholder="https://" {...inputProps('destinationUrl', s.destinationUrl, (v) => set('destinationUrl', v))} /></Field></div>
          <div className="mn-span2"><Field id="instructions" label={tl(T.instr)} error={fieldErr('instructions')}><textarea id="instructions" rows={3} value={s.instructions} onChange={(e) => set('instructions', e.target.value)} /></Field></div>
          <label className="mn-check mn-span2"><input type="checkbox" checked={s.designAssistance} onChange={(e) => set('designAssistance', e.target.checked)} /> {tl(T.design)}</label>
        </div>
      )}

      {step === 3 && (
        <div>
          <p className="mn-lead-sm">{tl(T.uploadText)}</p>
          <div className="mn-field"><label htmlFor="files">{tl(T.uploadTitle)}</label>
            <input id="files" type="file" multiple accept="image/png,image/jpeg,image/webp,video/mp4,application/pdf" onChange={(e) => { const picked = Array.from(e.target.files ?? []); e.target.value = ''; void upload(picked); }} disabled={busy} /></div>
          {busy && <p role="status" className="mn-hint">{tl(T.uploading)}</p>}
          {creatives.length === 0 ? <p className="mn-hint">{tl(T.noFiles)}</p> : (
            <ul className="mn-files">{creatives.map((cr) => (
              <li key={cr.id} className={cr.issues.length ? 'bad' : 'good'}>
                <div><strong>{cr.filename}</strong> <span className="mn-hint">{cr.mime}{cr.width ? ` · ${cr.width}×${cr.height}` : ''} · {(cr.bytes / 1048576).toFixed(2)} MB</span></div>
                <div>{cr.issues.length ? <><b>{tl(T.fileIssues)}</b><ul>{cr.issues.map((i) => <li key={i}>{i}</li>)}</ul></> : <b>{tl(T.fileOk)}</b>} <span className="mn-hint">· {cr.scan === 'clean' ? tl(T.scanClean) : tl(T.scanPending)}</span></div>
                <button type="button" className="mn-link" onClick={() => removeCreative(cr.id)}>{tl(T.remove)}</button>
              </li>))}</ul>
          )}
        </div>
      )}

      {step === 4 && (
        <div>
          <h3>{tl(T.reviewTitle)}</h3>
          <dl className="mn-dl mn-review">
            <div><dt>{tl(T.companyName)}</dt><dd>{s.company.name}</dd></div>
            <div><dt>{tl(T.campaignName)}</dt><dd>{s.campaignName}</dd></div>
            <div><dt>{tl(T.summary.channels)}</dt><dd>{summary || '—'}</dd></div>
            <div><dt>{tl(T.summary.dates)}</dt><dd>{s.startLocal.replace('T', ' ')} → {s.endLocal.replace('T', ' ')} ({s.timeZone})</dd></div>
            <div><dt>{tl(T.summary.budget)}</dt><dd>{s.budget ? `${s.budget} ${s.currency}` : '—'}</dd></div>
            <div><dt>{tl(T.summary.files)}</dt><dd>{creatives.length}{s.designAssistance ? ` · ${tl(T.design)}` : ''}</dd></div>
          </dl>
          <p className="mn-callout">{tl(T.nothingBooked)}</p>
          <label className={`mn-check${errors.sponsoredDisclosure ? ' has-error' : ''}`}><input type="checkbox" checked={s.sponsoredDisclosure} onChange={(e) => set('sponsoredDisclosure', e.target.checked)} aria-invalid={errors.sponsoredDisclosure ? true : undefined} /> <span>{tl(T.disclosure)}</span></label>
          {errors.sponsoredDisclosure && <p className="mn-error" role="alert">{fieldErr('sponsoredDisclosure')}</p>}
          <label className={`mn-check${errors.privacyAccepted ? ' has-error' : ''}`}><input type="checkbox" checked={s.privacyAccepted} onChange={(e) => set('privacyAccepted', e.target.checked)} aria-invalid={errors.privacyAccepted ? true : undefined} /> <span>{tl(T.privacy)}</span></label>
          {errors.privacyAccepted && <p className="mn-error" role="alert">{fieldErr('privacyAccepted')}</p>}
          <details className="mn-privacy-box"><summary>{tl(T.privacyTitle)}</summary><p>{tl(T.privacyText)}</p></details>

          <div className="mn-verify">
            <h3>{tl(T.verifyTitle)}</h3>
            {verified ? <p role="status" className="mn-success">✓ {tl(T.verified)}</p> : (
              <>
                <button type="button" className="mn-btn mn-btn-ghost" onClick={sendCode} disabled={busy}>{tl(T.sendCode)}</button>
                {codeSent && (
                  <form className="mn-inline" onSubmit={(e) => { e.preventDefault(); void confirmCode(String(new FormData(e.currentTarget).get('code') ?? '')); }}>
                    <div className="mn-field"><label htmlFor="code">{tl(T.code)}</label><input id="code" name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" required /></div>
                    <button className="mn-btn" disabled={busy}>{tl(T.confirm)}</button>
                  </form>
                )}
                {devCode && <p className="mn-hint">{tl(T.devMode)} <code>{devCode}</code></p>}
              </>
            )}
          </div>
        </div>
      )}

      <div aria-live="polite" className="mn-live">{note && <p className={note === tl(T.saved) || note === tl(T.codeSent) ? 'mn-success' : 'mn-error'}>{note}</p>}</div>

      <div className="mn-nav-row">
        <button type="button" className="mn-btn mn-btn-ghost" onClick={() => { setNote(''); setErrors({}); setStep((x) => Math.max(0, x - 1)); }} disabled={step === 0 || busy}>{tl(T.back)}</button>
        <button type="button" className="mn-link" onClick={saveDraft} disabled={busy}>{tl(T.save)}</button>
        {step < 4 ? <button type="button" className="mn-btn" onClick={next} disabled={busy}>{tl(T.next)}</button>
          : <button type="button" className="mn-btn" onClick={submit} disabled={busy || !verified}>{busy ? tl(T.submitting) : tl(T.submit)}</button>}
      </div>
    </section>
  );
}
