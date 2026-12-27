import Link from 'next/link';
import { media, lines, type Row, type Site } from '@/lib/cms/model';
import { HireButton } from './contact/EnquiryProvider';

export function Picture({ site, id, caption = '' }: { site: Site; id: string; caption?: string }) {
  const src = media(site, id);
  return src ? (
    <img
      loading="lazy"
      src={src}
      srcSet={[400, 704, 1000, 1600].map((w) => src + '?w=' + w + ' ' + w + 'w').join(',')}
      sizes="(max-width:760px) 95vw, 800px"
      alt={site.media.find((m) => m.id === id)?.alt || caption}
    />
  ) : null;
}
export function Blocks({ site, blocks }: { site: Site; blocks: Row[] }) {
  return (
    <>
      {blocks
        .filter((b) => b.type !== 'Detail')
        .map((b) => (
          <section className="cms-block" key={b.id}>
            {b.title && b.type !== 'Link' && <h2>{b.title}</h2>}
            {b.type === 'Code' ? (
              <pre>
                <code>{b.body}</code>
              </pre>
            ) : b.type === 'Features' ? (
              <ul>
                {lines(b.body).map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ul>
            ) : (
              <>
                {b.type === 'Video' && (
                  <video controls preload="metadata" src={media(site, b.video)} aria-label={b.title} />
                )}
                {b.type === 'Link' && <a href={b.url}>{b.title || b.url} ↗</a>}
                {['Image', 'Diagram'].includes(b.type) && (
                  <Picture site={site} id={b.image} caption={b.title} />
                )}
                {b.type === 'Gallery' && (
                  <div className="cms-grid">
                    {lines(b.gallery).map((id, i) => (
                      <a key={i} href={media(site, id)}>
                        <Picture site={site} id={id} />
                      </a>
                    ))}
                  </div>
                )}
                {b.body && <p>{b.body}</p>}
              </>
            )}
          </section>
        ))}
    </>
  );
}
export function Extras({ site, id }: { site: Site; id: string }) {
  if (id === 'certificates')
    return site.certificates.length ? (
      <section className="frame cms-extra" id={id}>
        <a href="/certificates">
          <h2>{site.shelf[0].title} ↗</h2>
        </a>
      </section>
    ) : null;
  const rows = site[id];
  if (!rows.length) return null;
  return (
    <section className="frame cms-extra" id={id}>
      <h2>{id[0].toUpperCase() + id.slice(1)}</h2>
      <div className="cms-grid">
        {[...rows]
          .sort((a, b) => Number(b.featured || 0) - Number(a.featured || 0))
          .map((r) => {
            const project = site.projects.find((p) => p.id === r.project);
            return (
              <article key={r.id}>
                <Picture site={site} id={r.image} caption={r.name} />
                <h3>{r.name || r.title}</h3>
                <p>
                  {[r.role, r.org, r.issuer, r.issued, r.expiry && 'Expires ' + r.expiry]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {r.quote && <blockquote>{r.quote}</blockquote>}
                <p>{r.description}</p>
                {r.features && (
                  <ul>
                    {lines(r.features).map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                )}
                <p>{[r.price, r.duration, r.skills, r.credential].filter(Boolean).join(' · ')}</p>
                {r.url && <a href={r.url}>Verify ↗</a>}{' '}
                {r.file && <a href={media(site, r.file)}>View certificate ↗</a>}
                {project && <Link href={'/projects/' + project.slug}>{project.name} ↗</Link>}
                {id === 'services' && site.forms.length > 0 && (
                  <HireButton project className="pill secondary">
                    {r.cta || 'Enquire'}
                  </HireButton>
                )}
              </article>
            );
          })}
      </div>
    </section>
  );
}
