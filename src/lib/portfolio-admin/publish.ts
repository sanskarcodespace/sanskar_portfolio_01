import 'server-only';
import { z } from 'zod';
import type { JSONContent } from '@tiptap/core';
import { draft, InputError } from './mutate';
import { manuscript, measure, paragraphs, validUrl, type Draft } from '../journal/document';
import type { DB } from './server';
const uuid = z.uuid(),
  color = z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .optional();
const text = (n: number) =>
  z
    .string()
    .max(n)
    .refine((v) => !/[\u0000-\u0008]/.test(v));
const href = z.string().refine(validUrl);
const frame = z.enum(['photo', 'food', 'portion', 'saved', 'coach', 'journal', 'workflow', 'experiment']);
const original = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('image'), image: frame, caption: text(1600) }),
  z.object({
    kind: z.literal('compare'),
    frames: z.tuple([frame, frame]),
    labels: z.tuple([text(1000), text(1000)]),
  }),
  z.object({
    kind: z.literal('table'),
    columns: z.array(text(500)).max(20),
    rows: z.array(z.array(text(1000)).max(20)).max(150),
    caption: text(1000),
  }),
]);
const request = z.object({
  id: uuid.nullable(),
  expected: z.iso.datetime({ offset: true }).nullable(),
  intent: z.enum(['save', 'publish', 'schedule', 'unpublish', 'archive']),
  release_time: z.iso.datetime().nullable(),
  draft: draft.extend({
    author_name: text(80).refine((s) => !!s.trim()),
    tags: z.array(uuid).max(30),
    body: z.unknown(),
    prompts: z.array(text(500)).max(12),
    invitation: text(300),
    links: z.array(z.object({ label: text(200), href })).max(20),
    design: z.object({
      title: text(110).optional(),
      subtitle: text(200).optional(),
      background: color,
      accent: color,
      font: z.enum(['template', 'sans', 'serif']).optional(),
      align: z.enum(['left', 'center', 'right']).optional(),
      alt: text(240).optional(),
      focus: text(120).optional(),
      canonicalId: z.union([uuid,z.enum(['fit','flow','qubit'])]).optional(),
      ogTitle: text(180).optional(),
      ogDescription: text(350).optional(),
      socialAlt: text(240).optional(),
      generatedCard: z.boolean().optional(),
    }),
  }),
});
const blocks =
  'paragraph heading bulletList orderedList blockquote horizontalRule callout picture plate codeBlock table';
const children: Record<string, string> = {
  doc: blocks,
  paragraph: 'text hardBreak',
  heading: 'text hardBreak',
  bulletList: 'listItem',
  orderedList: 'listItem',
  listItem: blocks,
  blockquote: blocks,
  callout: blocks,
  codeBlock: 'text',
  table: 'tableRow',
  tableRow: 'tableHeader tableCell',
  tableHeader: blocks,
  tableCell: blocks,
};
function invalid(): never {
  throw new InputError('Unsupported content. Check links, formatting and images.');
}
function sanitise(raw: unknown, images: Set<string>) {
  let count = 0;
  function clean(value: unknown, allowed: string, depth: number): JSONContent {
    if (!value || typeof value !== 'object' || depth > 24 || ++count > 14000) invalid();
    const { type, attrs, content, text: words, marks } = value as JSONContent;
    if (!type || !allowed.split(' ').includes(type)) invalid();
    if (type === 'text') {
      if (
        !words ||
        typeof words !== 'string' ||
        words.includes('\0') ||
        (marks && (!Array.isArray(marks) || marks.length > 8))
      )
        invalid();
      return {
        type,
        text: words,
        marks: marks?.map((m) => {
          if (m.type === 'link' && validUrl(m.attrs?.href))
            return { type: 'link', attrs: { href: m.attrs!.href } };
          if (!['italic', 'bold', 'strike', 'underline', 'code'].includes(m.type)) invalid();
          return { type: m.type };
        }),
      };
    }
    const result: JSONContent = { type };
    if (type === 'picture') {
      const p = z.object({ id: uuid, alt: text(240), caption: text(600) }).parse(attrs);
      images.add(p.id);
      result.attrs = p;
    } else if (type === 'plate') result.attrs = { block: original.parse(attrs?.block) };
    else if (type === 'heading')
      result.attrs = {
        level: z.union([z.literal(2), z.literal(3), z.literal(4)]).parse(attrs?.level),
        anchor: z
          .string()
          .regex(/^[a-z][a-z0-9-]{0,80}$/)
          .nullish()
          .parse(attrs?.anchor),
      };
    else if (type === 'orderedList')
      result.attrs = {
        start: z
          .number()
          .int()
          .positive()
          .max(1000000)
          .parse(attrs?.start ?? 1),
      };
    else if (type === 'callout')
      result.attrs = { styleName: attrs?.styleName === 'takeaway' ? 'takeaway' : 'note' };
    else if (type === 'codeBlock')
      result.attrs = {
        language: z
          .string()
          .regex(/^[a-z0-9+#.-]{1,30}$/i)
          .nullish()
          .parse(attrs?.language),
      };
    else if (type === 'tableCell' || type === 'tableHeader') {
      const span = z.number().int().min(1).max(64);
      result.attrs = { colspan: span.parse(attrs?.colspan ?? 1), rowspan: span.parse(attrs?.rowspan ?? 1) };
    }
    if (children[type]) {
      if (content !== undefined && !Array.isArray(content)) invalid();
      result.content = (content || []).map((n) => clean(n, children[type], depth + 1));
      if (!['paragraph', 'heading', 'codeBlock'].includes(type) && !result.content.length) invalid();
    } else if (content?.length) invalid();
    return result;
  }
  return clean(raw, 'doc', 0);
}
export class Stale extends Error {}
export function prepareIssue(body: unknown) {
  const v = request.parse(body);
  if (!!v.id !== !!v.expected) invalid();
  const images = new Set<string>();
  const d: Draft = { ...v.draft, body: sanitise(v.draft.body, images) };
  const { body: rich, tags, prompts, invitation, ...fields } = d;
  const words = paragraphs(rich).filter(Boolean);
  if (['publish', 'schedule'].includes(v.intent) && !words.join('').trim() && !images.size)
    throw new InputError('Add an article body before publishing.');
  const doc = {
    ...fields,
    inline_ids: [...images],
    emphasis: d.title.split(/\s+/).at(-1),
    content: manuscript(d),
    reading_minutes: measure(rich, d.description).minutes,
    excerpt: words.slice(0, 2).map((s) => s.slice(0, 440)),
  };
  return { v, doc, tags: [...new Set(tags)] };
}
export async function writeIssue(db: DB, body: unknown) {
  const { v, doc, tags } = prepareIssue(body);
  const { data, error } = await db.rpc('write_issue', {
    issue: v.id,
    expected: v.expected,
    intent: v.intent,
    release_time: v.release_time,
    doc,
    tag_ids: tags,
  });
  if (error?.code === 'P1090')
    throw new InputError('Save your changes and approve this exact revision in Automation before publishing.');
  if (error?.code === '40001') throw new Stale();
  if (error?.code === '23505')
    throw new InputError('That URL is taken by another article or edition. Choose a different slug.');
  if (error?.code === '23503')
    throw new InputError('Check that your category, images and tags are still available.');
  if (error?.code === '22023')
    throw new InputError('Check the document size and choose a future date and time in IST.');
  if (error) throw Error('Could not write issue');
  return data;
}
