import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { siteFor } from '@/lib/site';
import { notFound } from 'next/navigation';
import { website } from '@/lib/cms/server';
import { shown } from '@/lib/cms/model';
import { Header } from '@/components/Header';
import { ThemeCord } from '@/components/ThemeCord';
import { Contact } from '@/components/contact/Contact';
import { Journal } from '@/components/journal/Journal';
import { journalIdentity } from '@/lib/portfolio-admin/data';
import { listArticles, journalCategories } from '@/lib/journal/source';

export async function generateMetadata(): Promise<Metadata> {
  const site = await website(),
    seo = site.seo[0];
  const { origin, indexable } = siteFor((await headers()).get('host'));
  return {
    alternates: {
      canonical: origin + '/articles',
      types: { 'application/rss+xml': origin + '/rss.xml' },
    },
    title: seo.journalTitle || 'My Digital Journal · ' + site.home[0].name,
    description:
      seo.journalDesc || site.home[0].name + '’s articles on web development, automation and research.',
    robots: { index: indexable && seo.index === '1', follow: indexable && seo.index === '1' },
  };
}

export default async function CataloguePage() {
  const articles = await listArticles();
  const identity = await journalIdentity();
  if (!articles.length && !identity) notFound();
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header project="articles" journal />
      <aside aria-label="Appearance">
        <ThemeCord />
      </aside>
      <main id="main">
        <Journal
          articles={articles}
          catalogue
          categoryNames={await journalCategories()}
          title={identity?.journal_title}
          intro={identity?.description}
        />
      </main>
      {shown(await website(), 'contact') && <Contact catalogue journal />}
    </>
  );
}
