import type { AdapterKind, AvailabilityStatus, ChannelKey, IndustryKey, L, PartnerIndustry } from './types.ts';

/**
 * Default creative requirements for a placement. These are DEFAULTS per channel;
 * each individual placement can override them in the store (placement.spec).
 */
export type PlacementSpec = {
  /** Accepted exact pixel sizes for images/video frames. */
  sizes: [number, number][];
  mimes: ('image/png' | 'image/jpeg' | 'image/webp' | 'video/mp4' | 'application/pdf')[];
  maxImageBytes: number;
  maxVideoBytes: number;
  maxVideoSeconds: number;
  /** Video is only accepted when true. */
  video: boolean;
  note: L;
};

export type ChannelDef = {
  key: ChannelKey;
  phase: 1 | 2 | 3 | 4;
  /** Starting availability. Real availability lives in the store and is changed by administrators. */
  defaultStatus: AvailabilityStatus;
  adapter: AdapterKind;
  name: L;
  tagline: L;
  description: L;
  how: L[];
  /** Partner journeys relevant to this channel. */
  partnerIndustry: PartnerIndustry;
  spec: PlacementSpec;
  /** Shown whenever public/third-party property is involved. */
  permissionNote?: L;
  /** Which advertisers this suits (descriptive only, no performance claims). */
  suits: L;
};

const MB = 1024 * 1024;

