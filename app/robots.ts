import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/media-network/admin', '/media-network/portal', '/es/media-network/portal'] },
    sitemap: 'https://saasolution.es/sitemap.xml',
  };
}
