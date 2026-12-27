import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { website } from '@/lib/cms/server';
import { siteFor } from '@/lib/site';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { origin, indexable } = siteFor((await headers()).get('host'));
  if (!indexable || (await website()).seo[0].index !== '1')
    return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/admin', '/website-preview'] },
    sitemap: origin + '/sitemap.xml',
  };
}
