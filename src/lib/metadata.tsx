import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { siteFor } from './site';
import { website } from './cms/server';
import { media, identity, type Site, type Row } from './cms/model';
import { studies } from './studies';

const pathFor = (project?: Row) => project?.canonical || (project ? '/projects/' + project.slug : '/');
function cover(s: Site, p?: Row) {
  const custom = media(
    s,
    p
      ? p.social || p.thumbnail || s.slides.find((r) => r.id === p.id + '--cover')?.image || ''
      : s.seo[0].social,
  );
  const source = p && Object.hasOwn(studies, p.id) ? studies[p.id as keyof typeof studies] : null;
  return (
    custom ||
    (source
      ? '/studies/' + source.cover.file + '.webp'
      : media(s, s.theme[0].art) || '/sanskar-social.jpg')
  );
}
export async function pageMetadata(
  project?: Row,
  section?: 'about' | 'certificates' | 'github',
): Promise<Metadata> {
  const site = await website(),
    profile = identity(site),
    seo = site.seo[0],
    host = siteFor((await headers()).get('host'));
  const origin = host.origin,
    indexable = host.indexable && seo.index === '1';
  const page =
    section === 'github'
      ? site.gitPage[0]
      : section === 'about'
        ? site.bioPage[0]
        : section === 'certificates'
          ? site.shelf[0]
          : undefined;
  const title =
    page?.seoTitle ||
    (page && (section === 'about' ? 'About' : page.title) + ' · ' + profile.name) ||
    project?.seoTitle ||
    (project ? project.name + ' · ' + profile.name : seo.seoTitle || profile.name + ' | ' + profile.role);
  const description = project
    ? project.description || project.summary
    : page?.description || seo.description;
  const url =
    origin +
    (section ? page?.canonical || '/' + section : project ? pathFor(project) : seo.canonical || '/');
  const image = {
    url: origin + (media(site, page?.social || page?.photo || '') || cover(site, project)),
    alt: title,
  };
  const icon = media(site, site.theme[0].favicon);
  return {
    title,
    description,
    authors: [{ name: seo.author || profile.name }],
    icons: icon ? { icon, apple: icon } : undefined,
    verification:
      !project && /^[A-Za-z0-9_-]+$/.test(process.env.GOOGLE_SITE_VERIFICATION || '')
        ? { google: process.env.GOOGLE_SITE_VERIFICATION }
        : undefined,
    alternates: {
      canonical: url,
      ...(!project && { types: { 'application/rss+xml': origin + '/rss.xml' } }),
    },
    robots: { index: indexable, follow: indexable },
    openGraph: { title, description, type: 'website', url, siteName: profile.name, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}
export function person(site: Site, origin: string) {
  const p = identity(site);
  return {
    '@type': 'Person',
    '@id': origin + '/#sanskar',
    name: p.name,
    jobTitle: site.seo[0].jobTitle || p.role,
    url: origin + '/',
    image: origin + (media(site, p.photo) || '/hero-suit.webp'),
    sameAs: [p.github, p.linkedin, site.contact[0].instagram, ...site.socials.map((x) => x.url)].filter(
      (url) => url?.startsWith('https://'),
    ),
  };
}
export async function PortfolioData({ project }: { project?: Row }) {
  const site = await website(),
    request = await headers(),
    { origin } = siteFor(request.get('host'));
  const works = (project ? [project] : site.projects).map((p) => ({
    '@type': 'CreativeWork',
    '@id': origin + pathFor(p) + '#work',
    name: p.name,
    description: p.description || p.summary,
    creator: { '@id': origin + '/#sanskar' },
    url: origin + pathFor(p),
    image: origin + cover(site, p),
    keywords: p.stack.split('\n'),
    sameAs: [p.github, p.live].filter(Boolean),
  }));
  const data = { '@context': 'https://schema.org', '@graph': [person(site, origin), ...works] };
  return (
    <script
      type="application/ld+json"
      nonce={request.get('x-nonce') ?? undefined}
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
