import { channelKeys, type ChannelKey } from './types.ts';

/**
 * Public page map. English lives at /media-network/*, Spanish at /es/media-network/* (same slugs), so each language has
 * its own indexable URL with correct canonical and hreflang. The site's other languages fall back to English here,
 * exactly as the Consulting & Auditing area does.
 */
export type Lang = 'en' | 'es';
export const mnLangs: Lang[] = ['en', 'es'];
export const mnPageKeys = ['landing', 'advertise', 'partners', ...channelKeys] as const;
/** `portal` is a real page but deliberately NOT in mnPageKeys: it is not indexed, not in the sitemap, not statically enumerated. */
export type MnPageKey = (typeof mnPageKeys)[number] | 'portal';

export const MN_BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://saasolution.es';
const prefix = (lang: Lang) => (lang === 'es' ? '/es/media-network' : '/media-network');

export const mnPath = (lang: Lang, key: MnPageKey) => `${prefix(lang)}${key === 'landing' ? '' : `/${key}`}`;
export const mnUrl = (lang: Lang, key: MnPageKey) => `${MN_BASE_URL}${mnPath(lang, key)}`;
export const mnAlternates = (key: MnPageKey) => ({ en: mnUrl('en', key), es: mnUrl('es', key), 'x-default': mnUrl('en', key) });

export function mnResolve(slug: string[] | undefined): (typeof mnPageKeys)[number] | null {
  if (!slug || slug.length === 0) return 'landing';
  if (slug.length !== 1) return null;
  return (mnPageKeys as readonly string[]).includes(slug[0]) && slug[0] !== 'landing' ? (slug[0] as (typeof mnPageKeys)[number]) : null;
}

/** Equivalent Media Network page in another language for a pathname, or null if it is not one. */
export function mnEquivalentPath(pathname: string, target: Lang): string | null {
  const clean = pathname.replace(/\/+$/, '');
  const m = /^(?:\/es)?\/media-network(?:\/([\w-]+))?$/.exec(clean);
  if (!m) return null;
  const key = (m[1] ?? 'landing') as MnPageKey;
  return key === 'portal' || (mnPageKeys as readonly string[]).includes(key) ? mnPath(target, key) : null;
}

export const isChannelKey = (k: string): k is ChannelKey => (channelKeys as readonly string[]).includes(k);
