import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { releases } from '@/lib/journal/source';
import { release } from '@/lib/cms/server';
import { siteFor } from '@/lib/site';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { origin } = siteFor((await headers()).get('host'));
  const { site, changed } = await release(),
    projects = site.projects;
  const articles = await releases();
  const primary = new Set(articles.filter((a) => !a.cover.design?.canonicalId).map((a) => a.id));
  const canonical = articles.filter((a) => !primary.has(a.cover.design?.canonicalId || ''));
  return [
    ...(articles.length ? [{ url: origin + '/articles' }] : []),
    ...canonical.map((a) => ({
      url: origin + '/articles/' + a.slug,
      lastModified: a.updatedAt ?? a.publishedAt ?? undefined,
    })),
    { url: origin + '/', lastModified: changed || undefined },
    ...(site.bioPage[0]
      ? [{ url: origin + (site.bioPage[0].canonical || '/about'), lastModified: changed || undefined }]
      : []),
    ...(site.certificates.length
      ? [
          {
            url: origin + (site.shelf[0].canonical || '/certificates'),
            lastModified: changed || undefined,
          },
        ]
      : []),
    ...(site.gitPage.length
      ? [{ url: origin + (site.gitPage[0].canonical || '/github'), lastModified: changed || undefined }]
      : []),
    ...projects
      .filter((p) => !p.canonical || p.canonical === '/projects/' + p.slug)
      .map(({ slug }) => ({ url: origin + '/projects/' + slug, lastModified: changed || undefined })),
  ];
}
