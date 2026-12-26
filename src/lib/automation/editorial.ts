import 'server-only';
import type { JSONContent } from '@tiptap/core';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  openDraft,
  plain,
  proofArticle,
  manuscript,
  type Draft,
  type Snapshot,
} from '@/lib/journal/document';
import { articleGraph } from '@/lib/journal/graph';
import { inspectBody, searchCopy, canonicalPath } from '@/lib/journal/seo';
import type { DB } from '@/lib/portfolio-admin/server';
import type { AdminData } from '@/lib/portfolio-admin/types';
import { allRows } from '@/lib/portfolio-admin/rows';
import { areaOf, intent, terms, overlaps, norm, linksFor } from './planning';
import type { Source } from './model';
import { compareClaim, type Claim } from './evidence';
import { relatedArticles } from './intelligence';

export type Change = {
  field: 'body' | 'subtitle' | 'seo_title' | 'seo_description' | 'slug';
  index: number;
  label: string;
  before: string;
  after: string;
  reason: string;
};
export type Quality = {
  checks: { name: string; rule: string; issues: string[] }[];
  changes: Change[];
  primary: string;
  secondary: string[];
  intent: string;
  profile: string;
  question: string;
  references: Source[];
  eligible: { index: number; label: string }[];
  tips: string[];
  claims: Claim[];
  links: { href: string; label: string; context: string }[];
  freshness: string;
};
export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
const split = (s: string) => s.split(/(?<=[.!?।])\s+/u).filter(Boolean);
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);
const firstPerson = /\b(?:I|my|our|we|maine|mera|meri|hamne|humne)\b|मैंने|हमने|मेरा|हमारा/iu;
const risk =
  /\b(?:proven|guarantee[ds]?|always|never|studies|research shows|achieved|increased|decreased|results? show|faster|most popular|everyone|clients? saw)\b|\p{N}|प्रतिशत|अध्ययन/iu;
const privateText =
  /https?:|www\.|@|[<>]|(?:password|api[_ -]?key|secret|bearer|token)\s*[:= ]|[\w-]{30,}|\b(?:gsk_|sk-)/i;
