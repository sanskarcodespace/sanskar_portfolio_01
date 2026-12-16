import type { NextConfig } from 'next';

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: { root: process.cwd() },
  async headers() {
    return [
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
