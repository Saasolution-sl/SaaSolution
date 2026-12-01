import { childSlugs, MediaRoute, slugMetadata } from '@/components/media-network/route-page';

export const dynamicParams = false;
export const revalidate = 300;
export const generateStaticParams = childSlugs;
export const generateMetadata = ({ params }: { params: Promise<{ slug: string }> }) => slugMetadata('es', params);
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <MediaRoute lang="es" slug={(await params).slug} />;
}
