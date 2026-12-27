'use client';
import { useEffect, useState } from 'react';
import { Check, ImagePlus, Search, Upload, ArrowUpRight, Undo2 } from 'lucide-react';
import type { AdminData, Media, Theme } from '@/lib/portfolio-admin/types';
import { imagePath } from '@/lib/portfolio-admin/types';
import { type Draft, type Snapshot, openDraft, paragraphs } from '@/lib/journal/document';
import { active, timestamp } from '../client';
import { SeoPanel, type SeoContext } from './SeoPanel';
import { palettes } from '@/lib/journal/seo';
import { fileTypes } from '../Collections';

export type Target = 'inline' | 'social' | 'cover';
export type Section = 'Details' | 'Cover' | 'SEO';
type Props = {
  data: AdminData;
  media: Media[];
  d: Draft;
  section: Section;
  currentId?: string;
  seoContext: SeoContext;
  change: (v: Partial<Draft>) => void;
  choose: (target: Target) => void;
};
export function SettingsPanel({ data, media, d, section, change, choose, seoContext, currentId }: Props) {
  const design = d.design;
  const style = (patch: Draft['design']) => change({ design: { ...design, ...patch } });
  const text = (
    name: 'slug' | 'author_name' | 'description',
    label: string,
    max: number,
    multi = false,
  ) => {
    const field = {
      name,
      value: d[name],
      maxLength: max,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        change({ [name]: e.target.value }),
    };
    return (
      <label>
        <span>
          {label}
          <small>
            {d[name].length} / {max}
          </small>
        </span>
        {multi ? <textarea rows={4} {...field} /> : <input {...field} />}
      </label>
    );
  };
  const url = text('slug', 'URL slug', 100);
  const art = media.find((m) => m.id === d.cover_id);
  const social = media.find((m) => m.id === d.social_id);
  function image(target: 'social' | 'cover', asset?: Media) {
    return (
      <div className="wr-picker">
        <button onClick={() => choose(target)}>
          {asset ? <img src={imagePath(asset)} alt="" /> : <ImagePlus />}
          <span>
            {asset ? asset.filename : target === 'cover' ? 'Choose cover image' : 'Choose sharing image'}
          </span>
        </button>
        {asset && (
          <button
            onClick={() =>
              change(
                target === 'cover'
                  ? { cover_id: null }
                  : { social_id: null, design: { ...d.design, socialAlt: undefined } },
              )
            }
          >
            Remove
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="s-fields wr-options">
      {section === 'Details' ? (
        <>
          <label>
            Category
            <select
              name="category_id"
              value={d.category_id}
              onChange={(e) => change({ category_id: e.target.value })}
            >
              {!d.category_id && <option value="">Select a category</option>}
              {data.categories.filter(active).map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {text('author_name', 'Author', 80)}
          {url}
          {text('description', 'Introduction', 600, true)}
          <label className="s-check">
            <input
              type="checkbox"
              checked={d.featured}
              onChange={() => change({ featured: !d.featured })}
            />
            Feature on the magazine shelf
          </label>
          <fieldset>
            <legend>Tags</legend>
            <div className="wr-chips">
              {data.tags.filter(active).map((t) => {
                const selected = d.tags.includes(t.id);
                return (
                  <button
                    key={t.id}
                    aria-pressed={selected}
                    onClick={() =>
                      change({ tags: selected ? d.tags.filter((id) => id !== t.id) : [...d.tags, t.id] })
                    }
                  >
                    {selected && <Check />}
                    {t.name}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </>
      ) : section === 'Cover' ? (
        <>
          <fieldset>
            <legend>Magazine template</legend>
            <div className="wr-palettes">
              {(Object.keys(palettes) as Theme[]).map((theme) => (
                <button
                  key={theme}
                  style={{ background: palettes[theme][0], color: palettes[theme][1] }}
                  aria-pressed={d.theme === theme}
                  onClick={() =>
                    change({
                      theme,
                      cover_id: null,
                      design: { ...design, background: undefined, accent: undefined, alt: '' },
                    })
                  }
                >
                  {theme}
                  {d.theme === theme && <Check />}
                </button>
              ))}
            </div>
          </fieldset>
          {image('cover', art)}
          <label>
            Alternative text
            <input
              maxLength={240}
              value={design.alt || ''}
              placeholder={art?.alt || 'Describe the cover artwork'}
              onChange={(e) => style({ alt: e.target.value })}
            />
          </label>
          <label>
            Cover title
            <input
              maxLength={110}
              placeholder={d.title || 'Use article title'}
              value={design.title || ''}
              onChange={(e) => style({ title: e.target.value })}
            />
          </label>
          <label>
            Cover subtitle
            <textarea
              rows={2}
              maxLength={200}
              placeholder={d.subtitle || 'Use article subtitle'}
              value={design.subtitle || ''}
              onChange={(e) => style({ subtitle: e.target.value })}
            />
          </label>
          <div className="wr-pair">
            {(['background', 'accent'] as const).map((k, i) => (
              <label key={k}>
                {i ? 'Accent' : 'Background'}
                <input
                  type="color"
                  value={design[k] || palettes[d.theme][i]}
                  onChange={(e) => style({ [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <div className="wr-pair">
            <label>
              Typography
              <select
                value={design.font || 'template'}
                onChange={(e) => style({ font: e.target.value as typeof design.font })}
              >
                <option value="template">Original</option>
                <option value="serif">Serif</option>
                <option value="sans">Onest</option>
              </select>
            </label>
            <label>
              Alignment
              <select
                value={design.align || 'left'}
                onChange={(e) => style({ align: e.target.value as typeof design.align })}
              >
                <option value="left">Left</option>
                <option value="center">Centre</option>
                <option value="right">Right</option>
              </select>
            </label>
          </div>
        </>
      ) : (
        <SeoPanel
          data={data}
          d={d}
          change={change}
          context={seoContext}
          currentId={currentId}
          social={social}
          cover={art}
          picker={image('social', social)}
          slug={url}
        />
      )}
    </div>
  );
}
export function LibraryPicker({
  maxMB,
  media,
  choose,
  upload,
  busy,
}: {
  media: Media[];
  choose: (m: Media) => void;
  maxMB: number;
  upload: (files: File[]) => void;
  busy: boolean;
}) {
  const [search, set] = useState('');
  const matches = media.filter(
    (m) => active(m) && (m.filename + ' ' + m.alt).toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <div className="s-fields">
      <label className="s-btn wr-file">
        <Upload />
        Upload image
        <input
          type="file"
          aria-label="Upload image"
          accept={fileTypes}
          disabled={busy}
          onChange={(e) => {
            if (e.target.files?.length) upload(Array.from(e.target.files));
          }}
        />
      </label>
      <label className="s-search">
        <Search />
        <input
          aria-label="Search media"
          value={search}
          type="search"
          placeholder="Search images"
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="wr-library">
        {matches.map((m) => (
          <button key={m.id} disabled={busy} onClick={() => choose(m)}>
            <img src={imagePath(m)} alt={m.alt} />
            {m.filename}
          </button>
        ))}
      </div>
      {!matches.length && <p>No matching images.</p>}
      <small>JPEG, PNG, WebP or AVIF · {maxMB} MB maximum per image</small>
    </div>
  );
}
type Revision = { id: number; created_at: string; snapshot: Snapshot };
export function HistoryPanel({
  id,
  data,
  restore,
}: {
  id: string;
  data: AdminData;
  restore: (draft: Draft) => void;
}) {
  const [versions, set] = useState<Revision[]>([]),
    [chosen, select] = useState<Revision>(),
    [error, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/admin?article=' + id, { cache: 'no-store', signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        set(await r.json());
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [id]);
  if (error) return <p role="alert">Unable to load revisions. Check your session.</p>;
  if (chosen) {
    const draft = openDraft(data, chosen.snapshot);
    return (
      <div className="s-fields">
        <button className="s-link" onClick={() => select(undefined)}>
          ← All revisions
        </button>
        <h2>{draft.title}</h2>
        <small>{timestamp(chosen.created_at)}</small>
        <p className="wr-history-copy">
          {draft.subtitle} {paragraphs(draft.body).join(' ')}
        </p>
        <p>
          Restore as a private revision. This replaces the working draft and keeps the published edition
          unchanged.
        </p>
        <button className="s-btn s-solid" onClick={() => restore(draft)}>
          <Undo2 />
          Restore revision
        </button>
      </div>
    );
  }
  return (
    <div className="s-actions">
      {!versions.length ? (
        <p>Loading revisions…</p>
      ) : (
        versions.map((v) => (
          <button key={v.id} onClick={() => select(v)}>
            <span>
              {v.snapshot.title}
              <small>
                Revision {v.id} · {timestamp(v.created_at)} · {v.snapshot.status}
              </small>
            </span>
            <ArrowUpRight />
          </button>
        ))
      )}
    </div>
  );
}
