import 'server-only';
import { headers } from 'next/headers';
import { cache } from 'react';
import { owner, database, configured, localHost } from '@/lib/portfolio-admin/server';
import { allRows, journalIdentity } from '@/lib/portfolio-admin/data';
import { searchCopy, canonicalPath } from './seo';
import type { Article } from './articles';
import type { Manuscript } from './copy';

export const localJournal = cache(async () => (await listArticles()).length > 0);
export const publicAccess = cache(async () => {
  if (
    (localHost((await headers()).get('host')) && configured()) ||
    (process.env.PORTFOLIO_JOURNAL_PUBLIC_READ === 'true' &&
      process.env.PORTFOLIO_SUPABASE_URL?.startsWith('https://') &&
      process.env.PORTFOLIO_SUPABASE_PUBLISHABLE_KEY)
  )
    return { db: database(), privatePreview: false, editions: true };
  return null;
});
export const journalAccess = cache(async () => {
  const user = await owner();
  return user ? { db: user.db, privatePreview: true } : publicAccess();
});
const safeLink = (href: string) => typeof href === 'string' && /^(?:https:\/\/|\/(?![\/\\]))/i.test(href);
const defaults = {
  forest: '/studies/journal-small.webp',
  clay: '/journal/workflow.svg',
  ink: '/journal/quantum.svg',
};
// Anonymous lists, canonical targets and redirects share a single editions read per request.
const records = async (publicOnly = false) => readRecords(publicOnly || !(await owner()));
const readRecords = cache(async (publicOnly: boolean) => {
  try {
    const access = publicOnly ? await publicAccess() : await journalAccess();
    if (!access) return [];
    const settings = access.privatePreview ? await journalIdentity() : null;
    const fields =
      'id,design,edition_saved_at,scheduled_at,origin_key,slug,title,volume,description,subtitle,author_name,theme,emphasis,cover_id,social_id,excerpt,featured,reading_minutes,links,status,published_at,updated_at,seo_title,seo_description,categories(name),article_tags(position,tags(name))';
    const editions = 'editions' in access;
    const rows: Record<string, unknown>[] = editions
      ? (
          await allRows<{ id: string; header: Record<string, unknown> }>((i, j) =>
            access.db
              .from('journal_editions')
              .select('id,header')
              .order('available_at', { ascending: false })
              .order('id')
              .range(i, j),
          )
        ).map((e) => ({ ...e.header, edition: e.id, status: 'published' }))
      : await allRows<Record<string, unknown>>((i, j) =>
          access.db
            .from('articles')
            .select(fields)
            .in('status', access.privatePreview ? ['draft', 'published', 'scheduled'] : ['published'])
            .order('volume')
            .range(i, j),
        );
    const media = access.privatePreview
      ? await allRows<{ id: string; public_path: string | null; alt: string }>((i, j) =>
          access.db
            .from('media_assets')
            .select('id,public_path,alt')
            .is('archived_at', null)
            .order('id')
            .range(i, j),
        )
      : [];
    return rows.map((r) => {
      const a = r as unknown as import('@/lib/portfolio-admin/types').Issue & {
        media?: Record<string, { url: string; alt: string }>;
        category?: string;
        tags?: string[];
        links: Article['links'];
        excerpt: string[];
        categories: { name: string };
        emphasis: string;
        published_at: string | null;
      };
      const tags = r.article_tags as { position: number; tags: { name: string } }[];
      const key = a.origin_key || a.id;
      const cover = media.find((m) => m.id === a.cover_id);
      const fallback = defaults[a.theme];
      const published =
        (a.status === 'published' ||
          (a.status === 'scheduled' && !!a.scheduled_at && Date.parse(a.scheduled_at) <= Date.now())) &&
        (!access.privatePreview || !a.edition_saved_at || a.edition_saved_at === a.updated_at);
      const image =
        (a.cover_id && a.media?.[a.cover_id]?.url) ||
        cover?.public_path ||
        (access.privatePreview && a.cover_id ? '/api/admin/media/' + a.cover_id : fallback);
      const social = a.social_id && (a.media?.[a.social_id] || media.find((m) => m.id === a.social_id));
      const { title, description, ogTitle, ogDescription } = searchCopy(a, a.excerpt || []);
      const socialImage =
        (a.social_id && a.media?.[a.social_id]?.url) ||
        (access.privatePreview && a.social_id
          ? '/api/admin/media/' + a.social_id
          : '/articles/' + a.slug + '/social');
      const article: Article = {
        id: key,
        slug: a.slug,
        title: a.title,
        subtitle: a.subtitle,
        description: a.description,
        author: a.author_name || settings?.author_name,
        volume: String(a.volume).padStart(2, '0'),
        category: a.category || a.categories.name,
        tags: a.tags || tags.sort((a, b) => a.position - b.position).map((t) => t.tags.name),
        cover: {
          theme: a.theme,
          design: a.design,
          emphasis: a.emphasis && a.title.endsWith(a.emphasis) ? a.emphasis : a.title.split(' ').at(-1)!,
          image,
          alt: a.design?.alt || cover?.alt || (a.cover_id && a.media?.[a.cover_id]?.alt) || a.title,
          custom: image !== fallback,
        },
        content: a.excerpt,
        featured: a.featured,
        readingMinutes: a.reading_minutes,
        links: a.links.filter((l) => safeLink(l.href)),
        status: published ? 'published' : 'draft',
        publishedAt: published ? a.published_at : null,
        updatedAt: published ? a.updated_at : null,
        seo: {
          title,
          description,
          ogTitle,
          ogDescription,
          socialImage,
          socialAlt: a.design?.socialAlt?.trim() || (social && social.alt) || ogTitle,
        },
      };
      return {
        article,
        aliases: (r.aliases as string[] | undefined) || [],
        id: a.id,
        edition: r.edition as string | undefined,
        media: a.media,
      };
    });
  } catch {
    return [];
  }
});
export const listArticles = cache(async () => (await records()).map((row) => row.article));
export const releases = cache(async () => (await records(true)).map((row) => row.article));
export const canonicalTargets = cache(async () =>
  (await releases())
    .filter((a) => !a.cover.design?.canonicalId)
    .map(({ id, title, slug }) => ({ id, title, slug })),
);
export async function canonicalFor(a: Article) {
  const target = a.cover.design?.canonicalId;
  return canonicalPath(a.slug, target, target ? await canonicalTargets() : []);
}
export async function redirectFor(slug: string) {
  return (await records(true)).find((row) => row.aliases.includes(slug))?.article.slug;
}
export async function getCopy(slug: string): Promise<Manuscript | null> {
  try {
    const access = await journalAccess();
    const record = (await records()).find((r) => r.article.slug === slug);
    if (!access || !record) return null;
    if (record.edition) {
      const { data } = await access.db
        .from('journal_editions')
        .select('body')
        .eq('id', record.edition)
        .maybeSingle();
      if (!data) return null;
      return { ...data.body, media: record.media };
    }
    const { data } = await access.db
      .from('articles')
      .select('content')
      .eq('id', record.id)
      .in('status', access.privatePreview ? ['draft', 'published', 'scheduled'] : ['published'])
      .maybeSingle();
    return data?.content ?? null;
  } catch {
    return null;
  }
}

export const journalCategories = cache(async () => {
  const access = await journalAccess();
  if (!access) return [];
  if ('editions' in access) return [...new Set((await listArticles()).map((a) => a.category))];
  try {
    const rows = await allRows<{ name: string }>((i, j) =>
      access.db
        .from('categories')
        .select('name')
        .is('archived_at', null)
        .order('created_at')
        .order('id')
        .range(i, j),
    );
    return rows.map((r) => r.name);
  } catch {
    return [];
  }
});
