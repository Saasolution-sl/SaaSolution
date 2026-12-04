import { channelKeys, type ChannelKey } from './types.ts';

/** English uses its original URL. Other languages share the same page slugs under a locale prefix. */
export const mnLangs = ['en', 'es', 'nl', 'ar', 'pt', 'fr', 'de'] as const;
export type Lang = (typeof mnLangs)[number];
export const isMediaLang = (value: string): value is Lang => mnLangs.some(lang => lang === value);
export const mediaLocale = { en: 'en-GB', es: 'es-ES', nl: 'nl-NL', ar: 'ar', pt: 'pt-PT', fr: 'fr-FR', de: 'de-DE' } as const;
export function mediaPathLang(path: string): Lang | undefined {
  const match = /^\/(?:([a-z]{2})\/)?media-network(?:\/|$)/.exec(path);
  if (!match) return undefined;
  const lang = match[1] ?? 'en';
  return isMediaLang(lang) ? lang : undefined;
}
export const mnPageKeys = ['landing', 'advertise', 'partners', ...channelKeys] as const;
/** `portal` is a real page but deliberately NOT in mnPageKeys: it is not indexed, not in the sitemap, not statically enumerated. */
export type MnPageKey = (typeof mnPageKeys)[number] | 'portal';

export const MN_BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://saasolution.es';
const prefix = (lang: Lang) => (lang === 'en' ? '/media-network' : `/${lang}/media-network`);

export const mnPath = (lang: Lang, key: MnPageKey) => `${prefix(lang)}${key === 'landing' ? '' : `/${key}`}`;
export const mnUrl = (lang: Lang, key: MnPageKey) => `${MN_BASE_URL}${mnPath(lang, key)}`;
export const mnAlternates = (key: MnPageKey) => ({ ...Object.fromEntries(mnLangs.map(lang => [lang, mnUrl(lang, key)])), 'x-default': mnUrl('en', key) });

export function mnResolve(slug: string[] | undefined): (typeof mnPageKeys)[number] | null {
  if (!slug || slug.length === 0) return 'landing';
  if (slug.length !== 1) return null;
  return (mnPageKeys as readonly string[]).includes(slug[0]) && slug[0] !== 'landing' ? (slug[0] as (typeof mnPageKeys)[number]) : null;
}

/** Equivalent Media Network page in another language for a pathname, or null if it is not one. */
export function mnEquivalentPath(pathname: string, target: Lang): string | null {
  const clean = pathname.replace(/\/+$/, '');
  if (!mediaPathLang(clean)) return null;
  const m = /^(?:\/[a-z]{2})?\/media-network(?:\/([\w-]+))?$/.exec(clean);
  if (!m) return null;
  const key = (m[1] ?? 'landing') as MnPageKey;
  return key === 'portal' || (mnPageKeys as readonly string[]).includes(key) ? mnPath(target, key) : null;
}

export const isChannelKey = (k: string): k is ChannelKey => (channelKeys as readonly string[]).includes(k);
