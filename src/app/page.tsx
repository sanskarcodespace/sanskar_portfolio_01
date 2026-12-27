import { pageMetadata, PortfolioData } from '@/lib/metadata';
import { website } from '@/lib/cms/server';
import { shown } from '@/lib/cms/model';
import { Contact } from '@/components/contact/Contact';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { Opening } from '@/components/Opening';
import { ThemeCord } from '@/components/ThemeCord';
import { Gallery } from '@/components/gallery/Gallery';
import { listArticles } from '@/lib/journal/source';
import { Journal } from '@/components/journal/Journal';
import { Story } from '@/components/story/Story';
import { Extras } from '@/components/SiteContent';
import { Fragment } from 'react';

export const generateMetadata = () => pageMetadata();

export default async function Home() {
  const site = await website();
  if (site.ai[0].version === '0')
    return (
      <main className="frame cms-extra">
        <h1>Portfolio</h1>
        <p>Temporarily unavailable. Please try again shortly.</p>
      </main>
    );
  const articles = shown(site, 'articles') ? await listArticles() : [];
  const journal = articles.length > 0,
    projects = site.projects;
  const sections: Record<string, React.ReactNode> = {
    work: (
      <>
        {projects.some((p) => p.featured === '1') && <Gallery />}
        {projects.some((p) => p.featured !== '1') && (
          <section
            className="frame cms-extra"
            id={projects.some((p) => p.featured === '1') ? undefined : 'work'}
          >
            <h2>More projects</h2>
            <div className="cms-grid">
              {projects
                .filter((p) => p.featured !== '1')
                .map((p) => (
                  <a key={p.id} href={'/projects/' + p.slug}>
                    {p.name} ↗
                  </a>
                ))}
            </div>
          </section>
        )}
      </>
    ),
    story: (
      <>
        {site.about[0]?.bio && (
          <section className="frame cms-extra">
            <h2>About me</h2>
            <p>{site.about[0].bio}</p>
          </section>
        )}
        {site.story.length > 0 && <Story />}
      </>
    ),
    articles: journal && <Journal articles={articles} />,
  };
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <PortfolioData />
      <Opening />
      <Header journal={journal} />
      <aside aria-label="Appearance">
        <ThemeCord />
      </aside>
      <main id="main">
        <Hero />
        {site.sections
          .filter((s) => s.id !== 'contact')
          .map(({ id }) => (
            <Fragment key={id}>{sections[id] ?? <Extras site={site} id={id} />}</Fragment>
          ))}
      </main>
      {shown(site, 'contact') && <Contact journal={journal} />}
    </>
  );
}
