import { notFound } from 'next/navigation';
import { PortalEntry } from '@/components/media-network/portal-entry';
import { isMediaLang } from '@/lib/media-network/routes';

export const metadata = {title:'SaaSolution Media', robots:{index:false,follow:false}};
export default async function Page({params}: {params:Promise<{slug:string}>}) {
  const {slug} = await params;
  if (!isMediaLang(slug) || slug === 'en' || slug === 'es') notFound();
  return <PortalEntry lang={slug}/>;
}