export const channels: (ChannelDef & {key:(typeof import('./types.ts').channelKeys)[number]})[] = [
  {
    key: 'websites', phase: 1, defaultStatus: 'coming_soon', adapter: 'website-tag', partnerIndustry: 'website',
    name: { en: 'Participating websites', es: 'Sitios web participantes' },
    tagline: { en: 'Sponsored placements on partner sites, measured without tracking people.', es: 'Espacios patrocinados en webs asociadas, medidos sin rastrear a las personas.' },
    description: {
      en: 'Banner and native placements on websites that join the network as media partners. Impressions and clicks are counted server-side without cookies or personal identifiers.',
      es: 'Banners y formatos nativos en sitios web que se unen a la red como socios de medios. Las impresiones y los clics se cuentan en el servidor sin cookies ni identificadores personales.',
    },
    how: [
      { en: 'A publisher registers and passes a content and brand-safety review.', es: 'El editor se registra y supera una revisión de contenidos y seguridad de marca.' },
      { en: 'Each placement is defined with its size, price rules and allowed categories.', es: 'Cada espacio se define con su tamaño, reglas de precio y categorías permitidas.' },
      { en: 'Approved creatives are delivered through a small, documented embed or API.', es: 'Los anuncios aprobados se entregan mediante un código o API pequeño y documentado.' },
    ],
    spec: { sizes: [[300, 250], [728, 90], [320, 50], [970, 250], [300, 600]], mimes: ['image/png', 'image/jpeg', 'image/webp'], maxImageBytes: 1 * MB, maxVideoBytes: 0, maxVideoSeconds: 0, video: false,
      note: { en: 'Standard IAB display sizes. Static images only; each placement may restrict further.', es: 'Tamaños de display estándar IAB. Solo imágenes estáticas; cada espacio puede restringir más.' } },
    suits: { en: 'Local and online businesses wanting measurable web reach.', es: 'Negocios locales y online que buscan alcance web medible.' },
  },
  {
    key: 'hotel-tv', phase: 2, defaultStatus: 'planned', adapter: 'android-tv-player', partnerIndustry: 'hotel',
    name: { en: 'Hotel TV (HospitalityTV)', es: 'TV de hotel (HospitalityTV)' },
    tagline: { en: 'In-room and lobby screens, integrated with HospitalityTV.', es: 'Pantallas de habitación y vestíbulo, integradas con HospitalityTV.' },
    description: {
      en: 'Guest-facing television placements inside partner hotels, delivered through the HospitalityTV platform where a hotel has opted in. Hotels keep control of which categories may appear.',
      es: 'Espacios en televisores orientados al huésped dentro de hoteles asociados, entregados a través de la plataforma HospitalityTV cuando el hotel ha aceptado participar. Los hoteles controlan qué categorías pueden aparecer.',
    },
    how: [
      { en: 'The hotel registers its rooms, TV models and operating systems.', es: 'El hotel registra sus habitaciones, modelos de TV y sistemas operativos.' },
      { en: 'A technical check confirms the delivery method supported by that hardware.', es: 'Una revisión técnica confirma el método de entrega que admite ese hardware.' },
      { en: 'The hotel chooses permitted and restricted ad categories and approves a content policy.', es: 'El hotel elige las categorías permitidas y restringidas y aprueba una política de contenidos.' },
    ],
    spec: { sizes: [[1920, 1080], [1280, 720]], mimes: ['image/png', 'image/jpeg', 'image/webp', 'video/mp4'], maxImageBytes: 5 * MB, maxVideoBytes: 50 * MB, maxVideoSeconds: 30, video: true,
      note: { en: '16:9 full-screen. Video up to 30 seconds, MP4 (H.264). Safe margins of 5%.', es: '16:9 a pantalla completa. Vídeo de hasta 30 segundos, MP4 (H.264). Márgenes de seguridad del 5 %.' } },
    suits: { en: 'Tourism, restaurants, attractions, transport and services reaching visitors.', es: 'Turismo, restauración, atracciones, transporte y servicios dirigidos a visitantes.' },
  },
  {
    key: 'restaurants', phase: 2, defaultStatus: 'planned', adapter: 'browser-signage-player', partnerIndustry: 'restaurant',
    name: { en: 'Restaurants and cafés', es: 'Restaurantes y cafeterías' },
    tagline: { en: 'Screens and menu boards in venues that opt in.', es: 'Pantallas y cartas digitales en locales que deciden participar.' },
    description: {
      en: 'Placements on screens inside restaurants, cafés and bars. Venues can combine their own promotions with partner advertising and keep control of the categories shown.',
      es: 'Espacios en pantallas dentro de restaurantes, cafeterías y bares. Los locales pueden combinar sus propias promociones con publicidad de terceros y controlar las categorías mostradas.',
    },
    how: [
      { en: 'The venue describes its screens, connectivity and opening hours.', es: 'El local describe sus pantallas, conectividad y horario.' },
      { en: 'A browser-based player is configured only where the screen supports it.', es: 'Se configura un reproductor en navegador solo donde la pantalla lo permite.' },
      { en: 'Playback is scheduled around the venue’s hours.', es: 'La reproducción se programa según el horario del local.' },
    ],
    spec: { sizes: [[1920, 1080], [1080, 1920]], mimes: ['image/png', 'image/jpeg', 'image/webp', 'video/mp4'], maxImageBytes: 5 * MB, maxVideoBytes: 40 * MB, maxVideoSeconds: 20, video: true,
      note: { en: 'Landscape 1920×1080 or portrait 1080×1920. Video up to 20 seconds.', es: 'Horizontal 1920×1080 o vertical 1080×1920. Vídeo de hasta 20 segundos.' } },
    suits: { en: 'Local services, events, food and leisure brands.', es: 'Servicios locales, eventos, gastronomía y ocio.' },
  },
  {
    key: 'shopping-malls', phase: 3, defaultStatus: 'planned', adapter: 'browser-signage-player', partnerIndustry: 'shopping-mall',
    name: { en: 'Shopping malls and commercial displays', es: 'Centros comerciales y pantallas comerciales' },
    tagline: { en: 'Directory screens, atrium displays and tenant promotions.', es: 'Directorios, pantallas de atrio y promociones de locales.' },
    description: {
      en: 'Digital displays in commercial centres, subject to the centre’s agreement and content policy. Hardware varies by centre, so each screen is onboarded individually.',
      es: 'Pantallas digitales en centros comerciales, sujetas al acuerdo y la política de contenidos del centro. El hardware varía según el centro, por lo que cada pantalla se incorpora individualmente.',
    },
    how: [
      { en: 'The property owner or operator signs a placement agreement.', es: 'El propietario u operador firma un acuerdo de colocación.' },
      { en: 'Each screen is inventoried with size, orientation and player type.', es: 'Cada pantalla se inventaría con tamaño, orientación y tipo de reproductor.' },
      { en: 'Playback reports are provided where the player supports proof-of-play.', es: 'Se ofrecen informes de reproducción cuando el reproductor admite prueba de emisión.' },
    ],
    spec: { sizes: [[1080, 1920], [1920, 1080]], mimes: ['image/png', 'image/jpeg', 'image/webp', 'video/mp4'], maxImageBytes: 8 * MB, maxVideoBytes: 80 * MB, maxVideoSeconds: 30, video: true,
      note: { en: 'Portrait 1080×1920 or landscape 1920×1080. Exact size is confirmed per screen.', es: 'Vertical 1080×1920 u horizontal 1920×1080. El tamaño exacto se confirma por pantalla.' } },
    suits: { en: 'Retail, brands and events seeking in-centre visibility.', es: 'Comercio, marcas y eventos que buscan visibilidad en el centro.' },
  },
  {
    key: 'media-columns', phase: 3, defaultStatus: 'planned', adapter: 'manual-ops', partnerIndustry: 'property-owner',
    name: { en: 'Media columns', es: 'Columnas de medios' },
    tagline: { en: 'Digital columns in permitted urban and commercial spaces.', es: 'Columnas digitales en espacios urbanos y comerciales autorizados.' },
    description: {
      en: 'Free-standing or wrapped digital columns. Placements are only activated after the property owner and, for public spaces, the competent authority have granted permission.',
      es: 'Columnas digitales exentas o envolventes. Los espacios solo se activan tras la autorización del propietario y, en espacios públicos, de la autoridad competente.',
    },
    how: [
      { en: 'Site owner and permit status are recorded before a column is listed.', es: 'Se registra el propietario del emplazamiento y el estado de licencias antes de listar una columna.' },
      { en: 'The controller or player is integrated through a documented adapter.', es: 'El controlador o reproductor se integra mediante un adaptador documentado.' },
      { en: 'Until an adapter exists, content is updated by SaaSolution operations manually.', es: 'Hasta que exista un adaptador, el contenido lo actualiza manualmente el equipo de SaaSolution.' },
    ],
    spec: { sizes: [[1080, 1920], [1080, 3840]], mimes: ['image/png', 'image/jpeg', 'image/webp', 'video/mp4'], maxImageBytes: 8 * MB, maxVideoBytes: 80 * MB, maxVideoSeconds: 20, video: true,
      note: { en: 'Tall portrait formats; the column’s native resolution is confirmed at onboarding.', es: 'Formatos verticales altos; la resolución nativa se confirma al incorporar la columna.' } },
    permissionNote: { en: 'Requires property-owner and, where applicable, municipal authorisation before activation.', es: 'Requiere autorización del propietario y, en su caso, municipal antes de la activación.' },
    suits: { en: 'Brands and events needing street-level presence once permitted.', es: 'Marcas y eventos que necesiten presencia en la calle una vez autorizado.' },
  },
  {
    key: 'led-boards', phase: 3, defaultStatus: 'planned', adapter: 'led-controller', partnerIndustry: 'property-owner',
    name: { en: 'LED boards', es: 'Pantallas LED' },
    tagline: { en: 'Large-format LED, scheduled through each board’s controller.', es: 'LED de gran formato, programado mediante el controlador de cada pantalla.' },
    description: {
      en: 'Large LED boards on buildings or sites with a documented owner. LED controllers differ widely, so each board is integrated individually and may start as a managed, manual workflow.',
      es: 'Pantallas LED de gran formato en edificios o emplazamientos con propietario documentado. Los controladores LED varían mucho, por lo que cada pantalla se integra individualmente y puede empezar con un flujo manual gestionado.',
    },
    how: [
      { en: 'Board dimensions, pixel pitch and controller model are recorded.', es: 'Se registran dimensiones, paso de píxel y modelo de controlador.' },
      { en: 'Content is prepared at the board’s exact native resolution.', es: 'El contenido se prepara a la resolución nativa exacta de la pantalla.' },
      { en: 'Delivery uses the controller vendor’s interface where one exists.', es: 'La entrega usa la interfaz del fabricante del controlador cuando existe.' },
    ],
    spec: { sizes: [[1920, 1080]], mimes: ['image/png', 'image/jpeg', 'video/mp4'], maxImageBytes: 10 * MB, maxVideoBytes: 100 * MB, maxVideoSeconds: 15, video: true,
      note: { en: 'Placeholder 1920×1080. Every LED board defines its own native resolution on its placement.', es: 'Valor provisional 1920×1080. Cada pantalla LED define su resolución nativa en su espacio.' } },
    permissionNote: { en: 'Outdoor LED is subject to owner consent and local advertising regulation.', es: 'El LED exterior está sujeto al consentimiento del propietario y a la normativa local de publicidad.' },
    suits: { en: 'Launches, events and high-visibility announcements.', es: 'Lanzamientos, eventos y anuncios de alta visibilidad.' },
  },
  {
    key: 'bus-stops', phase: 4, defaultStatus: 'planned', adapter: 'manual-ops', partnerIndustry: 'transport',
    name: { en: 'Bus stops', es: 'Paradas de autobús' },
    tagline: { en: 'Digital shelter panels, subject to transport and municipal permission.', es: 'Marquesinas digitales, sujetas a permiso del operador y del municipio.' },
    description: {
      en: 'Digital panels at bus shelters. These are public-realm assets: no placement can be activated without the operator’s and the competent authority’s written permission.',
      es: 'Paneles digitales en marquesinas. Son bienes de dominio público: ningún espacio puede activarse sin el permiso escrito del operador y de la autoridad competente.',
    },
    how: [
      { en: 'Operator and authority permissions are recorded per stop.', es: 'Los permisos del operador y la autoridad se registran por parada.' },
      { en: 'Hardware and connectivity are validated on site.', es: 'El hardware y la conectividad se validan in situ.' },
      { en: 'Public-service messages can pre-empt advertising at any time.', es: 'Los mensajes de servicio público pueden desplazar la publicidad en cualquier momento.' },
    ],
    spec: { sizes: [[1080, 1920]], mimes: ['image/png', 'image/jpeg', 'image/webp'], maxImageBytes: 8 * MB, maxVideoBytes: 0, maxVideoSeconds: 0, video: false,
      note: { en: 'Portrait 1080×1920 stills. Panel size is confirmed per stop.', es: 'Imágenes verticales 1080×1920. El tamaño del panel se confirma por parada.' } },
    permissionNote: { en: 'Public infrastructure: activation only after owner and regulatory permission.', es: 'Infraestructura pública: activación solo tras permiso del propietario y regulatorio.' },
    suits: { en: 'Local brands and public campaigns with city-wide reach.', es: 'Marcas locales y campañas públicas con alcance en toda la ciudad.' },
  },
  {
    key: 'terminals', phase: 4, defaultStatus: 'planned', adapter: 'manual-ops', partnerIndustry: 'transport',
    name: { en: 'Transport terminals', es: 'Terminales de transporte' },
    tagline: { en: 'Ports, stations and terminals, with operator authorisation.', es: 'Puertos, estaciones y terminales, con autorización del operador.' },
    description: {
      en: 'Screens in ports, bus stations and other terminals. Each terminal operator sets its own content policy, categories and schedule; nothing goes live without their written agreement.',
      es: 'Pantallas en puertos, estaciones de autobús y otras terminales. Cada operador fija su política de contenidos, categorías y horarios; nada se activa sin su acuerdo por escrito.',
    },
    how: [
      { en: 'The operator agreement defines locations, categories and revenue terms.', es: 'El acuerdo con el operador define ubicaciones, categorías y condiciones económicas.' },
      { en: 'Security and safety messaging always takes priority over advertising.', es: 'Los mensajes de seguridad tienen siempre prioridad sobre la publicidad.' },
      { en: 'Playback evidence is supplied only where the installed players can provide it.', es: 'Se aporta evidencia de reproducción solo donde los reproductores instalados lo permiten.' },
    ],
    spec: { sizes: [[1920, 1080], [1080, 1920]], mimes: ['image/png', 'image/jpeg', 'image/webp', 'video/mp4'], maxImageBytes: 8 * MB, maxVideoBytes: 80 * MB, maxVideoSeconds: 30, video: true,
      note: { en: 'Landscape or portrait; confirmed per screen at onboarding.', es: 'Horizontal o vertical; se confirma por pantalla al incorporarla.' } },
    permissionNote: { en: 'Requires written operator authorisation; public safety content always takes priority.', es: 'Requiere autorización escrita del operador; el contenido de seguridad pública tiene siempre prioridad.' },
    suits: { en: 'Tourism, travel and services aimed at travellers.', es: 'Turismo, viajes y servicios dirigidos a viajeros.' },
  },
];

