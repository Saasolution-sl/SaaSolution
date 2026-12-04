import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MediaRoute, metadataFor } from '@/components/media-network/route-page';
import { PortalApp } from '@/components/media-network/portal-app';
import { MediaShell } from '@/components/media-network/shell';
import { c, t } from '@/lib/media-network/content';
import { isMediaLang, mnLangs, mnPageKeys, mnPath, mnResolve } from '@/lib/media-network/routes';

export const revalidate = 300;
export const dynamicParams = false;
type Params = Promise<{ slug: string; path?: string[] }>;

export function generateStaticParams() {
  return mnLangs.filter(lang => lang !== 'en' && lang !== 'es').flatMap(slug =>
    [...mnPageKeys, 'portal'].map(key => ({ slug, path: key === 'landing' ? [] : [key] })));
}

async function resolve(params: Params) {
  const {slug, path} = await params;
  if (!isMediaLang(slug) || slug === 'en' || slug === 'es') notFound();
  const key = path?.length === 1 && path[0] === 'portal' ? 'portal' : mnResolve(path);
  if (!key) notFound();
  return {lang: slug, key} as const;
}

export async function generateMetadata({params}: {params: Params}): Promise<Metadata> {
  const {lang, key} = await resolve(params);
  return key === 'portal'
    ? {title: t(c.nav.portalTitle, lang), robots: {index: false, follow: false}}
    : metadataFor(lang, key);
}

export default async function Page({params}: {params: Params}) {
  const {lang, key} = await resolve(params);
  if (key === 'portal') return (
    <MediaShell lang={lang} page="portal" crumbs={[{label: c.nav.portalTitle, page: 'portal'}]}>
      <PortalApp lang={lang} advertiseHref={mnPath(lang, 'advertise')} />
    </MediaShell>
  );
  return <MediaRoute lang={lang} slug={key === 'landing' ? undefined : key} />;
}
