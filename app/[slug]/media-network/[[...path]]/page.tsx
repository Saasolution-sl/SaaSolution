import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MediaRoute, metadataFor } from '@/components/media-network/route-page';
import { isMediaLang, mnLangs, mnPageKeys, mnResolve } from '@/lib/media-network/routes';

export const revalidate = 300;
export const dynamicParams = false;
type Params = Promise<{ slug: string; path?: string[] }>;

export function generateStaticParams() {
  return mnLangs.filter(lang => lang !== 'en' && lang !== 'es').flatMap(slug =>
    mnPageKeys.map(key => ({ slug, path: key === 'landing' ? [] : [key] })));
}

async function resolve(params: Params) {
  const {slug, path} = await params;
  if (!isMediaLang(slug) || slug === 'en' || slug === 'es') notFound();
  const key = mnResolve(path);
  if (!key) notFound();
  return {lang: slug, key} as const;
}

export async function generateMetadata({params}: {params: Params}): Promise<Metadata> {
  const {lang, key} = await resolve(params);
  return metadataFor(lang, key);
}

export default async function Page({params}: {params: Params}) {
  const {lang, key} = await resolve(params);
  return <MediaRoute lang={lang} slug={key === 'landing' ? undefined : key} />;
}