export const channelByKey = (key: string) => channels.find((c) => c.key === key);

export const industryLabels: Record<IndustryKey, L> = {
  hotel: { en: 'Hotels', es: 'Hoteles' },
  restaurant: { en: 'Restaurants', es: 'Restaurantes' },
  'shopping-mall': { en: 'Shopping malls', es: 'Centros comerciales' },
  transport: { en: 'Transport operators', es: 'Operadores de transporte' },
  website: { en: 'Website publishers', es: 'Editores web' },
  municipality: { en: 'Municipalities', es: 'Municipios' },
  'property-owner': { en: 'Property owners', es: 'Propietarios de inmuebles' },
  agency: { en: 'Advertising agencies', es: 'Agencias de publicidad' },
  'local-advertiser': { en: 'Local advertisers', es: 'Anunciantes locales' },
};

/** Categories a partner may allow or restrict, and an advertiser must declare. */
export const adCategories = [
  'food-drink', 'retail', 'tourism-leisure', 'local-services', 'real-estate', 'automotive', 'finance', 'health-wellness',
  'education', 'technology', 'events', 'public-institutional', 'alcohol', 'gambling', 'political', 'adult', 'tobacco-vaping',
] as const;
export type AdCategory = (typeof adCategories)[number];
/** Regulated categories that need explicit moderation and may be globally restricted. */
export const regulatedCategories: AdCategory[] = ['alcohol', 'gambling', 'political', 'adult', 'tobacco-vaping', 'finance', 'health-wellness'];
/** Never accepted through the self-service form: they route to manual compliance review. */
export const manualReviewCategories: AdCategory[] = ['gambling', 'political', 'adult', 'tobacco-vaping'];

export const industryOptions = ['hospitality', 'retail', 'food-drink', 'tourism', 'services', 'real-estate', 'automotive', 'technology', 'education', 'public-sector', 'other'] as const;
