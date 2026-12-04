import type { L } from './types.ts';

/** Copy for the redesigned Media Network landing page (en/es, authored natively). No invented statistics, nothing implied to be live. */
export const home = {
  demo: {
    hero: {
      en: 'Try a campaign on our demo screens. Choose a location and time, preview your ad and confirm the price in Stripe test mode.',
      es: 'Pruebe una campaña en nuestras pantallas de demostración. Elija un lugar y un horario, revise su anuncio y confirme el precio en el modo de prueba de Stripe.',
    } as L,
    advertiser: {
      en: 'Prepare your campaign, then use your portal to reserve demo placements, approve the price and track verified playback.',
      es: 'Prepare su campaña y acceda al portal para reservar espacios de demostración, aprobar el precio y consultar las reproducciones verificadas.',
    } as L,
  },
  hero: {
    eyebrow: { en: 'SaaSolution Media Network', es: 'SaaSolution Media Network' } as L,
    lines: [
      { en: 'One brief.', es: 'Un briefing.' },
      { en: 'Every screen.', es: 'Todas las pantallas.' },
      { en: 'Starting in Ceuta.', es: 'Empezando en Ceuta.' },
    ] as L[],
    lead: {
      en: 'We are wiring hotel TVs, restaurant screens, malls, websites and — once permitted — the street itself into one permission-first advertising network. This page shows exactly what is open today, what is piloting, and what comes next.',
      es: 'Estamos conectando televisores de hotel, pantallas de restaurantes, centros comerciales, sitios web y —cuando esté autorizado— la propia calle en una única red publicitaria basada en el permiso. Esta página muestra con exactitud qué está abierto hoy, qué está en piloto y qué viene después.',
    } as L,
    advertise: { en: 'Start a campaign', es: 'Iniciar una campaña' } as L,
    partner: { en: 'Become a partner', es: 'Ser socio de medios' } as L,
    scroll: { en: 'See what is live', es: 'Ver qué está activo' } as L,
    mapLabel: { en: 'Network map: each ring is a rollout phase; each point is a channel with its real status.', es: 'Mapa de la red: cada anillo es una fase de despliegue; cada punto es un canal con su estado real.' } as L,
    hub: { en: 'Media Network', es: 'Media Network' } as L,
    legend: {
      open: { en: 'Open now', es: 'Abierto' } as L, soon: { en: 'Coming soon', es: 'Próximamente' } as L,
      planned: { en: 'Planned', es: 'Planificado' } as L, paused: { en: 'Paused', es: 'En pausa' } as L,
    },
    rings: { en: 'Inner → outer ring = rollout phase 1 → 4', es: 'Anillo interior → exterior = fase de despliegue 1 → 4' } as L,
    open: { en: 'Open channel', es: 'Abrir canal' } as L,
  },
  stage: {
    eyebrow: { en: 'How it feels', es: 'Cómo se siente' } as L,
    title: { en: 'One brief, adapted to every screen.', es: 'Un briefing, adaptado a cada pantalla.' } as L,
    steps: [
      { title: { en: 'Brief once.', es: 'Un solo briefing.' }, text: { en: 'Describe the campaign, the dates and the budget one time. Choose one channel or several.', es: 'Describa la campaña, las fechas y el presupuesto una sola vez. Elija un canal o varios.' }, device: { en: 'In the hotel room', es: 'En la habitación del hotel' } },
      { title: { en: 'Fit it automatically.', es: 'Se ajusta solo.' }, text: { en: 'Your creative is checked against each placement’s exact size, format and length before anyone reviews it.', es: 'Su creatividad se comprueba con el tamaño, formato y duración exactos de cada espacio antes de que nadie la revise.' }, device: { en: 'On a partner website', es: 'En un sitio web asociado' } },
      { title: { en: 'Respect the venue.', es: 'Respeto al local.' }, text: { en: 'Every partner chooses which categories may appear and can pause a screen at any time. Regulated categories get a human review.', es: 'Cada socio elige qué categorías pueden aparecer y puede pausar una pantalla en cualquier momento. Las categorías reguladas pasan por revisión humana.' }, device: { en: 'In a restaurant', es: 'En un restaurante' } },
      { title: { en: 'Prove what happened.', es: 'Demuestre lo ocurrido.' }, text: { en: 'Estimated audience, measured impressions and verified playbacks are reported as three separate numbers — never blended into one flattering total.', es: 'La audiencia estimada, las impresiones medidas y las reproducciones verificadas se informan como tres cifras separadas, nunca mezcladas en un total favorecedor.' }, device: { en: 'In your report', es: 'En su informe' } },
    ],
    poster: { kicker: { en: 'Café Ceuta', es: 'Café Ceuta' } as L, title: { en: 'Summer on the terrace', es: 'Verano en la terraza' } as L, line: { en: 'Open until midnight', es: 'Abierto hasta medianoche' } as L, tag: { en: 'Sponsored', es: 'Patrocinado' } as L },
    illustrative: { en: 'Illustrative creative and mock-ups — not a live advertisement or existing installation.', es: 'Creatividad y maquetas ilustrativas: no son un anuncio en emisión ni una instalación existente.' } as L,
    report: { estimated: { en: 'Estimated audience', es: 'Audiencia estimada' } as L, measured: { en: 'Measured impressions', es: 'Impresiones medidas' } as L, verified: { en: 'Verified playbacks', es: 'Reproducciones verificadas' } as L, sample: { en: 'Sample report — illustrative numbers', es: 'Informe de ejemplo: cifras ilustrativas' } as L, planning: { en: 'planning figure', es: 'cifra de planificación' } as L, web: { en: 'website beacon', es: 'baliza web' } as L, device: { en: 'device proof-of-play', es: 'prueba de emisión del dispositivo' } as L },
  },
  board: {
    eyebrow: { en: 'Live status', es: 'Estado en directo' } as L,
    title: { en: 'The honest status board.', es: 'El panel de estado sincero.' } as L,
    lead: { en: 'Set by our administrators and updated without a release. A channel goes live only after its venues, hardware and permissions are in place.', es: 'Lo fijan nuestros administradores y se actualiza sin publicar versiones. Un canal solo se activa cuando sus locales, hardware y permisos están en regla.' } as L,
    cols: { channel: { en: 'Channel', es: 'Canal' } as L, phase: { en: 'Phase', es: 'Fase' } as L, status: { en: 'Status', es: 'Estado' } as L, action: { en: 'What you can do', es: 'Qué puede hacer' } as L },
    actions: {
      campaign: { en: 'Request a campaign', es: 'Solicitar una campaña' } as L, quotation: { en: 'Request a quotation', es: 'Solicitar un presupuesto' } as L,
      interest: { en: 'Register interest', es: 'Registrar interés' } as L, none: { en: 'Not open', es: 'No disponible' } as L,
    },
  },
  principles: {
    eyebrow: { en: 'What we will not compromise', es: 'Lo que no negociamos' } as L,
    title: { en: 'Built to be trusted by the people who say yes.', es: 'Diseñada para ganarse la confianza de quien decide.' } as L,
    items: [
      { title: { en: 'Permission before pixels.', es: 'Permiso antes que píxeles.' }, text: { en: 'Nothing goes live on a venue, street or terminal without the owner’s written agreement and, where the law requires it, the competent authority’s.', es: 'Nada se activa en un local, calle o terminal sin el acuerdo escrito del propietario y, cuando la ley lo exige, de la autoridad competente.' } },
      { title: { en: 'Three numbers. Never blended.', es: 'Tres cifras. Nunca mezcladas.' }, text: { en: 'Estimated audience, measured impressions and verified playbacks stay separate in every report, so a planning guess can never pass for a result.', es: 'La audiencia estimada, las impresiones medidas y las reproducciones verificadas se mantienen separadas en cada informe, para que una estimación nunca pase por un resultado.' } },
      { title: { en: 'No cookies. No profiles.', es: 'Sin cookies. Sin perfiles.' }, text: { en: 'Website placements are measured with one-time signed tokens: no cookies, no storage, no personal identifiers, no tracking across sites.', es: 'Los espacios web se miden con tokens firmados de un solo uso: sin cookies, sin almacenamiento, sin identificadores personales, sin seguimiento entre sitios.' } },
      { title: { en: 'Always labelled.', es: 'Siempre identificada.' }, text: { en: 'Every advertisement is marked as sponsored, and every partner decides which categories may ever appear on their screens.', es: 'Todo anuncio se identifica como patrocinado y cada socio decide qué categorías pueden aparecer en sus pantallas.' } },
      { title: { en: 'Yours to switch off.', es: 'Usted tiene el interruptor.' }, text: { en: 'Partners can pause any placement from their portal in one click; advertisers can pause a campaign just as quickly. Emergency suspension reaches online screens within a minute.', es: 'Los socios pueden pausar cualquier espacio desde su portal con un clic; los anunciantes pueden pausar una campaña igual de rápido. La suspensión de emergencia llega a las pantallas conectadas en un minuto.' } },
    ],
  },
  ceuta: {
    eyebrow: { en: 'First market', es: 'Primer mercado' } as L,
    title: { en: 'Start where we live.', es: 'Empezar donde vivimos.' } as L,
    text: { en: 'Ceuta is our first market and our first network: a compact city where a hotel lobby, a café terrace and a shopping centre can be planned together. Multi-country, multi-currency and multi-time-zone support is designed in from day one, so what works here can travel.', es: 'Ceuta es nuestro primer mercado y nuestra primera red: una ciudad compacta donde un vestíbulo de hotel, una terraza y un centro comercial pueden planificarse juntos. El soporte multipaís, multimoneda y multihuso horario está pensado desde el primer día, para que lo que funciona aquí pueda viajar.' } as L,
    chips: [{ en: 'Time zone · Europe/Madrid', es: 'Huso horario · Europe/Madrid' }, { en: 'Currency · EUR (more on request)', es: 'Moneda · EUR (más a petición)' }, { en: 'Languages · EN / ES', es: 'Idiomas · EN / ES' }] as L[],
    coords: '35.8894° N  ·  5.3213° W',
  },
  doors: {
    title: { en: 'Pick a door.', es: 'Elija una puerta.' } as L,
    advertiser: { kicker: { en: 'For advertisers & agencies', es: 'Para anunciantes y agencias' } as L, title: { en: 'Put your brand on the network.', es: 'Ponga su marca en la red.' } as L, text: { en: 'Submit one request across one or several channels. We verify, review, confirm real availability and quote. Nothing is published or charged automatically.', es: 'Envíe una solicitud para uno o varios canales. Verificamos, revisamos, confirmamos la disponibilidad real y presupuestamos. Nada se publica ni se cobra automáticamente.' } as L, cta: { en: 'Start a campaign', es: 'Iniciar una campaña' } as L },
    partner: { kicker: { en: 'For venues, publishers & owners', es: 'Para locales, editores y propietarios' } as L, title: { en: 'Put your screens to work.', es: 'Ponga sus pantallas a trabajar.' } as L, text: { en: 'Register hotels, restaurants, malls, websites or other property. You choose the categories, you agree the terms in writing, and you keep the off switch.', es: 'Registre hoteles, restaurantes, centros comerciales, sitios web u otros activos. Usted elige las categorías, acuerda las condiciones por escrito y conserva el interruptor.' } as L, cta: { en: 'Become a partner', es: 'Ser socio de medios' } as L },
    portal: { en: 'Already a customer? Sign in to your portal', es: '¿Ya es cliente? Acceda a su portal' } as L,
  },
  rights: {
    title: { en: 'Your data rights', es: 'Sus derechos sobre sus datos' } as L,
    text: { en: 'You can ask for access to, correction of or deletion of your data. We verify your identity and reply within one month.', es: 'Puede solicitar el acceso, la rectificación o la supresión de sus datos. Verificaremos su identidad y responderemos en un mes.' } as L,
  },
};
