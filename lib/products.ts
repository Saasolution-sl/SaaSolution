import { projects } from './company-projects';
import { productPages } from '../components/site/pages-content';

export type Audience = 'Governments' | 'Businesses' | 'Partners';
export type Product = {
  id: string; name: string; summary: string; benefit: string; audience: Audience[];
  status?: string; image?: string; internal?: string; website?: string;
  features?: string; pricing?: string; contact?: string;
};

// Source/availability decisions are recorded in docs/products-sources.md.
const details: Record<string, Omit<Product, 'id' | 'name'>> = {
  rsvip: { summary: 'Booking pages and calendar sync for consultants, coaches and client-facing teams.', benefit: 'Let clients choose a suitable time and reduce scheduling emails.', audience: ['Businesses'], status: 'Available', image: '/rsvip/og.png', website: 'https://rsviponline.com/en/', features: 'https://rsviponline.com/en/features/', pricing: 'https://rsviponline.com/en/pricing/' },
  'delicious-fitness': { summary: 'A community for recipes, workouts and healthy habits, with a professional workspace planned.', benefit: 'Share food and fitness ideas; professionals can follow the planned workspace for client support.', audience: ['Businesses'], image: '/projects/delicious-fitness.webp', website: 'https://staging.deliciousfitness.eu', features: 'https://staging.deliciousfitness.eu/pricing', pricing: 'https://staging.deliciousfitness.eu/pricing' },
  connectgrid: { summary: 'A modular integration platform in development for public institutions and enterprises.', benefit: 'Designed to connect systems and improve workflows around a defined integration need.', audience: ['Governments', 'Businesses'], status: 'In development', internal: '/connectgrid' },
  hospitalityos: { summary: 'A hospitality platform connecting guest experience and property operations.', benefit: 'Coordinate hospitality teams and guest services across properties.', audience: ['Businesses', 'Partners'], status: 'Available', image: '/projects/hospitalityos.svg', website: 'https://hospitalityos.es/en', features: 'https://hospitalityos.es/en#why', contact: 'mailto:hello@hospitalityos.es' },
  drive: { summary: 'A private cloud storage preview with production storage connections still in development.', benefit: 'Explore a privacy-focused approach to storing and accessing files.', audience: ['Businesses'], status: 'In development', image: '/og.png', internal: '/drive' },
  hospitalitytv: { summary: 'An in-room TV guest portal for property information, services and local recommendations.', benefit: 'Give guests multilingual information on the screen already in their room.', audience: ['Businesses'], status: 'Available', image: '/projects/hospitalitytv-dashboard.webp', website: 'https://hospitalitytv.es/en', features: 'https://hospitalitytv.es/en#dash', pricing: 'https://hospitalitytv.es/en/pricing' },
  viyra: { summary: 'A real-estate platform in development for property teams and luxury brokerages.', benefit: 'Designed to bring property inventory, buyer journeys, content operations and international deal coordination into one client workspace.', audience: ['Businesses'], status: 'In development', image: '/projects/viyra-preview.png' },
  osolution: { summary: 'A developer workspace in floating windows, with AI that can run on the headset itself.', benefit: 'Designed to keep AI chat, code editor, terminal, files and Git around you in mixed reality.', audience: ['Businesses'], status: 'In development', image: '/osolution/card.webp', internal: '/osolution' },
  nfticketservice: { summary: 'Digital ticketing, access and high-trust event credentials.', benefit: 'Discuss your event ticketing and access requirements with the team.', audience: ['Businesses'] },
  hospitalityops: { summary: 'Housekeeping, maintenance and field-task coordination for hospitality teams.', benefit: 'Assign work, follow progress and coordinate cleaning and maintenance partners.', audience: ['Businesses', 'Partners'], website: 'https://hospitalityops.es/en', features: 'https://hospitalityops.es/en#features', pricing: 'https://hospitalityops.es/en#pricing', contact: 'mailto:info@saasolution.es' },
};

const priority = ['rsvip', 'delicious-fitness', 'connectgrid', 'hospitalityos', 'hospitalitytv', 'hospitalityops'];
export const hospitalityProductIds = ['hospitalityos', 'hospitalitytv', 'hospitalityops'];
// Union the live carousel and detail-page inventory instead of maintaining a second list.
const inventory = [
  ...projects.map(p => ({ id: p.id, name: p.id === 'connectgrid' ? 'ConnectGrid' : p.name })),
  ...productPages.filter(p => !projects.some(project => project.id === p.slug)).map(p => ({ id: p.slug, name: p.title })),
  // Products without a carousel entry.
  { id: 'osolution', name: 'OSolution DevDesk' },
  { id: 'viyra', name: 'Viyra' },
  { id: 'nfticketservice', name: 'NFTicketservice' },
];
export const products: Product[] = inventory.map(p => {
  const page = productPages.find(page => page.slug === p.id);
  const detail = details[p.id];
  if (!detail) throw new Error(`Missing product overview metadata: ${p.id}`);
  return { ...p, ...detail, internal: detail.internal ?? (page ? `/products/${page.slug}` : undefined) };
}).sort((a, b) => (priority.includes(a.id) ? priority.indexOf(a.id) : 99) - (priority.includes(b.id) ? priority.indexOf(b.id) : 99));

