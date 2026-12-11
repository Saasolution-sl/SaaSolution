import '@/app/media-network.css';
import { headers } from 'next/headers';
import { portalLoginCopy, signupCopy } from '@/lib/media-network/portal-login-copy';
import { mnPath, mnWorkspacePath, type Lang } from '@/lib/media-network/routes';
import { workspaceAccess } from '@/lib/media-network/workspace-access';
import './portal.css';
import { MediaSiteFrame } from './site-frame';
import { PortalLogin } from './portal-login';
import { PrivateTool } from './private-tool';

export async function PortalEntry({lang}: {lang:Lang}) {
  const access = await workspaceAccess(await headers(), 'portal');
  const text = portalLoginCopy(lang);
  const signup = signupCopy(lang);
  return <MediaSiteFrame lang={lang} portal>
    {access.ok
      ? <div className="mn sm-workspace"><PrivateTool tool="portal" inputs={{lang,advertiseHref:mnWorkspacePath(lang,'advertise')}} error={text.generic}/></div>
      : <><PortalLogin lang={lang} text={text} destination={mnPath(lang,'portal')}/>
        <nav className="sm-wrap sm-signup-links" aria-label={signup.title}>
          <a className="sm-text-link" href={'/media-network/signup/' + lang + '/advertise'}>{signup.advertise}</a>
          <a className="sm-text-link" href={'/media-network/signup/' + lang + '/partners'}>{signup.partners}</a>
        </nav></>}
  </MediaSiteFrame>;
}
