import { Suspense } from 'react';
import { readFeed } from '@/lib/github/feed';
import { summary } from '@/lib/github/types';
import { Ledger } from '@/components/github/Ledger';
import { headers } from 'next/headers';
import { website } from '@/lib/cms/server';
import { identity, media, profileLinks, timeline } from '@/lib/cms/model';
import { pageMetadata, person } from '@/lib/metadata';
import { siteFor } from '@/lib/site';
import { portrait } from '@/components/ability/portrait';
import { Folio, Unavailable } from '@/components/profile/Folio';
import { Ask } from '@/components/profile/Motion';
import { Picture } from '@/components/SiteContent';
import { Skills } from '@/components/profile/Skills';
import { Honours } from '@/components/profile/Honours';
import { ArrowUpRight, Download, MapPin } from 'lucide-react';

async function CompactActivity() {
  const feed = await readFeed(await website());
  return feed ? (
    <Ledger compact data={summary(feed)} />
  ) : (
    <a className="folio-link" href="/github">
      GitHub activity ↗
    </a>
  );
}
export const generateMetadata = () => pageMetadata(undefined, 'about');
export default async function About() {
  const site = await website(),
    copy = site.bioPage[0];
  if (!copy) return <Unavailable title="About Me" />;
  const h = identity(site),
    links = profileLinks(site),
    jobs = timeline(site);
  const picture = media(site, copy.photo || h.photo),
    focus = copy.photo ? copy : h,
    project = site.projects.find((p) => p.id === copy.project);
  const profile = await headers(),
    { origin } = siteFor(profile.get('host'));
  const graph = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: origin + (copy.canonical || '/about'),
    mainEntity: person(site, origin),
  };
  return (
    <Folio section="about">
      <script
        type="application/ld+json"
        nonce={profile.get('x-nonce') ?? undefined}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, '\\u003c') }}
      />
      <section className="folio-lead">
        <div className="folio-intro">
          <p className="folio-kicker">
            <span className="folio-dot" />
            {h.role}
          </p>
          <h1>
            {copy.title === 'Hi, I’m Sanskar.' ? (
              <>
                <span>Hi, I’m</span> Sanskar.
              </>
            ) : (
              copy.title
            )}
          </h1>
          <p className="folio-deck">{copy.opening}</p>
          <div className="folio-actions">
            {site.contact[0].email && (
              <a className="pill primary" href="/#contact">
                Get in touch{' '}
                <span className="disc">
                  <ArrowUpRight size={19} />
                </span>
              </a>
            )}
            <a className="folio-link" href={h.resume} download={h.filename}>
              <Download size={16} />
              {h.download}
            </a>
          </div>
        </div>
        <div className="portrait-desk">
          <figure className="print-main">
            <div>
              <img
                className={picture ? undefined : 'original-shot'}
                {...portrait}
                {...(picture
                  ? {
                      src: picture,
                      srcSet: [400, 704, 1000, 1600]
                        .map((w) => picture + '?w=' + w + ' ' + w + 'w')
                        .join(','),
                    }
                  : {})}
                style={{
                  objectPosition: focus.x + '% ' + focus.y + '%',
                  scale: String(+focus.zoom / 100),
                  transformOrigin: focus.x + '% ' + focus.y + '%',
                }}
                alt={copy.alt || h.alt}
                fetchPriority="high"
              />
            </div>
            <figcaption>{copy.annotation}</figcaption>
          </figure>
          {copy.inset ? (
            <figure className="print-small">
              <Picture site={site} id={copy.inset} caption={copy.insetAlt} />
              <figcaption>{copy.insetAlt}</figcaption>
            </figure>
          ) : (
            project && (
              <a className="print-small" href={'/projects/' + project.slug}>
                {project.thumbnail ? (
                  <Picture site={site} id={project.thumbnail} caption={project.name} />
                ) : project.id === 'fitsnap' ? (
                  <img
                    src="/studies/journal-small.webp"
                    alt="FitSnap food journal"
                    width="800"
                    height="500"
                  />
                ) : null}
                <span>{project.name} ↗</span>
              </a>
            )
          )}
          <svg className="folio-arrow" viewBox="0 0 116 82" fill="none" aria-hidden="true">
            <path
              d="M3 23C11 7 50 2 47 22 43 46 10 51 25 28 49 0 93 30 104 71M86 61l19 15 8-23"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.4"
            />
          </svg>
        </div>
      </section>
      <div className="folio-index">
        {h.city && (
          <p>
            <MapPin size={16} />
            Based in {h.city}
            {h.hometown && <span>From {h.hometown}</span>}
          </p>
        )}
        <nav aria-label="In this profile">
          {links.slice(1).map((l) => (
            <a key={l.href} href={l.href.replace('/about', '')}>
              {l.label} {l.href.includes('#') ? '↓' : '↗'}
            </a>
          ))}
        </nav>
      </div>
      {site.notes.length > 0 && (
        <section className="folio-story" aria-label="My journey">
          <div>
            <div className="folio-aside">
              <p className="folio-kicker">Personal notes</p>
              <h2>
                Behind <br />
                the work.
              </h2>
              {copy.philosophy && <blockquote>{copy.philosophy}</blockquote>}
              {site.story.length > 0 && (
                <a className="folio-link" href="/#story">
                  View my timeline ↗
                </a>
              )}
            </div>
          </div>
          <div className="folio-chapters">
            {site.notes.map((n) => {
              const entry = jobs.find((j) => j.id === n.entry),
                related = site.projects.find((p) => p.id === n.project);
              return (
                <article key={n.id} data-appear>
                  <header>
                    <span>{n.label}</span>
                    <small>{entry?.date}</small>
                  </header>
                  <h3>{n.title}</h3>
                  {entry && (
                    <p className="folio-role">
                      {entry.title} · {entry.organisation}
                    </p>
                  )}
                  <p>{n.body}</p>
                  {n.image && <Picture site={site} id={n.image} caption={n.title} />}
                  {related && (
                    <a className="folio-link" href={'/projects/' + related.slug}>
                      Explore {related.name} ↗
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
      {links.some((l) => l.href === '/about#skills') && <Skills />}
      {site.gitPage[0]?.about === '1' && (
        <Suspense
          fallback={
            <a href="/github" className="folio-link">
              GitHub activity ↗
            </a>
          }
        >
          <CompactActivity />
        </Suspense>
      )}
      {links.some((l) => l.href === '/about#achievements') && <Honours />}
      {(copy.goals || site.ai[0].enabled === '1') && (
        <section className="folio-next" data-appear>
          {copy.goals && (
            <>
              <p className="folio-kicker">What’s next</p>
              <h2>{copy.goals}</h2>
            </>
          )}
          {site.ai[0].enabled === '1' && <Ask />}
        </section>
      )}
    </Folio>
  );
}