export function editable(n: JSONContent) {
  const t = n.content?.[0];
  return n.type === 'paragraph' && n.content?.length === 1 && t?.type === 'text' && !t.marks?.length
    ? t.text?.trim() || ''
    : '';
}
function cleanLine(text: string) {
  const clean = text
    .replace(
      /^(?:(?:in today[’']s (?:fast[- ]paced |ever[- ]evolving )?(?:digital )?(?:world|landscape)|in (?:conclusion|summary)|it is (?:important|worth) (?:to note|mentioning) that|as we all know|in this (?:article|post),? (?:we(?:'ll| will)|let's) (?:explore|discuss|dive into)|आज के डिजिटल युग में|aaj ke digital yug mein)[,:\s]+)/iu,
      '',
    )
    .replace(/\b(in order to)\b/gi, 'to')
    .replace(/\b(at this point in time)\b/gi, 'now')
    .replace(/\b(due to the fact that)\b/gi, 'because')
    .replace(/\b(the|an|and|for|of|is|to|in|a)\s+\1\b/gi, '$1')
    .replace(/[ \t]+([,.!?।])/gu, '$1');
  const unique = [...new Set(split(clean))].join(' ').trim();
  return unique && (clean !== text || split(text).length !== split(unique).length)
    ? unique.charAt(0).toUpperCase() + unique.slice(1)
    : text;
}
export function polish(d: Draft, part = -1) {
  for (const [index, n] of (d.body.content || []).entries()) {
    if (part >= 0 && index <= part) continue;
    if (part >= 0 && n.type === 'heading' && n.attrs?.level === 2) break;
    const value = editable(n);
    if (value && !privateText.test(value) && !firstPerson.test(value)) n.content![0].text = cleanLine(value);
  }
  if (part < 0) {
    d.subtitle = cleanLine(d.subtitle);
    d.description = cleanLine(d.description);
  }
}
export function seoDefaults(d: Draft, others: AdminData['articles']) {
  const candidate = d.slug.replace(/-[\da-f]{8}$/, '');
  if (candidate !== 'article' && candidate && !others.some((a) => a.slug === candidate)) d.slug = candidate;
  if (d.seo_title.length > 60 && d.title.length <= 60) d.seo_title = d.title;
  if (d.seo_description.length > 160) {
    const first = split(d.seo_description)[0];
    if (first?.length <= 160) d.seo_description = first;
  }
}
export async function voice(db: DB | null, data: AdminData, library?: Snapshot[]) {
  if (library)
    return profileFrom(
      library
        .filter(
          (a) =>
            (a as Snapshot & { approved: boolean }).approved ||
            (a.status === 'published' && a.edition_saved_at === a.updated_at),
        )
        .slice(0, 12)
        .map((a) => a.content),
    );

  if (!db) throw Error('Editorial library required');
  const jobs = await db
    .from('automation_jobs')
    .select('article_id,approved_revision')
    .eq('decision', 'approved');
  const ids = data.articles
    .filter(
      (a) =>
        a.status !== 'archived' &&
        ((a.status === 'published' && a.edition_saved_at === a.updated_at) ||
          jobs.data?.some((j) => j.article_id === a.id && j.approved_revision === a.updated_at)),
    )
    .slice(0, 12)
    .map((a) => a.id);
  if (!ids.length) return '';
  const rows = await db.from('articles').select('content,updated_at,id').in('id', ids);
  return profileFrom(
    (rows.data || [])
      .filter((row) => row.updated_at === data.articles.find((a) => a.id === row.id)?.updated_at)
      .map((row) => row.content as Snapshot['content']),
  );
}
function profileFrom(contents: Snapshot['content'][]) {
  const prose = contents
    .flatMap((c) =>
      c.rich
        ? inspectBody(c.rich).prose
        : [
            c.opening,
            ...c.chapters.flatMap((ch) => ch.blocks.filter((b): b is string => typeof b === 'string')),
          ],
    )
    .filter((p) => p && words(p).length > 3);
  const lines = prose.flatMap(split);
  if (!lines.length) return '';
  return (
    'Approved writing · ' +
    contents.length +
    ' article' +
    (contents.length === 1 ? '' : 's') +
    ' · ' +
    Math.round(prose.map(words).flat().length / lines.length) +
    ' words per sentence, ' +
    (lines.length / prose.length).toFixed(1) +
    ' sentences per paragraph, ' +
    (lines.filter((s) => /\byou\b|आप|aap/i.test(s)).length >= lines.length * 0.1
      ? 'direct address'
      : 'neutral address') +
    (lines.filter((l) => words(l).length <= 8).length >= lines.length * 0.25
      ? ', frequent short sentences'
      : ', mostly developed sentences') +
    (lines.filter((l) => l.endsWith('?')).length >= lines.length * 0.1
      ? ', questions used to guide the reader'
      : '') +
    (prose.some((p) => /for example|for instance|उदाहरण|misaal/i.test(p)) ? ', concrete examples' : '') +
    '.'
  );
}
const graphCheck = z.object({
  '@context': z.literal('https://schema.org'),
  '@graph': z.tuple([
    z.object({
      '@type': z.literal('Article'),
      headline: z.string().trim().min(1),
      url: z.url({ protocol: /^https?$/ }),
      image: z.url({ protocol: /^https?$/ }),
      description: z.string().trim().min(1),
      author: z.object({ name: z.string().trim().min(1) }),
      datePublished: z.iso.datetime({ offset: true }).optional(),
      dateModified: z.iso.datetime({ offset: true }).optional(),
    }),
    z.object({
      '@type': z.literal('BreadcrumbList'),
      itemListElement: z
        .array(
          z.object({
            name: z.string().min(1),
            item: z.url({ protocol: /^https?$/ }),
            position: z.number().int().positive(),
          }),
        )
        .length(3),
    }),
  ]),
});
const cache = new Map<string, Quality>();
function phrases(text: string) {
  const a = norm(text).split(' ');
  return a.slice(7).map((_, i) => a.slice(i, i + 8).join(' '));
}
export async function inspect(
  db: DB | null,
  data: AdminData,
  d: Draft,
  id: string,
  revision: string,
  sources: Source[],
  origin: string,
  profile?: string,
  library?: Snapshot[],
  published: { article_id: string; slug: string; header: Snapshot }[] = [],
): Promise<Quality> {
  if (!db && !library) throw Error('Editorial library required');
  profile ??= await voice(db, data, library);
  const key = digest(
    JSON.stringify([
      id,
      revision,
      origin,
      data.articles.map((a) => [a.id, a.updated_at]),
      sources,
      data.categories.map((c) => c.name),
      profile,
      new Date().toISOString().slice(0, 10),
    ]),
  );
  const hit = cache.get(key);
  if (hit) return hit;
  const other =
    library ??
    (await allRows<Snapshot>((i, j) =>
      db!
        .from('articles')
        .select('id,title,content,subtitle,description,design,slug,status,seo_title')
        .neq('id', id)
        .neq('status', 'archived')
        .order('id')
        .range(i, j),
    ));
  const focus = d.design.focus || terms(d.title).slice(0, 3).join(' '),
    topic = d.title + ' ' + focus,
    category = areaOf(topic);
  const nodes = d.body.content || [],
    body = inspectBody(d.body),
    copy = searchCopy(d, body.prose),
    record = data.articles.find((a) => a.id === id);
  const ask = linksFor(topic)[0]?.label || focus || 'this topic';
  const question = /[\u0900-\u097f]/.test(topic)
    ? ask + ' में आपने खुद क्या किया और क्यों?'
    : 'What decision did you make about ' +
      ask +
      ', and what did you observe? Add only what you can confirm.';
  const q: Quality = {
    checks: [],
    changes: [],
    primary: focus,
    secondary: [
      ...new Set([
        ...(category ? [category.secondary] : []),
        ...terms(body.headings.map((h) => h.text).join(' '))
          .filter((w) => !norm(focus).includes(w))
          .slice(0, 3),
      ]),
    ],
    intent: intent(d.title),
    profile,
    question,
    references: sources,
    eligible: [],
    tips: [],
    claims: [],
    links: [],
    freshness: record
      ? 'Last saved ' +
        new Date(record.updated_at).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'Asia/Kolkata',
        }) +
        ' · Review dates, package versions and live links before publishing.'
      : 'Check all version-specific references before release.',
  };
  const check = (name: string, rule: string) => {
    const issues: string[] = [];
    q.checks.push({ name, rule, issues });
    return (s: string) => {
      if (!issues.includes(s) && issues.length < 8) issues.push(s);
    };
  };
  const read = check(
      'Readability',
      'Review paragraphs over 90 words, sentences over 32 words or four consecutive sentences of similar length. These are editing cues.',
    ),
    grammar = check(
      'Grammar and clarity',
      'Checks repeated words, spacing, common agreement errors and generic openings or endings.',
    ),
    seo = check(
      'SEO completeness',
      'Checks intent, title, description, primary topic, slug, image descriptions, freshness and Article / BreadcrumbList fields.',
    ),
    original = check(
      'Original contribution',
      'Looks for repeated passages of eight consecutive words, topic overlap and a specific example or personal observation.',
    ),
    evidence = check(
      'Source support',
      'Matches section citations to retrieved extracts. Exact matches are textual support only. Paraphrases, numbers and unmatched links need human verification.',
    ),
    links = check(
      'Internal linking',
      'Looks for relevant internal references and private or broken article links.',
    ),
    structure = check(
      'Content structure',
      'Checks heading order, empty sections, paragraph structure and practical next steps.',
    ),
    consistency = check(
      'Writing consistency',
      'Looks for reused sentences, forced keywords, stock phrases and changes in voice.',
    );
  const add = (
    field: Change['field'],
    before: string,
    after: string,
    reason: string,
    label: string,
    index = -1,
  ) => {
    if (after && after !== before) q.changes.push({ field, before, after, reason, label, index });
  };
  const duplicates = new Map<string, string>();
  for (const a of other) {
    if (overlaps(d.title, focus, a.title, a.design?.focus))
      original(
        'Possible keyword competition with “' +
          a.title +
          '”. Separate the reader questions or link the two pieces.',
      );
    const existing = openDraft(data, a);
    for (const p of [a.description, a.subtitle, ...inspectBody(existing.body).prose])
      for (const phrase of phrases(p)) duplicates.set(phrase, a.title);
  }
  const seen = new Set<string>(),
    from = norm(focus);
  let label = 'Opening',
    para = 0,
    section = -1;
  const citations = new Map<number, Set<string>>();
  for (const n of nodes) {
    if (n.type === 'heading' && n.attrs?.level === 2) section++;
    const hrefs = inspectBody(n).links;
    for (const url of hrefs)
      if (/^https?:/.test(url)) {
        const list = citations.get(section) ?? new Set<string>();
        list.add(url);
        citations.set(section, list);
      }
  }
  section = -1;
  const checkLine = (t: string, where: string) => {
    const sentences = split(t),
      counts = sentences.map((s) => words(s).length);
    if (words(t).length > 90 || counts.some((c) => c > 32))
      read(where + ' · Split a long explanation into steps.');
    if (
      counts.some(
        (_, i) =>
          i >= 3 && Math.max(...counts.slice(i - 3, i + 1)) - Math.min(...counts.slice(i - 3, i + 1)) < 4,
      )
    )
      read(where + ' · Vary sentence length.');
    if (
      cleanLine(t) !== t ||
      /\b(?:there is many|they is|these is|you was|we was|a important|an useful)\b|[!?.,]{3,}/i.test(t)
    )
      grammar(where + ' · Review the wording, agreement and punctuation.');
    if (
      /\b(?:delve|unlock|seamless|in summary|game.changer|revolutioni[sz]e|leverage|dynamic landscape|cutting.edge|in this article|in conclusion|to sum up|in today.s|ever.evolving|it goes without saying|dive deep|robust solution)\b|आज के|निष्कर्ष में/i.test(
        t,
      )
    )
      consistency(where + ' · Replace a stock phrase with the specific action or result.');
    if (from && ((' ' + norm(t) + ' ').match(new RegExp(' ' + from + '(?= )', 'gu'))?.length ?? 0) >= 3)
      consistency(where + ' · The focus phrase repeats. Use a natural reference instead.');
    for (const s of sentences.map(norm)) {
      if (seen.has(s) && words(s).length > 4) consistency(where + ' · This sentence appears earlier.');
      seen.add(s);
    }
    const overlap = phrases(t)
      .map((p) => duplicates.get(p))
      .find(Boolean);
    if (overlap)
      original(where + ' · Shared wording with “' + overlap + '”. Add attribution or rework the passage.');
    const attached = [...(citations.get(section) || [])],
      known = sources.filter((s) => attached.includes(s.url));
    if (firstPerson.test(t)) original(where + ' · Confirm this experience yourself. ' + question);
    for (const s of sentences) {
      if (
        !risk.test(s) &&
        (/[?？]$/.test(s) ||
          /^(try|choose|compare|check|consider|imagine|ask|what|how|open|write|start|look|test|use|set|read|देखें|सोचिए)\b/i.test(
            s,
          ))
      )
        continue;
      if (
        !risk.test(s) &&
        !firstPerson.test(s) &&
        !known.length &&
        !/\b(is|are|can|will|must|uses|lets|allows|reduces|supports|saves|helps|improves|ensures|prevents|works|provides|hai|hota)\b|है|होता/i.test(
          s,
        )
      )
        continue;
      const claim = {
        where,
        text: s.slice(0, 500),
        citations: attached.slice(0, 8),
        personal: firstPerson.test(s),
      };
      if (q.claims.length < 20) q.claims.push(claim);
      const result = compareClaim(claim, known);
      if (result.status === 'Matching sentence') continue;
      evidence(
        where +
          ' · ' +
          (!attached.length && !claim.personal ? 'Missing citation. ' : '') +
          result.guidance +
          ' “' +
          s.slice(0, 78) +
          '”',
      );
    }
    if (
      /\b(latest|recently|currently|today|as of|this year)\b|हाल ही|वर्तमान/i.test(t) ||
      [...t.matchAll(/\b20\d\d\b/g)].some((m) => Number(m[0]) < new Date().getFullYear() - 1)
    )
      seo(where + ' · Recheck time-sensitive wording against a dated source.');
  };
  if (d.subtitle) {
    checkLine(d.subtitle, 'Subtitle');
    add('subtitle', d.subtitle, cleanLine(d.subtitle), 'Trim filler and repetition.', 'Subtitle');
  }
  if (d.description && d.description !== d.subtitle) checkLine(d.description, 'Introduction');
  for (const [i, n] of nodes.entries()) {
    if (n.type === 'heading') {
      label = plain(n).trim() || 'Untitled section';
      if (n.attrs?.level === 2) section++;
      if (!nodes[i + 1] || (nodes[i + 1].type === 'heading' && nodes[i + 1].attrs?.level <= n.attrs?.level))
        structure(label + ' · Add an explanation below this heading.');
      continue;
    }
    if (n.type === 'picture' && !n.attrs?.alt?.trim())
      seo(
        'Describe the visible subject in “' +
          label +
          '”' +
          (n.attrs?.caption
            ? ' using the caption “' + String(n.attrs.caption).slice(0, 50) + '” as context.'
            : '.'),
      );
    const t = plain(n).trim();
    if (
      !t ||
      ['picture', 'codeBlock', 'plate'].includes(n.type || '') ||
      n.content?.every((x) => x.marks?.some((m) => m.type === 'link'))
    )
      continue;
    const where = label + ' · ¶' + ++para;
    checkLine(t, where);
    const raw = editable(n);
    if (raw && !firstPerson.test(t) && !privateText.test(t) && !risk.test(t) && raw.length <= 1800) {
      q.eligible.push({ index: i, label: where });
      add('body', raw, cleanLine(raw), 'Remove filler or repetition while keeping your point.', where, i);
    }
  }
  for (const url of body.links)
    if (/^https?:/.test(url) && !sources.some((s) => s.url === url))
      evidence('Check this link against the claim manually · ' + url.slice(0, 110));
  if (!sources.length)
    evidence('No trusted source extract is available. Follow each factual statement back to a source.');
  const prose = body.prose.join(' ');
  if (!/example|for instance|suppose|imagine|उदाहरण|मान लें|misaal/i.test(prose) && !firstPerson.test(prose))
    original('Add a concrete example or a decision you can describe first-hand.');
  if (
    !body.headings.length ||
    body.headings.some((h, i) => !h.text || h.level > (body.headings[i - 1]?.level || 1) + 1)
  )
    structure('Start with an H2, name every section and avoid skipping levels.');
  if (!para) structure('Add a body paragraph.');
  if (
    from &&
    body.prose.length >= 4 &&
    body.prose.filter((p) => norm(p).includes(from)).length / body.prose.length > 0.75
  )
    consistency(
      'The focus phrase appears in over three quarters of paragraphs. Remove repetitions where the subject is already clear.',
    );
  if (!d.design.focus) seo('Set a primary keyword in the SEO tab.');
  if (!from || !norm(copy.title + ' ' + copy.description).includes(from) || !norm(prose).includes(from))
    seo('Check whether the opening and search copy address the same query.');
  if (
    q.intent === 'Complete a task' &&
    !/\b(first|step|start|open|set|try|use|add|choose|create|write|select|begin)\b|पहले|चरण/i.test(prose)
  )
    structure('A how-to needs a concrete first action.');
  if (
    q.intent === 'Compare options' &&
    !/\b(versus|compared|trade.off|unlike|whereas|but|while|rather|difference|instead)\b|तुलना/i.test(prose)
  )
    structure('Explain the deciding difference between the options.');
  if (
    q.intent === 'Evaluate a service' &&
    !/requirements|scope|enquiry|contact|discuss|budget|consultation/i.test(prose)
  )
    seo('Help the reader decide what to ask before engaging a service.');
  if (
    !copy.title ||
    copy.title.length > 60 ||
    copy.description.length > 160 ||
    !copy.description ||
    norm(copy.title) === norm(copy.description)
  )
    seo(
      'Review search copy. Aim for a distinct title and summary. The SEO preview uses 60 and 160 character guides.',
    );
  if (!d.seo_title || d.seo_title.length > 60)
    if (d.title.length <= 60)
      add('seo_title', d.seo_title, d.title, 'Use the concise article headline.', 'SEO title');
  const first = split(d.description || d.subtitle)[0];
  if ((!d.seo_description || d.seo_description.length > 160) && first?.length <= 160)
    add('seo_description', d.seo_description, first, 'Use a complete opening sentence.', 'Meta description');
  if (!d.slug || d.slug.length > 65 || /-[a-f0-9]{8}$/i.test(d.slug)) {
    seo('Keep the URL short and descriptive. Check previous links before changing a live slug.');
    const next = d.slug.replace(/-[a-f0-9]{8}$/, '');
    if (!record?.published_at && !data.articles.some((a) => a.slug === next))
      add('slug', d.slug, next, 'Drop the generated suffix.', 'URL slug');
  }
  if (
    record?.published_at &&
    Date.now() - Date.parse(record.edition_saved_at || record.published_at) > 180 * 86400000
  )
    seo('The published edition is over six months old. Recheck versions, dates and links.');
  if (d.social_id && !d.design.socialAlt && !data.media.find((m) => m.id === d.social_id)?.alt)
    seo('Describe the social image and its connection to ' + focus + '.');
  if (d.cover_id && !d.design.alt && !data.media.find((m) => m.id === d.cover_id)?.alt)
    seo('Describe what the cover shows and how it relates to ' + focus + '.');
  const preview = proofArticle(d, data, data.media, record?.volume ?? 1);
  preview.title = d.title;
  preview.seo.description = copy.description;
  preview.publishedAt = record?.published_at || null;
  preview.updatedAt = record?.updated_at || null;
  const targets = data.articles.map((a) => ({ id: a.origin_key || a.id, slug: a.slug, title: a.title }));
  const canonical = origin + canonicalPath(d.slug, d.design.canonicalId, targets);
  const image = new URL(preview.seo.socialImage || '/articles/' + d.slug + '/social', origin).href;
  if (
    !graphCheck.safeParse(articleGraph(preview, manuscript(d), canonical, origin, image)).success ||
    !d.slug ||
    !d.category_id
  )
    seo(
      'Article or breadcrumb fields are incomplete. Check headline, URL, author, category and description.',
    );
  const internal = [...new Set([...body.links, ...d.links.map((l) => l.href)])].filter(
    (u) => u.startsWith('/') || u.startsWith(origin + '/'),
  );
  const editions = library
    ? published
    : await allRows<{ article_id: string; slug: string; header: Snapshot }>((i, j) =>
        db!
          .from('journal_editions')
          .select('article_id,slug,header')
          .neq('article_id', id)
          .order('article_id')
          .range(i, j),
      );
  const live = editions.map((e) => ({ ...e.header, id: e.article_id, slug: e.slug }));
  const related = relatedArticles([topic, ...body.headings.map((h) => h.text)].join(' '), live).slice(0, 3);
  for (const { a, shared } of related) {
    const href = '/articles/' + a.slug;
    if (!internal.includes(href))
      q.links.push({
        label: a.title,
        href,
        context: 'Shared topic · ' + (shared.join(', ') || a.design?.focus || a.title),
      });
  }
  for (const project of linksFor(topic + ' ' + body.headings.map((h) => h.text).join(' '))) {
    if (!internal.includes(project.href))
      q.links.push({
        ...project,
        context:
          'Relevant project · ' +
          (body.headings.find((h) => linksFor(h.text).some((p) => p.href === project.href))?.text || focus),
      });
  }
  if (!internal.length) links('Add a relevant case study or published reading link.');
  for (const u of internal) {
    const slug = new URL(u, origin).pathname.split('/articles/')[1];
    if (slug && !library && !live.some((a) => a.slug === slug))
      links('Check this private, self-referencing or missing link · ' + u);
  }
  if (category) q.tips.push('Reference to check · ' + category.url);

  if (cache.size >= 40) cache.delete(cache.keys().next().value!);
  cache.set(key, q);
  return q;
}
export const blockedRewrite = (s: string) => privateText.test(s) || risk.test(s) || firstPerson.test(s);
