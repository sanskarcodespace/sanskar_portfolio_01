import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { siteFor } from './site';
import { profile } from './profile';
import { projects, type Project } from './projects';
import { studies } from './studies';

const pathFor = (project?: Project) => (project ? '/projects/' + project.slug : '/');
const cover = (project: Project) => '/studies/' + studies[project.slug].cover.file + '.webp';

export async function pageMetadata(project?: Project): Promise<Metadata> {
  const { origin, indexable } = siteFor((await headers()).get('host'));
  const title = project ? project.name + ' · ' + profile.name : profile.name + ' | ' + profile.role;
  const description = project
    ? project.intro
    : 'Sanskar Sharma is a full-stack developer in Faridabad, India. Explore his work at PixiePlot, freelance websites, AI workflows and automation projects.';
  const url = origin + pathFor(project);
  const image = project
    ? { url: origin + cover(project), alt: studies[project.slug].cover.alt }
    : { url: origin + '/sanskar-social.jpg', width: 1200, height: 630, alt: title };
  return {
    title,
    description,
    verification:
      !project && /^[A-Za-z0-9_-]+$/.test(process.env.GOOGLE_SITE_VERIFICATION || '')
        ? { google: process.env.GOOGLE_SITE_VERIFICATION }
        : undefined,
    alternates: {
      canonical: url,
      ...(!project && { types: { 'application/rss+xml': origin + '/rss.xml' } }),
    },
    robots: { index: indexable, follow: indexable },
    openGraph: {
      title,
      description,
      type: 'website',
      url,
      siteName: profile.name,
      images: [image],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export function personFor(origin: string) {
  return {
    '@type': 'Person',
    '@id': origin + '/#sanskar',
    name: profile.name,
    jobTitle: profile.role,
    url: origin + '/',
    image: origin + '/hero-suit.webp',
    sameAs: [profile.github, profile.linkedin],
  };
}

export async function PortfolioData({ project }: { project?: Project }) {
  const request = await headers();
  const { origin } = siteFor(request.get('host'));
  const creator = origin + '/#sanskar';
  const person = personFor(origin);
  const works = (project ? [project] : projects).map((work) => ({
    '@type': 'CreativeWork',
    '@id': origin + pathFor(work) + '#work',
    name: work.name,
    description: work.intro,
    creator: { '@id': creator },
    url: origin + pathFor(work),
    image: origin + cover(work),
    keywords: work.stack,
    sameAs: [work.github, ...('live' in work ? [work.live] : [])],
  }));
  const data = { '@context': 'https://schema.org', '@graph': [person, ...works] };
  return (
    <script
      type="application/ld+json"
      nonce={request.get('x-nonce') ?? undefined}
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
