import '@/app/media-network.css';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { Advertise, ChannelPage, Partners } from '@/components/media-network/pages';
import { channelByKey } from '@/lib/media-network/catalog';
import { isMediaLang, mnLangs, mnPath, mnWorkspacePath } from '@/lib/media-network/routes';
import { workspaceAccess } from '@/lib/media-network/workspace-access';

export const metadata = {title:'SaaSolution Media', robots:{index:false,follow:false}};

export default async function Page({params}: {params:Promise<{lang:string;view:string}>}) {
  const {lang, view} = await params;
  if (!isMediaLang(lang)) notFound();
  const scope = view === 'advertise' || view === 'partners' ? view : 'directory';
  const access = await workspaceAccess(await headers(), scope);
  if (!access.ok) notFound();
  const key = view === 'advertise' || view === 'partners' ? view : channelByKey(view)?.key;
  if (!key) notFound();
  return <div className="mn" lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-i18n-skip>
    <header className="mn-header"><a className="mn-brand" href={mnPath(lang,'landing')}>SaaSolution Media</a>
      <nav className="mn-nav" aria-label="Languages">{mnLangs.map(language =>
        <a key={language} lang={language} hrefLang={language} href={mnWorkspacePath(language,key)} aria-current={language === lang ? 'page' : undefined}>
          {new Intl.DisplayNames(language,{type:'language'}).of(language)}</a>)}</nav></header>
    <main id="main">{key === 'advertise' ? <Advertise lang={lang} email={access.email}/> : key === 'partners' ? <Partners lang={lang} email={access.email}/> : <ChannelPage lang={lang} channel={key}/>}</main>
  </div>;
}

