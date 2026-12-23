import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { siteFor } from '@/lib/site';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { ThemeCord } from '@/components/ThemeCord';
import { Contact } from '@/components/contact/Contact';
import { Journal } from '@/components/journal/Journal';
import { journalIdentity } from '@/lib/portfolio-admin/data';
import { listArticles, journalCategories } from '@/lib/journal/source';

export async function generateMetadata(): Promise<Metadata> {
  const { origin, indexable } = siteFor((await headers()).get('host'));
  return {
    alternates: { canonical: origin + '/articles', types: { 'application/rss+xml': origin + '/rss.xml' } },
    title: 'My Digital Journal · Sanskar Sharma',
    description: 'Sanskar Sharma’s articles on web development, automation and research.',
    robots: { index: indexable, follow: indexable },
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
      <Contact catalogue journal />
    </>
  );
}
