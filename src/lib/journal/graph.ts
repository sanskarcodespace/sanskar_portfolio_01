import { personFor, profile } from '@/lib/profile';
import { projects } from '@/lib/projects';
import { inspectBody } from './seo';
import type { Article } from './articles';
import type { Manuscript } from './copy';
export function articleGraph(
  a: Article,
  copy: Manuscript,
  canonical: string,
  origin: string,
  image: string,
  cms?: { author: { name: string }; works: Record<string, string>[] },
) {
  const author =
    a.author === (cms?.author.name || profile.name)
      ? cms?.author || personFor(origin)
      : { '@type': 'Person', name: a.author };
  const paths = new Set<string>();
  const links = copy.rich ? inspectBody(copy.rich).links : new Set<string>();
  for (const link of a.links) links.add(link.href);
  if (!copy.rich)
    for (const chapter of copy.chapters)
      for (const block of chapter.blocks)
        if (typeof block !== 'string' && block.kind === 'link') links.add(block.href);
  for (const href of links) {
    try {
      const url = new URL(href, origin);
      if (url.origin === origin) paths.add(url.pathname.replace(/\/$/, ''));
    } catch {
      continue;
    }
  }
  const mentions = (cms?.works ?? projects)
    .filter((p) => paths.has('/projects/' + p.slug))
    .map((p) => ({
      '@type': 'CreativeWork',
      '@id': origin + '/projects/' + p.slug + '#work',
      name: p.name,
      url: origin + '/projects/' + p.slug,
    }));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        '@id': canonical + '#article',
        url: canonical,
        mainEntityOfPage: canonical,
        headline: a.title,
        description: a.seo.description,
        image,
        articleSection: a.category,
        author,
        keywords: a.tags.length ? a.tags : undefined,
        mentions: mentions.length ? mentions : undefined,
        datePublished: a.publishedAt ?? undefined,
        dateModified: a.updatedAt ?? undefined,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          ['Home', origin + '/'],
          ['Journal', origin + '/articles'],
          [a.title, canonical],
        ].map(([name, path], i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name,
          item: path,
        })),
      },
    ],
  };
}
