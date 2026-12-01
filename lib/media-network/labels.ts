import type { L } from './types.ts';

/** Display names of advertising categories (en/es). */
export const categoryLabels: Record<string, L> = {
  'food-drink': { en: 'Food & drink', es: 'Alimentación y bebidas' }, retail: { en: 'Retail', es: 'Comercio' },
  'tourism-leisure': { en: 'Tourism & leisure', es: 'Turismo y ocio' }, 'local-services': { en: 'Local services', es: 'Servicios locales' },
  'real-estate': { en: 'Real estate', es: 'Inmobiliaria' }, automotive: { en: 'Automotive', es: 'Automoción' },
  finance: { en: 'Finance', es: 'Finanzas' }, 'health-wellness': { en: 'Health & wellness', es: 'Salud y bienestar' },
  education: { en: 'Education', es: 'Educación' }, technology: { en: 'Technology', es: 'Tecnología' }, events: { en: 'Events', es: 'Eventos' },
  'public-institutional': { en: 'Public / institutional', es: 'Público / institucional' }, alcohol: { en: 'Alcohol', es: 'Alcohol' },
  gambling: { en: 'Gambling', es: 'Juego' }, political: { en: 'Political', es: 'Político' }, adult: { en: 'Adult', es: 'Adultos' },
  'tobacco-vaping': { en: 'Tobacco & vaping', es: 'Tabaco y vapeo' },
};
