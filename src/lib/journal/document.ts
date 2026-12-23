import type { JSONContent } from '@tiptap/core';
import type { Block, Manuscript } from './copy';
import type { Issue, AdminData, Theme, Media } from '../portfolio-admin/types';
import { imagePath } from '../portfolio-admin/types';
import type { Article } from './articles';
export type Design = {
  title?: string;
  subtitle?: string;
  accent?: string;
  background?: string;
  font?: 'template' | 'sans' | 'serif';
  align?: 'left' | 'center' | 'right';
  alt?: string;
  focus?: string;
  canonicalId?: string;
  ogTitle?: string;
  ogDescription?: string;
  socialAlt?: string;
  generatedCard?: boolean;
};
export type Draft = Pick<
  Issue,
  | 'title'
  | 'subtitle'
  | 'description'
  | 'slug'
  | 'category_id'
  | 'author_name'
  | 'theme'
  | 'cover_id'
  | 'social_id'
  | 'featured'
  | 'seo_title'
  | 'seo_description'
> & {
  design: Design;
  tags: string[];
  body: JSONContent;
  links: Article['links'];
  prompts: string[];
  invitation: string;
};
export type Saved = Pick<
  Issue,
  'id' | 'volume' | 'updated_at' | 'status' | 'scheduled_at' | 'edition_saved_at' | 'published_at'
