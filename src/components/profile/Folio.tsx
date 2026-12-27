import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import localFont from 'next/font/local';
import { website } from '@/lib/cms/server';
import { shown } from '@/lib/cms/model';
import { localJournal } from '@/lib/journal/source';
import { Header } from '../Header';
import { ThemeCord } from '../ThemeCord';
import { Contact } from '../contact/Contact';
import { Reveal } from './Motion';
import './folio.css';

const ink = localFont({
  src: '../../../node_modules/@fontsource-variable/caveat/files/caveat-latin-wght-normal.woff2',
  variable: '--hand',
  weight: '400 700',
  display: 'swap',
});
export async function Unavailable({ title }: { title: string }) {
  if (!(await headers()).get('x-cms-preview')) notFound();
  return (
    <main className="frame cms-extra">
      <h1>{title}</h1>
      <p>
        No visible content in this edition. Check entry visibility and section settings in the dashboard.
      </p>
    </main>
  );
}
export async function Folio({ children, section }: { children: React.ReactNode; section: string }) {
  const site = await website(),
    journal = shown(site, 'articles') && (await localJournal());
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header journal={journal} project={section} />
      <aside aria-label="Appearance">
        <ThemeCord />
      </aside>
      <main id="main" className={'profile-page frame ' + ink.variable}>
        <Reveal />
        {children}
      </main>
      {shown(site, 'contact') && <Contact catalogue journal={journal} />}
    </>
  );
}
