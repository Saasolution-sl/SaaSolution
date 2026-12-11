import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { PortalLogin } from '@/components/media-network/portal-login';
import { MediaSiteFrame } from '@/components/media-network/site-frame';
import { signupCopy } from '@/lib/media-network/portal-login-copy';
import { isMediaLang, mnWorkspacePath } from '@/lib/media-network/routes';
import { workspaceAccess } from '@/lib/media-network/workspace-access';
import '@/components/media-network/portal.css';

export const metadata = { title: 'Get started | SaaSolution Media', robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{lang:string; intent:string}> }) {
  const { lang, intent } = await params;
  if (!isMediaLang(lang) || (intent !== 'advertise' && intent !== 'partners')) notFound();
  const destination = mnWorkspacePath(lang, intent);
  if ((await workspaceAccess(await headers(), intent)).ok) redirect(destination);
  const text = signupCopy(lang);
  return <MediaSiteFrame lang={lang} portal>
    <PortalLogin lang={lang} text={{...text, title:text[intent]}} destination={destination} intent={intent}/>
  </MediaSiteFrame>;
}
