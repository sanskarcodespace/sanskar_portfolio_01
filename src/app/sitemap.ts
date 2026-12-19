import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { projects } from '@/lib/projects';
import { siteFor } from '@/lib/site';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { origin } = siteFor((await headers()).get('host'));
  return [
    { url: origin + '/' },
    ...projects.map(({ slug }) => ({ url: origin + '/projects/' + slug })),
  ];
}
