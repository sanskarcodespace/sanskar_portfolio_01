import type { NextConfig } from 'next';

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: { root: process.cwd() },
  async headers() {
    return [
      {
        // Public image names are stable, so keep their freshness window bounded.
        // Next handles immutable, fingerprinted chunks and fonts separately.
        source: '/:path*.:ext(webp|svg)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      },
      {
        source: '/Sanskar-Sharma-Resume.pdf',
        headers: [
          { key: 'Content-Disposition', value: 'attachment; filename="Sanskar-Sharma-Resume.pdf"' },
        ],
      },
    ];
  },
};
export default config;
