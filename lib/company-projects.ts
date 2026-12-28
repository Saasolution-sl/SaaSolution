type Project = {
  id: string;
  name: string;
  detail: string;
  tone: string;
  href?: string;
  external?: boolean;
  image?: string;
  imageAlt?: string;
};

export const projects: Project[] = [
  { id: 'rsvip', name: 'RSViP Online', detail: 'Scheduling, booking pages and calendar sync', tone: 'rsvip', href: 'https://rsviponline.com', external: true },
  { id: 'osolution', name: 'OSolution DevDesk', detail: 'Developer workspace in mixed reality', tone: 'osolution', href: '/osolution', image: '/osolution/card.webp', imageAlt: 'A grizzly bear wearing a mixed reality headset' },
  { id: 'connectgrid', name: 'Connection Grid', detail: 'Modular integration for public institutions and enterprises', tone: 'connectgrid', href: '/connectgrid' },
  { id: 'delicious-fitness', name: 'Delicious Fitness', detail: 'Social food and meal preparation · Preview', tone: 'green', href: 'https://staging.deliciousfitness.eu', external: true, image: '/projects/delicious-fitness.webp', imageAlt: 'Delicious Fitness mobile app preview' },
  { id: 'drive', name: 'SaaSolution Drive', detail: 'Private cloud storage and offline-first Edge/NAS sync', tone: 'drive', href: '/drive' },
  { id: 'hospitalityos', name: 'hospitalityOS', detail: 'Multilingual hotel website and brand platform', tone: 'hospitalityos', href: 'https://hospitalityos.es/en', external: true, image: '/projects/hospitalityos.svg', imageAlt: 'HospitalityOS official network mark' },
  { id: 'hospitalitytv', name: 'HospitalityTV', detail: 'A smarter in-room guest experience', tone: 'hospitalitytv', href: 'https://hospitalitytv.es/en', external: true, image: '/projects/hospitalitytv-dashboard.webp', imageAlt: 'HospitalityTV guest-screen preview' },
];

