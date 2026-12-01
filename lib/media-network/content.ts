import type { L } from './types.ts';
import type { Lang } from './routes.ts';

export const t = (v: L, lang: Lang) => v[lang];

export const brand = { name: 'SaaSolution Media Network', operator: 'SaaSolutions SL', email: 'hello@saasolution.es', scheduling: 'https://meet.saasolution.es' };

export const c = {
  nav: {
    advertise: { en: 'Advertise', es: 'Anunciarse' } as L,
    partners: { en: 'Become a partner', es: 'Ser socio de medios' } as L,
    channels: { en: 'Channels', es: 'Canales' } as L,
    home: { en: 'Home', es: 'Inicio' } as L,
    portal: { en: 'Sign in', es: 'Acceder' } as L,
    portalTitle: { en: 'Customer portal', es: 'Portal de clientes' } as L,
    skip: { en: 'Skip to main content', es: 'Saltar al contenido principal' } as L,
    main: { en: 'Media Network navigation', es: 'Navegación de Media Network' } as L,
    crumbs: { en: 'Breadcrumb', es: 'Ruta de navegación' } as L,
    network: { en: 'Media Network', es: 'Media Network' } as L,
  },
  landing: {
    metaTitle: { en: 'SaaSolution Media Network — local advertising across screens and websites', es: 'SaaSolution Media Network — publicidad local en pantallas y sitios web' } as L,
    metaDescription: {
      en: 'Advertise on partner websites, hotel TV, restaurants, shopping malls and more — or join as a media partner. Starting in Ceuta, Spain. Every channel shows its real availability.',
      es: 'Anúnciese en sitios web asociados, TV de hoteles, restaurantes, centros comerciales y más, o únase como socio de medios. Comenzamos en Ceuta, España. Cada canal muestra su disponibilidad real.',
    } as L,
    eyebrow: { en: 'A SaaSolution division · starting in Ceuta, Spain', es: 'Una división de SaaSolution · empezamos en Ceuta, España' } as L,
    h1: { en: 'Local media, built with the places people already visit.', es: 'Medios locales, creados con los lugares que la gente ya visita.' } as L,
    lead: {
      en: 'SaaSolution Media Network connects advertisers with screens and websites run by independent partners — hotels, restaurants, malls, publishers and, once authorised, public spaces. We tell you exactly what is live, what is a pilot and what is still planned.',
      es: 'SaaSolution Media Network conecta anunciantes con pantallas y sitios web gestionados por socios independientes: hoteles, restaurantes, centros comerciales, editores y, una vez autorizados, espacios públicos. Le decimos con exactitud qué está activo, qué es un piloto y qué sigue planificado.',
    } as L,
    journeysTitle: { en: 'Two ways in', es: 'Dos formas de participar' } as L,
    adv: {
      title: { en: 'Advertise with us', es: 'Anúnciese con nosotros' } as L,
      text: { en: 'Submit a campaign across one or several channels. We review it, confirm real availability and send a quotation — nothing is published or charged automatically.', es: 'Envíe una campaña en uno o varios canales. La revisamos, confirmamos la disponibilidad real y le enviamos un presupuesto: nada se publica ni se cobra automáticamente.' } as L,
      cta: { en: 'Start a campaign request', es: 'Iniciar una solicitud de campaña' } as L,
    },
    par: {
      title: { en: 'Become a media partner', es: 'Conviértase en socio de medios' } as L,
      text: { en: 'Own screens, a venue, a property or a website? Register it, choose which advertising categories you accept and agree how you are rewarded.', es: '¿Tiene pantallas, un local, un inmueble o un sitio web? Regístrelo, elija qué categorías de publicidad acepta y acuerde cómo se le remunera.' } as L,
      cta: { en: 'Apply as a partner', es: 'Solicitar ser socio' } as L,
    },
    channelsTitle: { en: 'Advertising channels and their real status', es: 'Canales publicitarios y su estado real' } as L,
    channelsLead: { en: 'Status is set by our administrators and updated without a website release. A channel only becomes live after its venues, hardware and permissions have been onboarded.', es: 'El estado lo fijan nuestros administradores y se actualiza sin publicar una nueva versión del sitio. Un canal solo pasa a estar activo cuando sus locales, hardware y permisos se han incorporado.' } as L,
    honestTitle: { en: 'What “available” means here', es: 'Qué significa «disponible» aquí' } as L,
    honest: {
      en: ['Available — onboarded inventory you can book now.', 'Pilot programme — live in a limited number of venues; terms may differ.', 'Coming soon — partners are being recruited; you can request a quotation.', 'Planned — on the roadmap; you can register interest only.', 'Temporarily unavailable or disabled — not accepting campaigns.'],
      es: ['Disponible — inventario incorporado que puede reservar ya.', 'Programa piloto — activo en un número limitado de locales; las condiciones pueden diferir.', 'Próximamente — se está reclutando socios; puede solicitar un presupuesto.', 'Planificado — en la hoja de ruta; solo puede registrar su interés.', 'Temporalmente no disponible o desactivado — no acepta campañas.'],
    },
    howTitle: { en: 'How a campaign works', es: 'Cómo funciona una campaña' } as L,
    steps: {
      en: [['Submit', 'Describe your company, goals, channels, dates and budget, and upload your creatives.'], ['Verify', 'Confirm your email with a one-time code.'], ['Review', 'We check availability, your creatives and category rules.'], ['Quote', 'You receive a quotation. Nothing is booked until you accept it.'], ['Run', 'After payment is verified and creatives are approved, your campaign is scheduled and ends automatically.']],
      es: [['Envíe', 'Describa su empresa, objetivos, canales, fechas y presupuesto, y suba sus creatividades.'], ['Verifique', 'Confirme su correo con un código de un solo uso.'], ['Revisión', 'Comprobamos la disponibilidad, sus creatividades y las reglas de categoría.'], ['Presupuesto', 'Recibe un presupuesto. No se reserva nada hasta que lo acepte.'], ['Emisión', 'Con el pago verificado y las creatividades aprobadas, su campaña se programa y termina automáticamente.']],
    },
    trustTitle: { en: 'Built around privacy and permission', es: 'Diseñada en torno a la privacidad y el permiso' } as L,
    trust: {
      en: ['No behavioural profiling. Website placements are measured without cookies or personal identifiers.', 'Estimated audience, measured impressions and verified playbacks are always reported separately.', 'Public infrastructure is activated only after owner and regulatory permission.', 'Every ad is labelled as sponsored. Partners control which categories may appear.', 'Operated by SaaSolutions SL, independently of any municipal or government platform.'],
      es: ['Sin perfilado de comportamiento. Los espacios web se miden sin cookies ni identificadores personales.', 'La audiencia estimada, las impresiones medidas y las reproducciones verificadas se informan siempre por separado.', 'La infraestructura pública solo se activa con permiso del propietario y regulatorio.', 'Todo anuncio se identifica como patrocinado. Los socios controlan qué categorías pueden aparecer.', 'Operada por SaaSolutions SL, con independencia de cualquier plataforma municipal o gubernamental.'],
    },
    roadmapTitle: { en: 'Rollout plan', es: 'Plan de despliegue' } as L,
    phases: {
      en: ['Phase 1 — landing pages, campaign requests, partner applications and participating websites', 'Phase 2 — HospitalityTV and restaurant pilots', 'Phase 3 — shopping malls, commercial displays, media columns and LED boards', 'Phase 4 — authorised public infrastructure and transport terminals', 'Phase 5 — international expansion'],
      es: ['Fase 1 — páginas de presentación, solicitudes de campaña, solicitudes de socios y sitios web participantes', 'Fase 2 — pilotos de HospitalityTV y restaurantes', 'Fase 3 — centros comerciales, pantallas comerciales, columnas de medios y pantallas LED', 'Fase 4 — infraestructura pública autorizada y terminales de transporte', 'Fase 5 — expansión internacional'],
    },
  },
  channel: {
    status: { en: 'Current status', es: 'Estado actual' } as L,
    how: { en: 'How it works', es: 'Cómo funciona' } as L,
    specs: { en: 'Creative requirements', es: 'Requisitos de las creatividades' } as L,
    specsNote: { en: 'Defaults for this channel. Each placement can set stricter requirements; uploads are checked automatically.', es: 'Valores por defecto de este canal. Cada espacio puede fijar requisitos más estrictos; las subidas se comprueban automáticamente.' } as L,
    sizes: { en: 'Accepted sizes (px)', es: 'Tamaños aceptados (px)' } as L,
    formats: { en: 'Formats', es: 'Formatos' } as L,
    video: { en: 'Video', es: 'Vídeo' } as L,
    noVideo: { en: 'Not accepted', es: 'No se acepta' } as L,
    upTo: { en: 'up to', es: 'hasta' } as L,
    seconds: { en: 's', es: 's' } as L,
    suits: { en: 'Suited to', es: 'Adecuado para' } as L,
    permissions: { en: 'Permissions', es: 'Permisos' } as L,
    advertise: { en: 'Request a campaign on this channel', es: 'Solicitar una campaña en este canal' } as L,
    quote: { en: 'Request a quotation', es: 'Solicitar un presupuesto' } as L,
    partner: { en: 'Offer your inventory for this channel', es: 'Ofrezca su inventario para este canal' } as L,
    interestTitle: { en: 'Tell me when it opens', es: 'Avíseme cuando abra' } as L,
    interestText: { en: 'This channel is not accepting campaigns yet. Leave your email and we will write to you about this channel only — this is not a mailing list.', es: 'Este canal aún no acepta campañas. Deje su correo y le escribiremos solo sobre este canal; no es una lista de correo.' } as L,
    conceptual: { en: 'Conceptual illustration — not a photograph of existing infrastructure.', es: 'Ilustración conceptual: no es una fotografía de infraestructura existente.' } as L,
    phase: { en: 'Phase', es: 'Fase' } as L,
    closed: { en: 'This channel is not accepting campaigns or interest at the moment.', es: 'Este canal no acepta campañas ni solicitudes de interés en este momento.' } as L,
  },
  advertise: {
    metaTitle: { en: 'Advertise with SaaSolution Media Network', es: 'Anúnciese con SaaSolution Media Network' } as L,
    metaDescription: { en: 'Submit a multi-channel advertising campaign request. We verify, review and quote — nothing is published or charged automatically.', es: 'Envíe una solicitud de campaña publicitaria multicanal. Verificamos, revisamos y presupuestamos: nada se publica ni se cobra automáticamente.' } as L,
    h1: { en: 'Request an advertising campaign', es: 'Solicite una campaña publicitaria' } as L,
    lead: { en: 'Choose one or more channels. You can save a draft and come back. This sends a request for review, not a booking: you will receive a quotation and nothing is charged until you accept and payment is arranged with us.', es: 'Elija uno o varios canales. Puede guardar un borrador y volver. Esto envía una solicitud de revisión, no una reserva: recibirá un presupuesto y no se cobra nada hasta que lo acepte y acuerde el pago con nosotros.' } as L,
  },
  partners: {
    metaTitle: { en: 'Become a SaaSolution Media Network partner', es: 'Conviértase en socio de SaaSolution Media Network' } as L,
    metaDescription: { en: 'Hotels, restaurants, shopping malls, transport operators, publishers and property owners can register screens and websites as media partners.', es: 'Hoteles, restaurantes, centros comerciales, operadores de transporte, editores y propietarios pueden registrar pantallas y sitios web como socios de medios.' } as L,
    h1: { en: 'Become a media partner', es: 'Conviértase en socio de medios' } as L,
    lead: { en: 'Register the screens or websites you control. You choose which advertising categories you allow, and the commercial model is agreed with you in writing. Nothing is installed or shown on your property without your agreement.', es: 'Registre las pantallas o sitios web que controla. Usted elige qué categorías de publicidad permite y el modelo comercial se acuerda con usted por escrito. No se instala ni se muestra nada en su establecimiento sin su acuerdo.' } as L,
    pickIndustry: { en: 'Choose your type of business', es: 'Elija su tipo de negocio' } as L,
    demoTitle: { en: 'Prefer to talk first?', es: '¿Prefiere hablar primero?' } as L,
    demoText: { en: 'Book a demonstration slot on our scheduling service (RSViP Online). Nothing is loaded from it until you click.', es: 'Reserve una demostración en nuestro servicio de reservas (RSViP Online). No se carga nada de él hasta que haga clic.' } as L,
    demoCta: { en: 'Book a demonstration', es: 'Reservar una demostración' } as L,
    hotelNote: { en: 'Hotels can also integrate with HospitalityTV, our guest-television platform.', es: 'Los hoteles también pueden integrarse con HospitalityTV, nuestra plataforma de televisión para huéspedes.' } as L,
  },
  footer: {
    privacy: { en: 'Privacy', es: 'Privacidad' } as L,
    legal: { en: 'Legal notice', es: 'Aviso legal' } as L,
    cookies: { en: 'Cookies', es: 'Cookies' } as L,
    dataRequest: { en: 'Data rights request', es: 'Solicitud de derechos de datos' } as L,
    note: {
      en: 'SaaSolution Media Network is owned and operated by SaaSolutions SL, Ceuta, Spain, independently of any municipal or government platform. Advertising is labelled as sponsored. Illustrations are conceptual unless marked otherwise; channels are listed with their real availability status.',
      es: 'SaaSolution Media Network es propiedad de SaaSolutions SL, Ceuta, España, y está operada por esta con independencia de cualquier plataforma municipal o gubernamental. La publicidad se identifica como patrocinada. Las ilustraciones son conceptuales salvo indicación contraria; los canales se muestran con su estado real de disponibilidad.',
    } as L,
  },
};

/** Titles shown in breadcrumbs for pages that are not channels. */
export const pageNames = {
  advertise: { en: 'Advertise', es: 'Anunciarse' } as L,
  partners: { en: 'Become a partner', es: 'Ser socio de medios' } as L,
};
