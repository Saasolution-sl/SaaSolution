import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ['pg'],
  async redirects() {
    return [
      { source: '/consultancy', destination: '/en/consulting-auditing/strategic-consultancy', permanent: true },
      { source: '/products/hospitalityos', destination: 'https://hospitalityos.es/en', permanent: true },
      { source: '/products/hospitalitytv', destination: 'https://hospitalitytv.es/en', permanent: true },
    ];
  },
  outputFileTracingIncludes: { '/api/media-network/workspace/assets/*': ['./.media-workspace/*.js'], '/media-network-player/runtime':['./.media-workspace/runtime.js'] },
  async headers() {
    return [
      {
        // Signage player: always fresh, locked-down. It must be same-origin with the API (it talks to /api/media-network only).
        source: '/media-network-player/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-cache' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Content-Security-Policy', value: "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' blob:; media-src 'self' blob:; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" },
        ],
      },
      {
        // Website embed: versioned, cacheable for an hour, loadable by any partner site.
        source: '/embed/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=3600' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
