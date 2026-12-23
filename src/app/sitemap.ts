import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { releases } from '@/lib/journal/source';
import { projects } from '@/lib/projects';
import { siteFor } from '@/lib/site';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { origin } = siteFor((await headers()).get('host'));
  const articles = await releases();
  const primary = new Set(articles.filter((a) => !a.cover.design?.canonicalId).map((a) => a.id));
  const canonical = articles.filter((a) => !primary.has(a.cover.design?.canonicalId || ''));
  return [
    ...(articles.length ? [{ url: origin + '/articles' }] : []),
    ...canonical.map((a) => ({
      url: origin + '/articles/' + a.slug,
      lastModified: a.updatedAt ?? a.publishedAt ?? undefined,
    })),
    { url: origin + '/' },
    ...projects.map(({ slug }) => ({ url: origin + '/projects/' + slug })),
  ];
}
