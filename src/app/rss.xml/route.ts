import { headers } from 'next/headers';
import { releases } from '@/lib/journal/source';
import { xml } from '@/lib/journal/seo';
import { siteFor } from '@/lib/site';
import { profile } from '@/lib/profile';

export async function GET() {
  const { origin } = siteFor((await headers()).get('host'));
  const articles = await releases();
  const items = articles.map((a) =>
    [
      '<item>',
      '<title>' + xml(a.title) + '</title>',
      '<link>' + xml(origin + '/articles/' + a.slug) + '</link>',
      '<guid isPermaLink="false">journal:' + xml(a.id) + '</guid>',
      '<dc:creator>' + xml(a.author) + '</dc:creator>',
      '<category>' + xml(a.category) + '</category>',
      '<description>' + xml(a.seo.description) + '</description>',
      a.publishedAt ? '<pubDate>' + new Date(a.publishedAt).toUTCString() + '</pubDate>' : '',
      '</item>',
    ].join(''),
  );
  return new Response(
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom"><channel>',
      '<title>' + xml(profile.name) + ' · My Digital Journal</title>',
      '<link>' + xml(origin) + '/</link>',
      '<atom:link href="' + xml(origin) + '/rss.xml" rel="self" type="application/rss+xml"/>',
      '<description>Articles on web development, automation and research.</description>',
      ...items,
      '</channel></rss>',
    ].join('\n'),
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'no-store' } },
  );
}
