import type { JSONContent } from '@tiptap/core';
import type { Draft } from './document';
import type { Theme } from '../portfolio-admin/types';

type Fields = Pick<
  Draft,
  'title' | 'subtitle' | 'description' | 'seo_title' | 'seo_description' | 'design'
>;
const tidy = (text: string) => text.trim().replace(/\s+/gu, ' ');
export function searchCopy(d: Fields, excerpt: string[]) {
  const autoTitle = tidy(d.title) || tidy(d.subtitle);
  const summary = [d.subtitle, d.description, ...excerpt].map(tidy).filter(Boolean);
  const intro = summary.find((s) => s !== autoTitle) || summary[0] || autoTitle;
  const start = Array.from(intro).slice(0, 157).join('');
  const autoDescription = start === intro ? intro : (start.replace(/\s+\S*$/u, '') || start) + '…';
  const title = d.seo_title.trim() || autoTitle;
  const description = d.seo_description.trim() || autoDescription;
  return {
    autoTitle,
    autoDescription,
    title,
    description,
    ogTitle: d.design?.ogTitle?.trim() || title,
    ogDescription: d.design?.ogDescription?.trim() || description,
  };
}

export type CanonicalTarget = { id: string; slug: string; title: string };
export function canonicalPath(slug: string, target: string | undefined, targets: CanonicalTarget[]) {
  return '/articles/' + (targets.find((a) => a.id === target)?.slug || slug);
}

export function inspectBody(doc: JSONContent) {
  const links = new Set<string>(),
    headings: { level: number; text: string }[] = [],
    prose: string[] = [],
    missing: number[] = [];
  let images = 0;
  function words(n: JSONContent): string {
    return n.text || n.content?.map(words).join('') || '';
  }
  function visit(n: JSONContent) {
    if (n.type === 'heading') headings.push({ level: n.attrs?.level, text: words(n).trim() });
    if (n.type === 'paragraph') {
      const text = words(n).trim();
      if (text) prose.push(text);
    }
    if (n.type === 'picture') {
      images++;
      if (!n.attrs?.alt?.trim()) missing.push(images);
    }
    for (const mark of n.marks || [])
      if (mark.type === 'link' && mark.attrs?.href) links.add(mark.attrs.href);
    n.content?.forEach(visit);
  }
  visit(doc);
  return { links, headings, prose, missing };
}

export const palettes: Record<Theme, [string, string]> = {
  forest: ['#123e31', '#daf297'],
  clay: ['#b9441d', '#ffdc99'],
  ink: ['#10213f', '#b8cfff'],
};

export function xml(s: string) {
  return s
    .replace(/[^\u{20}-\u{d7ff}\u{e000}-\u{fffd}\u{10000}-\u{10ffff}\t\n\r]/gu, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function lines(title: string) {
  const result: string[] = [];
  let line = '';
  for (const word of tidy(title).split(' ')) {
    if (line && Array.from(line + ' ' + word).length > 25) {
      result.push(line);
      line = '';
    }
    const parts = Array.from(word);
    while (parts.length > 25) result.push(parts.splice(0, 25).join(''));
    line = (line + ' ' + parts.join('')).trim();
  }
  result.push(line);
  if (result.length > 3) result[2] = Array.from(result[2]).slice(0, 23).join('') + '…';
  return result.slice(0, 3);
}
function headingSize(text: string) {
  const width = Array.from(text).reduce(
    (n, c) => n + (/[MW@%]|[^\x00-\x7F]/.test(c) ? 1.1 : /[A-Z]/.test(c) ? 0.82 : 0.62),
    0,
  );
  return Math.min(80, Math.floor(1020 / Math.max(1, width)));
}

export function socialArtwork(title: string, author: string, theme: Theme) {
  const [bg, accent] = palettes[theme];
  const copy = lines(title);
  const headline = copy
    .map((s, i) => {
      const y = 339 + (i - (copy.length - 1) / 2) * 90;
      return `<text x="68" y="${y}" font-size="${headingSize(s)}">${xml(s)}</text>`;
    })
    .join('');
  const byline = xml(lines(author)[0]) + (Array.from(author).length > 25 ? '…' : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="${bg}"/>
    <g stroke="${accent}" fill="none" opacity=".26">
      <circle cx="1170" cy="550" r="300"/><circle cx="1170" cy="550" r="260"/><circle cx="1170" cy="550" r="220"/>
      <path d="M70 133H1130M70 495H1130"/>
    </g>
    <g fill="${accent}" font-family="Arial, sans-serif">
      <text x="70" y="90" font-size="28" letter-spacing="6">DIGITAL JOURNAL</text>
      <text x="1125" y="95" text-anchor="end" font-weight="bold" font-size="46">SS</text>
      <text x="70" y="570" font-size="34">${byline}</text>
    </g>
    <g fill="#fffdf4" font-family="Georgia, serif" font-weight="bold">${headline}</g>
  </svg>`;
}
