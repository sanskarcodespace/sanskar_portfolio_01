import { website } from '@/lib/cms/server';
import { media, timeline } from '@/lib/cms/model';
import { Picture } from '../SiteContent';
import { Trophy } from 'lucide-react';
export async function Honours() {
  const site = await website();
  const awards = [
    ...timeline(site)
      .filter((a) => a.type === 'Award')
      .map((a) => ({
        id: a.id,
        title: a.title,
        issuer: a.organisation,
        issued: a.date,
        description: a.points.join(' '),
        image: a.logo,
        url: a.url || media(site, a.certificate),
        slug: a.project,
      })),
    ...site.honours.map((a) => ({
      id: a.id,
      title: a.title,
      issuer: a.issuer,
      issued: a.issued,
      description: a.description,
      image: a.image,
      url: a.url,
      slug: site.projects.find((p) => p.id === a.project)?.slug,
    })),
  ];
  if (!awards.length) return null;
  return (
    <section className="honours" id="achievements">
      <h2>Achievements.</h2>
      {awards.map((a) => (
        <article id={'award-' + a.id} tabIndex={-1} key={a.id} data-appear>
          <div className="medal" aria-hidden="true">
            <div>
              <Trophy size="38%" strokeWidth="1.3" />
            </div>
          </div>
          <div>
            <span className="folio-kicker">{a.issued}</span>
            <h3>{a.title}</h3>
            <p>{a.issuer}</p>
            <p>{a.description}</p>
            {a.url && (
              <a className="folio-link" href={a.url} rel="noreferrer">
                View supporting document ↗
              </a>
            )}
            {a.slug && (
              <a className="folio-link" href={'/projects/' + a.slug}>
                Case study ↗
              </a>
            )}
          </div>
          {a.image && <Picture site={site} id={a.image} caption={a.title} />}
        </article>
      ))}
      {site.certificates.length > 0 && (
        <a className="folio-link" href="/certificates">
          Visit the certificate archive ↗
        </a>
      )}
    </section>
  );
}
