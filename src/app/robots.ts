import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { siteFor } from '@/lib/site';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { origin, indexable } = siteFor((await headers()).get('host'));
  if (!indexable) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/admin'] },
    sitemap: origin + '/sitemap.xml',
  };
}
