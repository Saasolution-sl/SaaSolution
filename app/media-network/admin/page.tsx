import type { Metadata } from 'next';
import { AdminConsole } from '@/components/media-network/admin-console';

export const metadata: Metadata = { title: 'Media Network administration', robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main className="mn mn-admin-page" id="main" data-i18n-skip>
      <AdminConsole />
    </main>
  );
}
