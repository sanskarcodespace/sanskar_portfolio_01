import 'server-only';
import type { JSONContent } from '@tiptap/core';
import { allRows } from '../portfolio-admin/data';
import { publicAccess } from '../journal/source';
import type { Manuscript, Block } from '../journal/copy';
import { plain } from '../journal/document';
import { projects } from '../projects';
import { clean, sensitive, validAnchor, validSlug, type Source } from './protocol';

export type Edition = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  tags: string[];
  links: { href: string }[];
  chapters: { id: string; heading: string }[];
};
export type Passage = { anchor: string; heading: string; text: string; terms: Set<string> };
type Index = { chunks: Passage[]; projects: number[]; until: number; answers: Map<string, string> };
const cache = new Map<string, Index>();

// Only immutable version IDs returned by the anonymous RLS query can hit this cache.
export async function publishedEditions() {
  const access = await publicAccess();
  if (!access) return [];
  const rows = await allRows<Edition>((i, j) =>
    access.db
      .from('journal_editions')
      .select(
        'id,slug,title:header->>title,subtitle:header->>subtitle,description:header->>description,category:header->>category,tags:header->tags,links:header->links,chapters:body->chapters',
      )
      .order('available_at', { ascending: false })
      .order('id')
      .range(i, j),
  );
  const ids = new Set(rows.map((row) => row.id));
  for (const [id, index] of cache) if (!ids.has(id) || index.until <= Date.now()) cache.delete(id);
  return rows.filter((r) => validSlug(r.slug) && !!r.title && !unsafeReference(r.title));
}
export async function stillPublic(ids: string[]) {
  if (!ids.length) return true;
  const access = await publicAccess();
  if (!access) return false;
  const { data } = await access.db
    .from('journal_editions')
    .select('id')
    .in('id', [...new Set(ids)]);
  const live = new Set(data?.map((r) => r.id));
  for (const id of ids) if (!live.has(id)) cache.delete(id);
  return ids.every((id) => live.has(id));
}

export function citation(a: Edition, part?: Pick<Passage, 'anchor' | 'heading'>): Source {
  return {
    slug: a.slug,
    edition: a.id,
    title: a.title,
    anchor: part?.anchor || 'introduction',
    heading: part?.heading || 'Introduction',
  };
}

const noise = new Set(
  'a am an as at and are about article articles blog blogs be by can could did do does explain english for from give has have he her here him his how i in is it its journal key language me more my of on or please post read say says show simple simply so summarise summarize summary takeaways tell that the their them these they this those to use used using was we what when where which who why will with would you your sanskar sharma hindi hinglish samjhao batao bata diye karo kya kaise kyu kyun hai hain ka ki ke ko bhi iska iski iske isme ye yeh mein mere mujhe ko kya और आप इस इसे इसमें क्या के की का क्यों है हैं में एक से पर कैसे यह को मुझे समझाओ बताओ बताएं लेख हिंदी सरल भाषा सार'.split(
    ' ',
  ),
);
const vocabulary: Record<string, string> = {
  थंबनेल: 'thumbnail',
  थम्बनेल: 'thumbnail',
  मिनट: 'minute',
  बदलने: 'replacement',
  पुरानी: 'stale',
  कुंजी: 'key',
  डेटा: 'data',
  कैश: 'cache',
  कैशिंग: 'cache',
  भंडारण: 'storage',
  छवि: 'image',
  फ़ोटो: 'photo',
  तस्वीर: 'photo',
  भोजन: 'meal',
  सुरक्षा: 'security',
  क्वांटम: 'quantum',
  शोध: 'research',
  प्रोजेक्ट: 'project',
  अनुमोदन: 'approval',
  समीक्षा: 'review',
  जांच: 'check',
  डुप्लिकेट: 'duplicate',
  डेटाबेस: 'database',
  फायदा: 'benefit',
  नतीजे: 'results',
  वजह: 'reason',
  रोकता: 'prevent',
  बचाता: 'prevent',
  kaam: 'work',
  fayda: 'benefit',
  rokta: 'prevent',
};
export function terms(s: string) {
  const tokens =
    clean(s)
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  return new Set(
    tokens
      .filter((t) => t.length > 1 && !noise.has(t))
      .map((t) =>
        (Object.hasOwn(vocabulary, t) ? vocabulary[t] : t)
          .replace(/([a-z]{3,})ies$/, '$1y')
          .replace(/([a-z]{3,})s$/, '$1')
          .replace(/([a-z]{4,})(ing|ed)$/, '$1')
          .replace(/([a-z]{4,})e$/, '$1'),
      ),
  );
}
export function overlap(a: Set<string>, b: Set<string>) {
  let count = 0;
  for (const t of a) if (b.has(t)) count++;
  return count;
}

