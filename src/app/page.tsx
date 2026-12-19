import { pageMetadata, PortfolioData } from '@/lib/metadata';
import { Contact } from '@/components/contact/Contact';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { Opening } from '@/components/Opening';
import { ThemeCord } from '@/components/ThemeCord';
import { Gallery } from '@/components/gallery/Gallery';
import { Story } from '@/components/story/Story';

export const generateMetadata = () => pageMetadata();

export default function Home() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <PortfolioData />
      <Opening />
      <Header />
      <aside aria-label="Appearance">
        <ThemeCord />
      </aside>
      <main id="main">
        <Hero />
        <Gallery />
        <Story />
      </main>
      <Contact />
    </>
  );
}
