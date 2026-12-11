import type { ChannelKey } from './types.ts';

export const mnLangs = ['en', 'es', 'nl', 'ar', 'pt', 'fr', 'de'] as const;
export type Lang = (typeof mnLangs)[number];
export const isMediaLang = (value: string): value is Lang => mnLangs.some(lang => lang === value);
export const mediaLocale = { en: 'en-GB', es: 'es-ES', nl: 'nl-NL', ar: 'ar', pt: 'pt-PT', fr: 'fr-FR', de: 'de-DE' } as const;

const workspaceRoute = /^\/media-network\/workspace\/([a-z]{2})\/([\w-]+)\/?$/;

export function mediaPathLang(path: string): Lang | undefined {
  const signup = /^\/media-network\/signup\/([a-z]{2})\/(advertise|partners)\/?$/.exec(path);
  if (signup) return isMediaLang(signup[1]) ? signup[1] : undefined;
  const workspace = workspaceRoute.exec(path);
  if (workspace) return isMediaLang(workspace[1]) ? workspace[1] : undefined;
  const match = /^\/(?:([a-z]{2})\/)?media-network(?:\/|$)/.exec(path);
  if (!match) return undefined;
  const lang = match[1] ?? 'en';
  return isMediaLang(lang) ? lang : undefined;
}

export const mnPageKeys = ['landing', 'advertise', 'partners'] as const;
type PublicKey = (typeof mnPageKeys)[number];
export type MnPageKey = PublicKey | ChannelKey | 'portal';
export const MN_BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://saasolution.es';
export const mnWorkspacePath = (lang: Lang, view: 'advertise' | 'partners' | ChannelKey) =>
  `/media-network/workspace/${lang}/${view}`;

export function mnPath(lang: Lang, key: MnPageKey) {
  const prefix = lang === 'en' ? '/media-network' : `/${lang}/media-network`;
  if (key === 'landing') return prefix;
  if (key === 'advertise' || key === 'partners' || key === 'portal') return `${prefix}/${key}`;
  return mnWorkspacePath(lang, key);
}
export const mnUrl = (lang: Lang, key: MnPageKey) => `${MN_BASE_URL}${mnPath(lang, key)}`;
export const mnAlternates = (key: MnPageKey) => ({ ...Object.fromEntries(mnLangs.map(lang => [lang, mnUrl(lang, key)])), 'x-default': mnUrl('en', key) });

export function mnResolve(slug: string[] | undefined): PublicKey | null {
  if (!slug?.length) return 'landing';
  if (slug.length === 1 && (slug[0] === 'advertise' || slug[0] === 'partners')) return slug[0];
  return null;
}

export function mnEquivalentPath(pathname: string, target: Lang): string | null {
  const path = pathname.replace(/\/+$/, '');
  if (!mediaPathLang(path)) return null;
  const signup = /^\/media-network\/signup\/[a-z]{2}\/(advertise|partners)$/.exec(path);
  if (signup) return '/media-network/signup/' + target + '/' + signup[1];
  const workspace = workspaceRoute.exec(path);
  if (workspace) return `/media-network/workspace/${target}/${workspace[2]}`;
  const match = /^(?:\/[a-z]{2})?\/media-network(?:\/(advertise|partners|portal))?$/.exec(path);
  return match ? mnPath(target, (match[1] ?? 'landing') as PublicKey | 'portal') : null;
}
