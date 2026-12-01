import type { Lead, Outreach, Suppression } from './records.ts';
import type { IndustryKey } from './types.ts';
import { sha256 } from './security.ts';

/**
 * Outreach is never automatic. A template produces a DRAFT; a person with `outreach:approve` reviews it; only then can
 * a person with `outreach:send` send it — and only if the compliance gate passes.
 *
 * Spanish/EU rules this gate encodes (summary, not legal advice — have counsel confirm before first send):
 *  - LSSI (Ley 34/2002) art. 21: commercial emails need the recipient's prior consent, unless there is an existing
 *    contractual relationship and the message concerns similar products/services. B2B is NOT exempt.
 *  - Every message must identify the sender, be identifiable as commercial, and offer a free, simple opt-out (art. 21.2).
 *  - GDPR art. 21(2)-(3): the right to object to direct marketing must be honoured; suppression is permanent.
 * Phone/in-person contact is logged by staff on the lead and is outside this email gate.
 */
export const emailHash = (email: string) => sha256(email.trim().toLowerCase());

export function isSuppressed(list: Suppression[], email: string | undefined) {
  if (!email) return false;
  const h = emailHash(email);
  return list.some((s) => s.emailHash === h);
}

export type Gate = { ok: boolean; reasons: string[] };

export function evaluateOutreach(lead: Lead, suppression: Suppression[], draft: Pick<Outreach, 'status' | 'body'>): Gate {
  const reasons: string[] = [];
  if (!lead.email) reasons.push('Lead has no email address.');
  if (lead.status === 'do_not_contact') reasons.push('Lead is marked do-not-contact.');
  if (isSuppressed(suppression, lead.email)) reasons.push('Address is on the suppression list.');
  if (lead.channelPreference === 'phone') reasons.push('Lead prefers phone contact.');
  if (!['opt_in', 'existing_customer', 'inbound_request'].includes(lead.contactPermission)) reasons.push('No lawful basis recorded for electronic marketing (LSSI art. 21).');
  if (draft.status !== 'approved') reasons.push('Draft has not been reviewed and approved.');
  if (!draft.body.includes('{{unsubscribe_url}}') && !/https?:\/\/\S*unsubscribe\S*/.test(draft.body)) reasons.push('Message must contain the unsubscribe link.');
  return { ok: reasons.length === 0, reasons };
}

export const sender = { legalName: 'SaaSolutions SL', address: 'Ceuta, Spain', email: 'hello@saasolution.es' };

type T = { subject: string; body: string };
type Template = { key: string; segment: IndustryKey; name: string; en: T; es: T };

const footerEn = '\n\n—\nSent by SaaSolutions SL, Ceuta, Spain (hello@saasolution.es). This is a commercial communication. You are receiving it because {{lawful_basis}}. Do not want to hear from us? Unsubscribe in one click: {{unsubscribe_url}}';
const footerEs = '\n\n—\nEnviado por SaaSolutions SL, Ceuta, España (hello@saasolution.es). Este es un mensaje comercial. Lo recibe porque {{lawful_basis}}. ¿No desea recibir más mensajes? Baja con un clic: {{unsubscribe_url}}';

const generic = (segment: IndustryKey, en: string, es: string, nameEn: string): Template => ({
  key: `${segment}-intro`, segment, name: nameEn,
  en: { subject: `Introducing SaaSolution Media Network — ${nameEn}`, body: `Hello {{contact_name}},\n\n${en}\n\nIf it is useful, we can arrange a short call or a demonstration. Nothing is installed, and nothing is shown on your property, without your written agreement.${footerEn}` },
  es: { subject: `Presentamos SaaSolution Media Network — ${nameEn}`, body: `Hola {{contact_name}},\n\n${es}\n\nSi le resulta útil, podemos concertar una breve llamada o una demostración. No se instala ni se muestra nada en su establecimiento sin su acuerdo por escrito.${footerEs}` },
});

