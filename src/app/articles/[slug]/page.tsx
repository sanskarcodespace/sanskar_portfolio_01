import { cache } from 'react';
import type { Metadata } from 'next';
import { permanentRedirect, notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { siteFor } from '@/lib/site';
import { projects } from '@/lib/projects';
import { profile } from '@/lib/profile';
import { personFor } from '@/lib/metadata';
import { inspectBody } from '@/lib/journal/seo';
import { listArticles, getCopy, redirectFor, canonicalFor } from '@/lib/journal/source';
import { journalIdentity } from '@/lib/portfolio-admin/data';
import { OpeningSpread, Portrait } from '@/components/journal/OpeningSpread';
import { Signoff } from '@/components/journal/Cover';
import { Magazine } from '@/components/journal/Magazine';
import { HireButton } from '@/components/contact/EnquiryProvider';
import { Essay } from '@/components/journal/Manuscript';
import { Reading, AskArticle } from '@/components/journal/Reading';
import '@/components/journal/journal.css';
import '@/components/journal/reading.css';

type Props = { params: Promise<{ slug: string }> };
const issue = cache(async (slug: string) => {
  const articles = await listArticles();
  const article = articles.find((a) => a.slug === slug);
  if (!article) {
    const redirect = await redirectFor(slug);
    if (redirect) permanentRedirect('/articles/' + redirect);
    notFound();
  }
  const copy = await getCopy(slug);
  if (!copy) notFound();
  const request = await headers();
  const host = request.get('host');
  const site = siteFor(host);
  const draft = article.status === 'draft';
  const origin = draft ? 'http://' + host : site.origin;
  const canonical = origin + (await canonicalFor(article));
  const image = new URL(article.seo.socialImage, origin).href;
  return {
    articles,
    article,
    copy,
    draft,
    canonical,
    origin,
    image,
    index: !draft && site.indexable,
    nonce: request.get('x-nonce') ?? undefined,
  };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { article: a, canonical, image, index } = await issue((await params).slug);
  const share = {
    title: a.seo.ogTitle || a.seo.title,
    description: a.seo.ogDescription || a.seo.description,
    images: [
      {
        url: image,
        alt: a.seo.socialAlt,
        ...(a.seo.socialImage.endsWith('/social') && { width: 1200, height: 630 }),
      },
    ],
  };
  return {
    title: a.seo.title,
    description: a.seo.description,
    authors: [{ name: a.author }],
    robots: { index, follow: index },
    alternates: { canonical, types: { 'application/rss+xml': new URL('/rss.xml', canonical).href } },
    openGraph: {
      type: 'article',
      url: canonical,
      ...share,
      siteName: profile.name,
      authors: a.author === profile.name ? [profile.linkedin] : undefined,
      tags: a.tags,
      section: a.category,
      publishedTime: a.publishedAt ?? undefined,
      modifiedTime: a.updatedAt ?? undefined,
    },
    twitter: {
      card: 'summary_large_image',
      ...share,
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const {
    article: a,
    copy,
    articles,
    draft,
    canonical,
    origin,
    nonce,
    image,
  } = await issue((await params).slug);
  const identity = await journalIdentity();
  const index = articles.indexOf(a);
  const relevance = (other: typeof a) =>
    Number(other.category === a.category) * 2 + other.tags.filter((tag) => a.tags.includes(tag)).length;
  const related = articles
    .filter((b) => b.id !== a.id)
    .sort((b, c) => relevance(c) - relevance(b))
    .slice(0, 2);
  const chapters = [
    { id: 'introduction', heading: 'Introduction' },
    ...copy.chapters.map(({ id, heading }) => ({ id, heading })),
  ];
  const author = a.author === profile.name ? personFor(origin) : { '@type': 'Person', name: a.author };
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
  const mentions = projects
    .filter((p) => paths.has('/projects/' + p.slug))
    .map((p) => ({
      '@type': 'CreativeWork',
      '@id': origin + '/projects/' + p.slug + '#work',
      name: p.name,
      url: origin + '/projects/' + p.slug,
    }));
  const schema = {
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
  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <Reading
        slug={a.slug}
        title={a.title}
        theme={a.cover.theme}
        draft={draft}
        canonical={canonical}
        chapters={chapters}
        hero={<OpeningSpread article={a} photo={identity?.photo_id} />}
        ending={
          related.length > 0 && (
            <section className="more-issues" aria-labelledby="more-issues">
              <p className="print-label">From the journal</p>
              <h2 id="more-issues">Continue exploring.</h2>
              <div className="related-rack">
                {related.map((other, i) => (
                  <div key={other.slug} data-reveal="">
                    <Magazine article={other} index={i} />
                    <a href={'/articles/' + other.slug}>
                      <span>
                        Vol. {other.volume} / {other.readingMinutes} min read
                      </span>
                      {other.title} ↗
                    </a>
                  </div>
                ))}
              </div>
              <nav aria-label="Article navigation">
                {index > 0 && <a href={'/articles/' + articles[index - 1].slug}>← Previous Article</a>}
                {articles[index + 1] && (
                  <a className="forward-issue" href={'/articles/' + articles[index + 1].slug}>
                    Next Article →
                  </a>
                )}
              </nav>
            </section>
          )
        }
      >
        {!copy.rich && !copy.chapters.length && draft && (
          <p className="draft-empty">Metadata preview · This draft has no article body yet.</p>
        )}
        <Essay copy={copy} description={a.description} />
        <footer className="postscript">
          <nav aria-label="Relevant work">
            {a.links.map((link) => (
              <a href={link.href} key={link.href}>
                {link.label} ↗
              </a>
            ))}
            {a.id === 'fit' && <a href={projects[0].live}>Try FitSnap ↗</a>}
          </nav>
          <div className="writer">
            <Portrait photo={identity?.photo_id} />
            <div>
              <h2>{a.author}</h2>
              <strong>Full-Stack Developer</strong>
              <p>
                {identity?.bio ||
                  'I build web applications and client websites. I also explore workflow automation and quantum computing.'}
              </p>
              <nav aria-label="About Sanskar">
                <a href={profile.github}>GitHub ↗</a>
                <a href={profile.linkedin}>LinkedIn ↗</a>
                <a href="/#story">My Story ↗</a>
              </nav>
              <Signoff />
            </div>
          </div>
          <div
            className="invitation"
            data-article-guide={JSON.stringify({ title: a.title, draft, slug:a.slug, prompts: copy.prompts, chapters })}
          >
            <h2>{copy.invitation}</h2>
            <div>
              <HireButton project={a.id !== 'qubit'} className="pill primary">
                {a.id === 'qubit' ? 'Get in Touch' : 'Discuss Your Project'} ↗
              </HireButton>
              <a href="/#work">Explore My Work ↗</a>
            </div>
            <AskArticle />
          </div>
        </footer>
      </Reading>
    </>
  );
}
