import { website } from '@/lib/cms/server';
import { pageMetadata } from '@/lib/metadata';
import { Folio, Unavailable } from '@/components/profile/Folio';
import { Archive } from '@/components/profile/Archive';
import { profileLinks } from '@/lib/cms/model';

export const generateMetadata = () => pageMetadata(undefined, 'certificates');
export default async function Certificates() {
  const site = await website(),
    shelf = site.shelf[0];
  if (!shelf || !site.certificates.length) return <Unavailable title="Certificates" />;
  return (
    <Folio section="certificates">
      <header className="archive-heading">
        <p className="folio-kicker">Document archive</p>
        <h1>{shelf.title}</h1>
        {shelf.intro && <p className="folio-deck">{shelf.intro}</p>}
      </header>
      <Archive />
      {profileLinks(site).some((l) => l.href === '/about#achievements') && (
        <a className="folio-link" href="/about#achievements">
          View achievements ↗
        </a>
      )}
    </Folio>
  );
}