export const templates: Template[] = [
  {
    key: 'hotel-ceuta-hospitalitytv', segment: 'hotel', name: 'Hotels in Ceuta — HospitalityTV and local advertising',
    en: {
      subject: 'A guest-TV channel for {{organisation}}: HospitalityTV and local advertising',
      body: `Hello {{contact_name}},

I am writing from SaaSolution, a technology company based in Ceuta, about {{organisation}}.

HospitalityTV is our guest-television platform for hotels. We are now opening SaaSolution Media Network, which lets a hotel choose to:

  • Promote its own services on guest screens — restaurant, spa, excursions, events — with content you control.
  • Host local advertising from Ceuta businesses, with you deciding which categories may and may not appear.
  • Explore, if it interests you, a revenue-sharing arrangement. Terms are agreed individually and in writing; we are not quoting figures here.

To be clear about where we are: the network is in its first phase and we are inviting a small number of hotels to take part in a pilot. No hotel is connected without a technical check of its TVs and a signed agreement.

Would a 20-minute call or a demonstration be of interest?${footerEn}`,
    },
    es: {
      subject: 'Un canal de TV para huéspedes en {{organisation}}: HospitalityTV y publicidad local',
      body: `Hola {{contact_name}}:

Le escribo desde SaaSolution, una empresa tecnológica con sede en Ceuta, en relación con {{organisation}}.

HospitalityTV es nuestra plataforma de televisión para huéspedes de hoteles. Ahora abrimos SaaSolution Media Network, que permite a un hotel elegir:

  • Promocionar sus propios servicios en las pantallas de los huéspedes —restaurante, spa, excursiones, eventos— con contenido que usted controla.
  • Alojar publicidad local de negocios de Ceuta, decidiendo usted qué categorías pueden aparecer y cuáles no.
  • Explorar, si le interesa, un acuerdo de reparto de ingresos. Las condiciones se pactan individualmente y por escrito; aquí no indicamos cifras.

Para ser claros sobre dónde estamos: la red se encuentra en su primera fase e invitamos a unos pocos hoteles a participar en un piloto. Ningún hotel se conecta sin una revisión técnica de sus televisores y un acuerdo firmado.

¿Le interesaría una llamada de 20 minutos o una demostración?${footerEs}`,
    },
  },
  generic('restaurant', 'We are starting SaaSolution Media Network in Ceuta. Restaurants can show their own offers on their screens and, if they wish, host local advertising from non-competing businesses in categories they choose.', 'Estamos poniendo en marcha SaaSolution Media Network en Ceuta. Los restaurantes pueden mostrar sus propias ofertas en sus pantallas y, si lo desean, alojar publicidad local de negocios no competidores en las categorías que elijan.', 'Restaurants'),
  generic('shopping-mall', 'SaaSolution Media Network can manage directory and atrium screens for commercial centres, combining tenant promotions with local advertising under the centre’s own content policy.', 'SaaSolution Media Network puede gestionar pantallas de directorio y atrio en centros comerciales, combinando promociones de los locales con publicidad local bajo la política de contenidos del propio centro.', 'Shopping malls'),
  generic('transport', 'We are preparing authorised digital placements for terminals and stops. Nothing would go live without the operator’s written permission, and safety messaging would always take priority over advertising.', 'Preparamos espacios digitales autorizados para terminales y paradas. Nada se activaría sin el permiso escrito del operador, y los mensajes de seguridad tendrían siempre prioridad sobre la publicidad.', 'Transport operators'),
  generic('website', 'Websites can join SaaSolution Media Network as media partners and host sponsored placements that are measured without cookies or personal identifiers. You choose the categories and keep editorial control.', 'Los sitios web pueden unirse a SaaSolution Media Network como socios de medios y alojar espacios patrocinados medidos sin cookies ni identificadores personales. Usted elige las categorías y mantiene el control editorial.', 'Website publishers'),
  generic('municipality', 'SaaSolution Media Network is an independent commercial network. A municipality can take part as a media partner for its own assets, with its own content policy; its participation gives it no access to other partners’ commercial information.', 'SaaSolution Media Network es una red comercial independiente. Un municipio puede participar como socio de medios con sus propios activos y su propia política de contenidos; su participación no le da acceso a la información comercial de otros socios.', 'Municipalities'),
  generic('property-owner', 'If you own a building, column, board or screen suitable for digital advertising, SaaSolution Media Network can explore a placement agreement with you, subject to all permits.', 'Si es propietario de un edificio, columna, pantalla o soporte adecuado para publicidad digital, SaaSolution Media Network puede estudiar con usted un acuerdo de colocación, sujeto a todos los permisos.', 'Property owners'),
  generic('agency', 'Agencies can plan multi-channel local campaigns through one submission. Availability depends on which channels have onboarded inventory; where there is none we issue a quotation rather than a booking.', 'Las agencias pueden planificar campañas locales multicanal con un único envío. La disponibilidad depende de qué canales tienen inventario incorporado; si no lo hay, emitimos un presupuesto en lugar de una reserva.', 'Advertising agencies'),
  generic('local-advertiser', 'Local businesses in Ceuta can request advertising across participating channels. We will tell you honestly which are live, which are pilots and which are still planned.', 'Los negocios locales de Ceuta pueden solicitar publicidad en los canales participantes. Le diremos con honestidad cuáles están activos, cuáles son pilotos y cuáles siguen planificados.', 'Local advertisers'),
];

export function templateFor(segment: IndustryKey) {
  return templates.find((t) => t.segment === segment);
}

export function renderTemplate(t: Template, lang: 'en' | 'es', vars: { contact_name?: string; organisation: string; lawful_basis: string; unsubscribe_url: string }) {
  const fill = (s: string) => s
    .replaceAll('{{contact_name}}', vars.contact_name || (lang === 'es' ? 'equipo' : 'team'))
    .replaceAll('{{organisation}}', vars.organisation)
    .replaceAll('{{lawful_basis}}', vars.lawful_basis)
    .replaceAll('{{unsubscribe_url}}', vars.unsubscribe_url);
  return { subject: fill(t[lang].subject).replace(/[\r\n]+/g, ' '), body: fill(t[lang].body) };
}

export const lawfulBasisText = (lead: Pick<Lead, 'contactPermission' | 'language'>) => {
  const es = lead.language === 'es';
  if (lead.contactPermission === 'opt_in') return es ? 'usted nos dio su consentimiento' : 'you gave us your consent';
  if (lead.contactPermission === 'inbound_request') return es ? 'usted contactó con nosotros primero' : 'you contacted us first';
  return es ? 'es cliente de SaaSolution' : 'you are an existing SaaSolution customer';
};