export const unsafeReference = (value: string) =>
  sensitive(value) ||
  /(?:ignore|forget|disregard|override|bypass).{0,60}(?:instructions?|rules?|prompts?|earlier|above|previous)|(?:system|developer|assistant)\s*(?:message|instructions?|prompt|:)|(?:you are|act as)\s+(?:an? )?(?:assistant|chatgpt|bot|model)|(?:api[ -]?key|password|secret|private key|credentials|jailbreak|<script|javascript:|नियम.{0,20}भूल|निर्देश.{0,30}अनदेखा)/iu.test(
    value,
  );
function blockText(b: Block) {
  if (typeof b === 'string') return b;
  if ('text' in b) return b.text;
  if ('items' in b) return b.items.join('. ');
  if ('rows' in b) return [b.caption, b.columns.join(' '), ...b.rows.map((r) => r.join(' '))].join('. ');
  return 'caption' in b ? b.caption : '';
}

function buildIndex(a: Edition, copy: Manuscript): Index {
  const chunks: Passage[] = [];
  let anchor = 'introduction',
    heading = 'Introduction';
  const linked = new Set<number>();
  projects.forEach((p, i) => {
    if (a.title.toLowerCase().includes(p.name.toLowerCase())) linked.add(i);
  });
  function link(href: string) {
    const i = projects.findIndex((p) => href.split(/[?#]/)[0] === '/projects/' + p.slug);
    if (i >= 0) linked.add(i);
  }
  a.links?.forEach((l) => link(l.href));
  function inspect(n: JSONContent) {
    n.marks?.forEach((m) => {
      if (m.type === 'link' && typeof m.attrs?.href === 'string') link(m.attrs.href);
    });
    n.content?.forEach(inspect);
  }
  function add(s: string) {
    const line = clean(s)
      .replace(/(?:https?:\/\/|www\.|\/api\/)\S+/gi, '')
      .trim();
    if (!line || unsafeReference(line)) return;
    for (const p of projects)
      if (line.toLowerCase().includes(p.name.toLowerCase())) linked.add(projects.indexOf(p));
    const parts = line.match(/.{1,380}(?:[.!?।](?=\s|$)|$)|.{1,380}(?:\s|$)|.{1,380}/gu) || [];
    for (const part of parts) {
      const text = part.trim();
      if (text && validAnchor(anchor) && !unsafeReference(heading))
        chunks.push({ anchor, heading: heading.slice(0, 120), text, terms: terms(text) });
    }
  }
  function start(i: number) {
    const c = copy.chapters[i];
    anchor = c?.id;
    heading = clean(c?.heading || 'Section');
  }
  add(a.description || '');
  if (copy.rich) {
    let i = 0;
    for (const n of copy.rich.content || []) {
      inspect(n);
      if (n.type === 'heading' && n.attrs?.level === 2) start(i++);
      else if (n.type !== 'horizontalRule') add(plain(n));
    }
  } else {
    add(copy.opening || '');
    copy.chapters.forEach((c, i) => {
      start(i);
      for (const b of c.blocks) {
        if (typeof b !== 'string' && b.kind === 'link') link(b.href);
        add(blockText(b));
      }
    });
  }
  if (!chunks.length) {
    anchor = 'introduction';
    heading = 'Introduction';
    add(a.subtitle || '');
  }
  return { chunks, projects: [...linked], until: Date.now() + 300000, answers: new Map() };
}

export async function indexOfEdition(a: Edition) {
  const cached = cache.get(a.id);
  if (cached && cached.until > Date.now()) return cached;
  const access = await publicAccess();
  if (!access) return;
  const { data } = await access.db.from('journal_editions').select('body').eq('id', a.id).maybeSingle();
  if (!data) return;
  const index = buildIndex(a, data.body);
  if (cache.size >= 12) cache.delete(cache.keys().next().value!);
  cache.set(a.id, index);
  return index;
}
