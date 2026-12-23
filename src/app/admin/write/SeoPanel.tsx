'use client';
import { useMemo, useState, type ReactNode } from 'react';
import { Check, CircleAlert } from 'lucide-react';
import { imagePath, type AdminData, type Media } from '@/lib/portfolio-admin/types';
import { paragraphs, type Draft } from '@/lib/journal/document';
import {
  canonicalPath,
  inspectBody,
  searchCopy,
  socialArtwork,
  type CanonicalTarget,
} from '@/lib/journal/seo';
import { projects } from '@/lib/projects';
import { slugFor } from './useDraft';

export type SeoContext = { origin: string; targets: CanonicalTarget[] };
type Props = {
  context: SeoContext;
  data: AdminData;
  d: Draft;
  currentId?: string;
  change: (patch: Partial<Draft>) => void;
  social?: Media;
  cover?: Media;
  picker: ReactNode;
  slug: ReactNode;
};
const normalized = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
const length = (s: string) => Array.from(s).length;
const channels = ['Search', 'WhatsApp', 'LinkedIn'] as const;

export function SeoPanel({
  context: { origin, targets },
  data,
  d,
  currentId,
  change,
  social,
  cover,
  picker,
  slug,
}: Props) {
  const [channel, preview] = useState<(typeof channels)[number]>('Search');
  const { design } = d;
  const patch = (values: Draft['design']) => change({ design: { ...design, ...values } });
  const body = useMemo(
    () => ({ ...inspectBody(d.body), excerpt: paragraphs(d.body).filter(Boolean).slice(0, 2) }),
    [d.body],
  );
  const copy = searchCopy(d, body.excerpt);
  const current = data.articles.find((a) => a.id === currentId);
  const others = data.articles.filter((a) => a.id !== currentId);
  const choices = targets.filter((a) => a.id !== (current?.origin_key || currentId));
  const canonical = origin + canonicalPath(d.slug, design.canonicalId, choices);
  const title = copy.ogTitle || 'Article title';
  const original = !!current?.origin_key && !design.generatedCard;
  const image =
    imagePath(social) ||
    (original
      ? '/articles/' + current.slug + '/social'
      : 'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(socialArtwork(title, d.author_name, d.theme)));
  const alt = design.socialAlt?.trim() || social?.alt || title;
  const host = new URL(origin).host;
  const titles = [d.title, copy.title].map(normalized).filter(Boolean);
  const duplicate =
    others.find((a) => titles.includes(normalized(a.title)) || titles.includes(normalized(a.seo_title))) ||
    choices.find((a) => titles.includes(normalized(a.title)));
  const taken = others.find((a) => a.slug === d.slug) || choices.find((a) => a.slug === d.slug);
  const phrase = normalized(design.focus || '');
  const onTopic =
    !!phrase &&
    [copy.title, copy.description, d.title, ...body.headings.map((h) => h.text), ...body.prose].some((s) =>
      normalized(s).includes(phrase),
    );
  const validSlug = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.slug);
  const missing = body.missing.map((i) => 'image ' + i);
  if (cover && !design.alt?.trim() && !cover.alt.trim()) missing.push('cover');
  if (social && !design.socialAlt?.trim() && !social.alt.trim()) missing.push('sharing image');
  const urls = new Set([...body.links, ...d.links.map((l) => l.href)]);
  let internal = 0,
    external = 0;
  for (const href of urls) {
    try {
      if (new URL(href, origin).origin === origin) internal++;
      else external++;
    } catch {
      continue;
    }
  }
  const skip = body.headings.find((h, i) => !h.text || h.level > (body.headings[i - 1]?.level || 1) + 1);
  const dense = body.prose.find((s) =>
    s.split(/[.!?।]+/).some((sentence) => sentence.split(/[,;:—]/).length >= 5),
  );
  const repeated = body.prose.find((s, i) => i > 0 && s === body.prose[i - 1]);
  const hint = (ok: boolean, message: string) => (
    <li data-review={!ok}>
      {ok ? <Check aria-label="Checked" /> : <CircleAlert aria-label="Review" />}
      <span>{message}</span>
    </li>
  );
  function field(
    name: 'seo_title' | 'seo_description' | 'ogTitle' | 'ogDescription',
    label: string,
    auto: string,
  ) {
    const manual = name === 'seo_title' || name === 'seo_description' ? d[name] : design[name] || '';
    const set = (value: string) =>
      name === 'seo_title' || name === 'seo_description'
        ? change({ [name]: value })
        : patch({ [name]: value });
    const multi = name === 'seo_description' || name === 'ogDescription';
    const value = manual.trim() || auto;
    const props = {
      name,
      value: manual,
      placeholder: auto || 'Generated as you write',
      maxLength: multi ? 350 : 180,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(e.target.value),
    };
    return (
      <div className="seo-entry">
        <label>
          <span>
            {label}
            <small>{length(value)} characters</small>
          </span>
          {multi ? <textarea rows={4} {...props} /> : <input {...props} />}
        </label>
        <div>
          <small>{manual ? 'Custom' : 'Automatic'}</small>
          {(manual || auto) && (
            <button className="s-link" onClick={() => set(manual ? '' : auto)}>
              {manual ? 'Reset to automatic' : 'Edit suggestion'}
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <>
      <div className="seo-preview">
        <div className="seo-channels" role="group" aria-label="Preview channel">
          {channels.map((c) => (
            <button key={c} aria-pressed={channel === c} onClick={() => preview(c)}>
              {c}
            </button>
          ))}
        </div>
        {channel === 'Search' ? (
          <div className="wr-result" aria-label="Search result preview">
            <p>{canonical.replace(origin, host).split('/').join(' › ')}</p>
            <b>{copy.title || 'Article title'}</b>
            <p>{copy.description || 'Add a subtitle or start writing to generate a description.'}</p>
          </div>
        ) : (
          <div className="seo-card" data-network={channel} aria-label={channel + ' sharing preview'}>
            <img alt={alt} src={image} />
            <div>
              <strong>{title}</strong>
              {channel === 'WhatsApp' && <p>{copy.ogDescription}</p>}
              <small>{host}</small>
            </div>
          </div>
        )}
        <small>Illustrative preview · Local pages stay out of search.</small>
      </div>
      <label>
        Focus keyword
        <input
          name="focus"
          maxLength={120}
          placeholder="Optional phrase for this article"
          value={design.focus || ''}
          onChange={(e) => patch({ focus: e.target.value })}
        />
      </label>
      <section className="seo-audit" aria-label="Editorial checklist">
        <h3>Editorial checklist</h3>
        <ul>
          {phrase &&
            hint(
              onTopic,
              onTopic
                ? 'Your focus phrase appears in the copy.'
                : 'Check that the article clearly answers the topic. A natural synonym is fine.',
            )}
          {hint(
            !!copy.title && !duplicate,
            duplicate
              ? 'Title also used by “' + duplicate.title + '”. Clarify what makes this article different.'
              : copy.title
                ? 'No duplicate title found.'
                : 'Add an article title.',
          )}
          {hint(
            !taken && validSlug,
            taken
              ? 'Duplicate slug. Choose another URL for this article.'
              : validSlug
                ? 'Unique URL slug.'
                : 'Use lowercase letters, numbers and single hyphens.',
          )}
          {hint(
            !!copy.title && length(copy.title) <= 60,
            length(copy.title) +
              ' title characters. ' +
              (length(copy.title) > 60
                ? 'Lead with the topic in case the title is cut short.'
                : 'Keep the main idea near the start.'),
          )}
          {hint(
            !!copy.description && length(copy.description) <= 160,
            length(copy.description) +
              ' description characters. ' +
              (!copy.description
                ? 'Summarise what readers will learn.'
                : length(copy.description) > 160
                  ? 'Move essential details earlier to avoid clipping.'
                  : 'Search engines may adapt the snippet.'),
          )}
          {hint(
            !skip,
            skip
              ? !skip.text
                ? 'Remove or fill the empty heading.'
                : 'Heading level skipped at “' +
                  skip.text +
                  '”. Start with H2 and nest one level at a time.'
              : 'H1 · ' +
                  (body.headings.map((h) => 'H' + h.level).join(' · ') ||
                    'Title only. Use H2 when topics change.'),
          )}
          {hint(
            !missing.length,
            missing.length
              ? 'Add alternative text for ' + missing.join(', ') + '.'
              : 'No missing image descriptions.',
          )}
          {hint(
            !!internal,
            internal +
              ' internal · ' +
              external +
              ' external links.' +
              (!internal ? ' Link a related project or article if useful.' : ''),
          )}
          {hint(
            !repeated && !dense,
            repeated
              ? 'Remove the repeated paragraph beginning “' + repeated.slice(0, 35) + '…”.'
              : dense
                ? 'Consider splitting the sentence in “' + dense.slice(0, 35) + '…”.'
                : 'No repeated paragraphs or crowded sentences detected.',
          )}
        </ul>
      </section>
      {field('seo_title', 'SEO title', copy.autoTitle)}
      {field('seo_description', 'Meta description', copy.autoDescription)}
      <div className="seo-entry">
        {slug}
        {!!slugFor(d.title) && d.slug !== slugFor(d.title) && (
          <button className="s-link" onClick={() => change({ slug: slugFor(d.title) })}>
            Generate from title
          </button>
        )}
      </div>
      <label>
        Canonical URL
        <select
          name="canonicalId"
          value={design.canonicalId || ''}
          onChange={(e) => patch({ canonicalId: e.target.value || undefined })}
        >
          <option value="">Automatic · This article</option>
          {choices.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title}
            </option>
          ))}
          {design.canonicalId && !choices.some((a) => a.id === design.canonicalId) && (
            <option value={design.canonicalId}>Unavailable · Using this article</option>
          )}
        </select>
        <small className="seo-url">{canonical}</small>
        <small>Choose another published article only for equivalent content.</small>
      </label>
      <fieldset className="seo-projects">
        <legend>Relevant portfolio links</legend>
        {projects.map((p) => {
          const href = '/projects/' + p.slug;
          return (
            <label key={href} className="s-check">
              <input
                type="checkbox"
                checked={d.links.some((l) => l.href === href)}
                onChange={(e) =>
                  change({
                    links: e.target.checked
                      ? [...d.links, { href, label: p.name }]
                      : d.links.filter((l) => l.href !== href),
                  })
                }
              />
              {p.name}
            </label>
          );
        })}
      </fieldset>
      <h3>Social sharing</h3>
      {field('ogTitle', 'Sharing title', copy.title)}
      {field('ogDescription', 'Sharing description', copy.description)}
      {picker}
      {!social && current?.origin_key && (
        <label className="s-check">
          <input
            type="checkbox"
            checked={!!design.generatedCard}
            onChange={(e) => patch({ generatedCard: e.target.checked })}
          />
          Generate artwork from the sharing title
        </label>
      )}
      <label>
        Sharing image alternative text
        <input
          name="socialAlt"
          placeholder={social?.alt || title}
          value={design.socialAlt || ''}
          maxLength={240}
          onChange={(e) => patch({ socialAlt: e.target.value })}
        />
      </label>
      <small>
        Article and breadcrumb data follow your title, author, tags, project links and release dates. The
        focus keyword stays private.
      </small>
    </>
  );
}
