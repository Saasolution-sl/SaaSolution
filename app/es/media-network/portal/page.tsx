import type { Metadata } from 'next';
import { MediaShell } from '@/components/media-network/shell';
import { PortalApp } from '@/components/media-network/portal-app';
import { c } from '@/lib/media-network/content';
import { mnPath } from '@/lib/media-network/routes';

export const metadata: Metadata = { title: 'Portal de clientes — SaaSolution Media Network', robots: { index: false, follow: false } };

export default function Page() {
  return (
    <MediaShell lang="es" page="portal" crumbs={[{ label: c.nav.portalTitle, page: 'portal' }]}>
      <PortalApp lang="es" advertiseHref={mnPath('es', 'advertise')} />
    </MediaShell>
  );
}
