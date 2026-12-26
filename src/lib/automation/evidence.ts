import 'server-only';
import type { Source } from './model';
import type { DB } from '@/lib/portfolio-admin/server';
import { references } from './references';
import { readPublic } from './research';
import { terms } from './planning';
import { meter } from './operations';
import { WorkflowError } from './model';
export type Claim = { where: string; text: string; citations: string[]; personal: boolean };
export type Match = { status: string; guidance: string; source?: Source; cited?: boolean };

const docs = new Map<string, { until: number; paragraphs: Source[] }>();
const clean = (s: string) =>
  s
    .replace(/<[^>]{1,2000}>/g, ' ')
    .replace(
      /&(?:nbsp|amp|quot|#39|lt|gt);/g,
      (k) =>
        ({ '&nbsp;': ' ', '&amp;': '&', '&quot;': '"', '&#39;': "'", '&lt;': '<', '&gt;': '>' })[k] || ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();
export function compareClaim(c: Claim, sources: Source[]): Match {
  if (c.personal)
    return {
      status: 'Author input',
      guidance: 'Verify this from your own notes. Public references cannot establish your experience.',
    };
  const vocab = terms(c.text),
    tokens = new Set(vocab);
  let best: Source | undefined,
    highest = 0;
  const needle = c.text.toLowerCase().replace(/\s+/g, ' ').trim().replace(/[.।]$/, '');
  const numbers = (t: string): string[] => t.match(/\p{N}+(?:[.,]\p{N}+)*%?/gu) || [];
  for (const source of sources) {
    const cited = c.citations.includes(source.url);
    const exact =
      vocab.length >= 3 &&
      needle.length >= 18 &&
      source.extract
        .split(/(?<=[.!?।])\s+/)
        .some((t) => t.toLowerCase().trim().replace(/[.।]$/, '') === needle);
    if (exact)
      return {
        source,
        cited,
        status: 'Matching sentence',
        guidance: cited
          ? 'Wording matches. Check context and mark direct quotations.'
          : 'Check context and cite the passage before using it.',
      };
    const shared = terms(source.extract).filter((t) => tokens.has(t)).length;
    if (shared < 2 || shared < tokens.size * 0.25) continue;
    const score = shared + (cited ? 1 : 0);
    if (score > highest) {
      highest = score;
      best = source;
    }
  }
  if (!best)
    return {
      status: 'Unverified',
      guidance: 'No supporting passage found. Cite a primary source, qualify the statement or remove it.',
    };
  const missing = numbers(c.text).some((n) => !numbers(best!.extract).includes(n));
  const qualifier = (s: string) => /\b(not|never|no|cannot|without|only|might|may)\b|नहीं/i.test(s);
  const mismatch = qualifier(c.text) !== qualifier(best.extract);
  return {
    source: best,
    cited: c.citations.includes(best.url),
    status: missing ? 'Figure missing' : mismatch ? 'Check qualifiers' : 'Related wording',
    guidance: missing
      ? 'The figure is absent from this passage. Verify its value, units and date.'
      : mismatch
        ? 'Check negation and conditions before drawing a conclusion.'
        : 'Shared terms alone do not establish the claim. Compare the meaning and scope.',
  };
}

export async function verifyClaims(db: DB, topic: string, claims: Claim[], prior: Source[]) {
  const cited = new Set(claims.flatMap((c) => c.citations.map((url) => url.split('#')[0])));
  const ordered = references
    .filter(([, , url]) => cited.has(url))
    .concat(references.filter(([test, , url]) => !cited.has(url) && test.test(topic)));
  const relevant = ordered.slice(0, 3);
  const missing = relevant.filter(([, , url]) => (docs.get(url)?.until || 0) < Date.now());
  if (missing.length)
    await meter(db, false, 'research', async () => {
      await Promise.all(
        missing.map(async ([, title, url]) => {
          try {
            const html = (await readPublic(url, 900000)).replace(
              /<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,
              '',
            );
            const paragraphs: Source[] = [];
            for (const match of html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
              const extract = clean(match[1]);
              if (extract.length >= 35 && extract.length <= 1500) paragraphs.push({ title, url, extract });
              if (paragraphs.length >= 65) break;
            }
            if (paragraphs.length) docs.set(url, { until: Date.now() + 3600000, paragraphs });
          } catch {}
        }),
      );
      if (missing.every(([, , url]) => (docs.get(url)?.until || 0) < Date.now()) && !prior.length)
        throw new WorkflowError(
          'Reference sites are unavailable. Keep these claims under review and retry later.',
        );
    });
  const texts = relevant.flatMap(([, , url]) => {
    const cache = docs.get(url);
    return cache && cache.until > Date.now() ? cache.paragraphs : [];
  });
  const extracts = [...texts, ...prior];
  return {
    sources: new Set(extracts.map((s) => s.url)).size,
    comparisons: claims.map((c) => compareClaim(c, extracts)),
  };
}
