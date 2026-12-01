import { MediaRoute, metadataFor } from '@/components/media-network/route-page';

export const revalidate = 300;
export const metadata = metadataFor('en', 'landing');
export default function Page() {
  return <MediaRoute lang="en" />;
}
