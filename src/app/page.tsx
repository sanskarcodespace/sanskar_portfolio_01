import { Contact } from '@/components/contact/Contact';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { Opening } from '@/components/Opening';
import { ThemeCord } from '@/components/ThemeCord';
import { Gallery } from '@/components/gallery/Gallery';
import { Story } from '@/components/story/Story';

export default function Home() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Opening />
      <Header />
      <ThemeCord />
      <main id="main">
        <Hero />
        <Gallery />
        <Story />
      </main>
      <Contact />
    </>
  );
}
