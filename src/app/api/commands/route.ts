import { release } from '@/lib/cms/server';
import { shown } from '@/lib/cms/model';
import { releases } from '@/lib/journal/source';
import { readFeed } from '@/lib/github/feed';
import { commands, entry } from '@/lib/commands';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };
  try {
    const { site, version } = await release();
    if (site.theme[0].commands !== '1') return Response.json({ disabled: true }, { headers });
    // Use the public editions view even with an owner session.
    const [articles, feed] = await Promise.all([
      shown(site, 'articles') ? releases() : [],
      readFeed(site).catch(() => null),
    ]);
    const visible = articles.filter(
      (a) => a.status === 'published' && (!a.publishedAt || Date.parse(a.publishedAt) <= Date.now()),
    );
    const extra = [];
    if (visible.length) {
      extra.push(
        entry('Article catalogue', 'Navigate', '/articles', '', 'journal articles insights'),
        entry('Magazine shelf', 'Navigate', '/#articles', '', 'articles journal'),
      );
      for (const a of visible)
        extra.push(
          entry(a.title, 'Article', '/articles/' + a.slug, a.category, [a.subtitle, ...a.tags].join(' ')),
        );
    }
    for (const r of feed?.repos || [])
      extra.push(
        entry(
          r.name,
          'Repository',
          '/github#repo-' + r.name.toLowerCase(),
          [r.language, r.projectName].filter(Boolean).join(' · '),
          'github ' + r.description + ' ' + Object.keys(r.bytes || {}).join(' '),
        ),
      );
    return Response.json(
      {
        base: request.headers.get('x-site-version') === String(version) ? undefined : commands(site),
        extra,
      },
      { headers },
    );
  } catch {
    return Response.json({ unavailable: true }, { status: 503, headers });
  }
}
