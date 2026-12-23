import { pageMetadata, PortfolioData } from '@/lib/metadata';
import { Contact } from '@/components/contact/Contact';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { Opening } from '@/components/Opening';
import { ThemeCord } from '@/components/ThemeCord';
import { Gallery } from '@/components/gallery/Gallery';
import { listArticles } from '@/lib/journal/source';
import { Journal } from '@/components/journal/Journal';
import { Story } from '@/components/story/Story';

export const generateMetadata = () => pageMetadata();

export default async function Home() {
  const articles = await listArticles();
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <PortfolioData />
      <Opening />
      <Header journal={articles.length > 0} />
      <aside aria-label="Appearance">
        <ThemeCord />
      </aside>
      <main id="main">
        <Hero />
        <Gallery />
        <Story />
        {articles.length > 0 && <Journal articles={articles} />}
      </main>
      <Contact journal={articles.length > 0} />
    </>
  );
}