>;
export type Snapshot = Issue & {
  content: Manuscript;
  links: Article['links'];
  tag_ids?: string[];
  tags?: string[];
};
export const art: Record<Theme, string> = {
  forest: '/studies/journal-small.webp',
  clay: '/journal/workflow.svg',
  ink: '/journal/quantum.svg',
};
export function validUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048 || /[\s<>\\\x00-\x1f]/.test(value)) return false;
  if (/^\/(?!\/)/.test(value)) return true;
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const u = new URL(value);
    return !u.username && !u.password && !!u.hostname;
  } catch {
    return false;
  }
}
const inline = (s: string) => (s ? [{ type: 'text', text: s }] : []);
const para = (s: string) => ({ type: 'paragraph', content: inline(s) });
function original(b: Block): JSONContent {
  if (typeof b === 'string') return para(b);
  switch (b.kind) {
    case 'subhead':
      return { type: 'heading', attrs: { level: 3 }, content: inline(b.text) };
    case 'note':
    case 'takeaway':
      return { type: 'callout', attrs: { styleName: b.kind }, content: [para(b.text)] };
    case 'code':
      return { type: 'codeBlock', attrs: { language: 'typescript' }, content: inline(b.text) };
    case 'quote':
      return { type: 'blockquote', content: [para(b.text)] };
    case 'link':
      return {
        type: 'paragraph',
        content: [
          { type: 'text', text: b.label + ' ↗', marks: [{ type: 'link', attrs: { href: b.href } }] },
        ],
      };
    case 'steps':
    case 'list':
      return {
        type: b.kind === 'steps' ? 'orderedList' : 'bulletList',
        content: b.items.map((item) => ({ type: 'listItem', content: [para(item)] })),
      };
    case 'image':
    case 'compare':
    case 'table':
      return { type: 'plate', attrs: { block: b } };
  }
}
export function openDraft(data: AdminData, a?: Snapshot, duplicate = false): Draft {
  const copy = a?.content;
  return {
    title: duplicate && a ? a.title.slice(0, 103) + ' (copy)' : a?.title || '',
    slug: duplicate && a ? a.slug.slice(0, 93).replace(/-$/, '') + '-copy' : a?.slug || '',
    subtitle: a?.subtitle || '',
    description: a?.description || '',
    author_name: a?.author_name || data.settings.author_name,
    theme: a?.theme || 'forest',
    design: duplicate ? { ...a?.design, canonicalId: undefined } : a?.design || {},
    featured: !duplicate && !!a?.featured,
    cover_id: a?.cover_id || null,
    social_id: a
      ? a.social_id
      : data.media.find((m) => m.id === data.settings.social_id && m.public_path !== '/sanskar-social.jpg')
          ?.id || null,
    seo_title: a?.seo_title || '',
    seo_description: a?.seo_description || '',
    category_id:
      a?.category_id ||
      data.settings.default_category ||
      data.categories.find((c) => !c.archived_at)?.id ||
      '',
    tags:
      a?.tag_ids ||
      a?.article_tags
        ?.slice()
        .sort((x, y) => x.position - y.position)
        .map((t) => t.tag_id) ||
      data.tags.filter((t) => a?.tags?.includes(t.name)).map((t) => t.id),
    links: a?.links || [],
    prompts: copy?.prompts || ['How can I discuss a project with Sanskar?'],
    invitation: copy?.invitation || 'Have a project in mind?',
    body: copy?.rich || {
      type: 'doc',
      content: [
        para(copy?.opening || ''),
        ...(copy?.chapters || []).flatMap((c) => [
          { type: 'heading', attrs: { level: 2, anchor: c.id }, content: inline(c.heading) },
          ...c.blocks.map(original),
        ]),
      ],
    },
  };
}
export function plain(n: JSONContent): string {
  if (n.type === 'plate') {
    const b = n.attrs!.block;
    return b.kind !== 'compare'
      ? b.caption + ' ' + [...(b.columns || []), ...(b.rows || []).flat()].join(' ')
      : b.labels.join(' ');
  }
  if (n.type === 'picture') return n.attrs?.caption || '';
  if (n.type === 'hardBreak') return ' ';
  return (
    n.text ??
    (n.content || []).map(plain).join(['paragraph', 'heading', 'codeBlock'].includes(n.type!) ? '' : ' ')
  );
}
export function paragraphs(doc: JSONContent): string[] {
  if (
    doc.type === 'text' ||
    !doc.content?.length ||
    ['paragraph', 'heading', 'codeBlock'].includes(doc.type!)
  )
    return [plain(doc)];
  return doc.content.flatMap(paragraphs);
}
export function measure(body: JSONContent, description: string) {
  const words = (
    [description, ...paragraphs(body)].join(' ').match(/[\p{L}\p{N}]+(?:[’.'–-][\p{L}\p{N}]+)*/gu) || []
  ).length;
  return { words, minutes: Math.max(1, Math.ceil(words / 200)) };
}
export function manuscript(d: Draft): Manuscript {
  const used = new Set(['introduction']);
  const chapters = (d.body.content || [])
    .filter((n) => n.type === 'heading' && n.attrs?.level === 2)
    .map((n, i) => {
      let id = n.attrs?.anchor || 'chapter-' + (i + 1);
      while (used.has(id)) id += '-2';
      used.add(id);
      return { id, heading: plain(n), blocks: [] };
    });
  return { opening: '', chapters, invitation: d.invitation, prompts: d.prompts, rich: d.body };
}
export function proofArticle(d: Draft, data: AdminData, media: Media[], volume: number | string): Article {
  const title = d.title || 'Untitled article',
    fallback = art[d.theme],
    asset = media.find((m) => m.id === d.cover_id),
    image = imagePath(asset) || fallback;
  return {
    title,
    id: 'preview',
    volume: String(volume).padStart(2, '0'),
    author: d.author_name,
    slug: d.slug,
    description: d.description,
    subtitle: d.subtitle,
    category: data.categories.find((c) => c.id === d.category_id)?.name || 'Journal',
    tags: [],
    featured: d.featured,
    content: [],
    links: d.links,
    status: 'draft',
    publishedAt: null,
    updatedAt: null,
    readingMinutes: measure(d.body, d.description).minutes,
    cover: {
      image,
      theme: d.theme,
      alt: d.design.alt || asset?.alt || title,
      emphasis: title.trim().split(/\s+/).at(-1)!,
      custom: image !== fallback,
      design: d.design,
    },
    seo: {
      title: d.seo_title,
      description: d.seo_description,
      socialImage: imagePath(media.find((m) => m.id === d.social_id)),
    },
  };
}
