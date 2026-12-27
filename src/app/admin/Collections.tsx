'use client';
import { useSearchParams } from 'next/navigation';
import { useState, useEffect, type DragEvent } from 'react';
import {
  Archive,
  BookOpen,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Ellipsis,
  Eye,
  FilePenLine,
  Files,
  FolderOpen,
  FolderPlus,
  ImagePlus,
  Images,
  LayoutGrid,
  List,
  PenLine,
  Plus,
  RotateCcw,
  Search,
  Tag as TagIcon,
  type LucideIcon,
} from 'lucide-react';
import { type Issue, type Media, imagePath } from '@/lib/portfolio-admin/types';
import { Cover } from '@/components/journal/Cover';
import { usePortfolioAdmin } from './state';
import { active, date, timestamp } from './client';

function Book({ a }: { a: Issue }) {
  const { data } = usePortfolioAdmin();
  const art =
    imagePath(data.media.find((m) => m.id === a.cover_id)) ||
    { forest: '/studies/journal-small.webp', ink: '/journal/quantum.svg', clay: '/journal/workflow.svg' }[
      a.theme
    ];
  const category = data.categories.find((c) => c.id === a.category_id)!.name;
  return (
    <span className="issue-button" data-theme-cover={a.theme} aria-hidden="true">
      <span className="issue-place">
        <span className="issue-stack">
          <Cover
            article={{
              ...a,
              author: a.author_name,
              category,
              volume: String(a.volume).padStart(2, '0'),
              readingMinutes: a.reading_minutes,
              status: a.status === 'published' ? 'published' : 'draft',
              tags: [],
              links: [],
              content: [],
              publishedAt: null,
              updatedAt: null,
              seo: { title: '', description: '', socialImage: '' },
              cover: {
                theme: a.theme,
                design: a.design,
                emphasis: a.title.split(' ').at(-1)!,
                alt: '',
                image: art,
                custom: ![
                  '/studies/journal-small.webp',
                  '/journal/quantum.svg',
                  '/journal/workflow.svg',
                ].includes(art),
              },
            }}
          />
        </span>
      </span>
    </span>
  );
}
function Badge({ a }: { a: Issue }) {
  return (
    <span
      className="s-status"
      data-state={a.status}
      title={a.status === 'scheduled' && a.scheduled_at ? timestamp(a.scheduled_at) : a.status}
    >
      {a.status}
      {a.edition_saved_at && a.updated_at !== a.edition_saved_at ? ' · Edited' : ''}
    </span>
  );
}
export function Activity({ limit = 50 }: { limit?: number }) {
  const { data } = usePortfolioAdmin();
  return (
    <ol className="s-activity">
      {data.activity.slice(0, limit).map((event, i) => {
        const Icon =
          (
            {
              articles: FilePenLine,
              media_assets: Images,
              categories: FolderOpen,
              tags: TagIcon,
            } as Record<string, LucideIcon>
          )[event.entity] || CheckCircle2;
        return (
          <li key={i}>
            <i className="s-mark">
              <Icon />
            </i>
            <div>
              {event.action} <strong>{event.label}</strong>
              <small>{timestamp(event.created_at)}</small>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
function Counter({ value }: { value: number }) {
  const [count, show] = useState(value);
  useEffect(() => {
    if (!value || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = performance.now();
    let id = requestAnimationFrame(frame);
    function frame(now: number) {
      const t = Math.max(0, Math.min((now - start) / 540, 1));
      show(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) id = requestAnimationFrame(frame);
    }
    return () => cancelAnimationFrame(id);
  }, [value]);
  return (
    <strong>
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">{value}</span>
    </strong>
  );
}
function Entries({ list, grid }: { list: Issue[]; grid: boolean }) {
  const { data, open } = usePortfolioAdmin();
  function actions(a: Issue) {
    return (
      <div className="s-row pa-ops">
        {a.status !== 'archived' && (
          <button
            className={grid ? 's-btn' : 's-icon'}
            aria-label={'Edit ' + a.title}
            title="Edit"
            onClick={() => open({ kind: 'edit', article: a })}
          >
            <PenLine />
            {grid && 'Edit'}
          </button>
        )}
        {a.status !== 'archived' && (
          <a
            href={'/articles/' + a.slug}
            className={grid ? 's-btn' : 's-icon'}
            aria-label={'Preview ' + a.title}
            title="Preview"
          >
            <Eye />
            {grid && 'Preview'}
          </a>
        )}
        <button
          className="s-icon"
          aria-label={'Actions for ' + a.title}
          title="More actions"
          onClick={() => open({ kind: 'options', article: a })}
        >
          <Ellipsis />
        </button>
      </div>
    );
  }
  const category = (a: Issue) => data.categories.find((c) => c.id === a.category_id)?.name;
  const updated = (a: Issue) => (
    <time dateTime={a.updated_at} title={timestamp(a.updated_at)}>
      Edited {date(a.updated_at)}
    </time>
  );
  const options = (a: Issue) => open({ kind: 'options', article: a });
  if (grid)
    return (
      <div className="s-grid pa-journal">
        {list.map((a) => (
          <article key={a.id} className="s-box pa-issue">
            <div className="pa-artwork" data-print={a.theme}>
              <Book a={a} />
              <button className="pa-open" aria-label={'Open ' + a.title} onClick={() => options(a)} />
            </div>
            <div className="pa-detail">
              <div className="s-between">
                <small>{category(a)}</small>
                <Badge a={a} />
              </div>
              <h3>{a.title}</h3>
              <small>
                {updated(a)} · {a.reading_minutes} min read
              </small>
            </div>
            {actions(a)}
          </article>
        ))}
      </div>
    );
  return (
    <div className="s-box pa-table">
      <table aria-label="Journal articles" role="table">
        <thead role="rowgroup">
          <tr role="row">
            {['Article', 'Category', 'Status', 'Last edited', 'Actions'].map((t) => (
              <th key={t} role="columnheader" scope="col">
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {list.map((a) => (
            <tr key={a.id} role="row">
              <th role="rowheader" scope="row">
                <button className="s-row" onClick={() => options(a)}>
                  <Book a={a} />
                  <span>
                    <b>{a.title}</b>
                    <small>
                      {a.author_name} · {a.reading_minutes} min read
                    </small>
                  </span>
                </button>
              </th>
              <td role="cell">{category(a)}</td>
              <td role="cell">
                <Badge a={a} />
              </td>
              <td role="cell">{updated(a)}</td>
              <td role="cell">{actions(a)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Empty({ images = false, reset }: { images?: boolean; reset?: () => void }) {
  const Icon = images ? Images : BookOpen;
  return (
    <div className="pa-empty s-box">
      <i className="s-mark">
        <Icon />
      </i>
      <h2 role="status">
        {reset ? 'No matching ' + (images ? 'images' : 'articles') : 'No drafts in progress'}
      </h2>
      {reset ? (
        <button className="s-btn" onClick={reset}>
          Clear filters
        </button>
      ) : (
        <p>Create a draft to start writing.</p>
      )}
    </div>
  );
}
export function Overview() {
  const { data, open } = usePortfolioAdmin();
  const [grid, set] = useState(true);
  const drafts = data.articles.filter((a) => a.status === 'draft');
  const stats: [string, number, LucideIcon, string, string][] = [
    ['Total articles', data.articles.length, Files, 'articles', 'All volumes'],
    [
      'Published',
      data.articles.filter((a) => a.status === 'published').length,
      CheckCircle2,
      'articles?status=published',
      'Public journal',
    ],
    ['Drafts', drafts.length, FilePenLine, 'drafts', 'In progress'],
    ['Categories', data.categories.filter(active).length, FolderOpen, 'categories', 'Active subjects'],
    ['Media assets', data.media.filter(active).length, Images, 'media', 'Active images'],
  ];
  return (
    <>
      <div className="s-stats">
        {stats.map(([name, value, Icon, path, context]) => (
          <a href={'/admin/' + path} key={name} className="s-box">
            <i className="s-mark">
              <Icon />
            </i>
            <span>{name}</span>
            <Counter value={value} />
            <small>{context}</small>
            <ArrowUpRight />
          </a>
        ))}
      </div>
      <section>
        <div className="s-between pa-section">
          <h2>Continue creating.</h2>
          <div className="s-row">
            <a href="/admin/drafts" className="s-link">
              All drafts <ArrowRight />
            </a>
            <Views grid={grid} set={set} label="Magazine grid" />
          </div>
        </div>
        {drafts.length ? (
          <Entries list={drafts.slice(0, 3).sort((a, b) => a.volume - b.volume)} grid={grid} />
        ) : (
          <Empty />
        )}
      </section>
      <div className="s-overview">
        <section className="s-box">
          <div className="s-between">
            <h2>Recent activity</h2>
            <button className="s-link" onClick={() => open({ kind: 'activity' })}>
              View all <ArrowRight />
            </button>
          </div>
          {data.activity.length ? <Activity limit={4} /> : <p>Your next edit will appear here.</p>}
        </section>
        <section className="s-box s-actions">
          <h2>Quick actions</h2>
          <button onClick={() => open({ kind: 'new' })}>
            <FilePenLine />
            Create draft
            <Plus />
          </button>
          <button onClick={() => open({ kind: 'upload' })}>
            <ImagePlus />
            Upload image
            <Plus />
          </button>
          <button onClick={() => open({ kind: 'category' })}>
            <FolderPlus />
            Add category
            <Plus />
          </button>
          <a href="/articles">
            <Eye />
            Preview journal
            <ArrowUpRight />
          </a>
        </section>
      </div>
      {data.articles.length > 0 && (
        <section>
          <div className="s-between pa-section">
            <h2>Recently modified</h2>
            <a className="s-link" href="/admin/articles">
              All articles <ArrowRight />
            </a>
          </div>
          <Entries grid={false} list={data.articles.slice(0, 5)} />
        </section>
      )}
    </>
  );
}
function Views({ grid, set, label }: { grid: boolean; set: (value: boolean) => void; label: string }) {
  return (
    <div className="s-views">
      <button aria-label="List view" className="s-icon" aria-pressed={!grid} onClick={() => set(false)}>
        <List />
      </button>
      <button aria-label={label} className="s-icon" aria-pressed={grid} onClick={() => set(true)}>
        <LayoutGrid />
      </button>
    </div>
  );
}
function SearchBar({
  value,
  change,
  label,
}: {
  value: string;
  change: (q: string) => void;
  label: string;
}) {
  return (
    <label className="s-search">
      <Search />
      <input
        type="search"
        placeholder={label}
        aria-label={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
export function Articles({ drafts }: { drafts: boolean }) {
  const { data } = usePortfolioAdmin();
  const [grid, set] = useState(drafts),
    [query, search] = useState(''),
    [category, filter] = useState(''),
    [sort, order] = useState('recent'),
    [page, go] = useState(0);
  const params = useSearchParams();
  const [status, select] = useState(
    drafts ? 'draft' : params.get('status') === 'published' ? 'published' : '',
  );
  const categoryName = (a: Issue) => data.categories.find((c) => c.id === a.category_id)?.name;
  const list = data.articles.filter(
    (a) =>
      (!category || a.category_id === category) &&
      (!status || a.status === status) &&
      [
        a.title,
        a.slug,
        a.subtitle,
        a.description,
        data.settings.author_name,
        categoryName(a),
        ...a.article_tags.map((t) => data.tags.find((tag) => tag.id === t.tag_id)?.name),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  if (sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === 'volume') list.sort((a, b) => a.volume - b.volume);
  const size = 9;
  return (
    <>
      <div className="s-tools">
        <SearchBar
          label="Search articles"
          value={query}
          change={(v) => {
            search(v);
            go(0);
          }}
        />
        <select
          aria-label="Category filter"
          value={category}
          onChange={(e) => {
            filter(e.target.value);
            go(0);
          }}
        >
          <option value="">All categories</option>
          {data.categories.filter(active).map((c) => (
            <option value={c.id} key={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {!drafts && (
          <select
            aria-label="Status filter"
            value={status}
            onChange={(e) => {
              select(e.target.value);
              go(0);
            }}
          >
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="scheduled">Scheduled</option>
            <option value="archived">Archived</option>
          </select>
        )}
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => {
            order(e.target.value);
            go(0);
          }}
        >
          <option value="recent">Last modified</option>
          <option value="title">Title A–Z</option>
          <option value="volume">Volume</option>
        </select>
        <Views grid={grid} set={set} label="Magazine grid" />
      </div>
      {list.length ? (
        <Entries list={list.slice(page * size, (page + 1) * size)} grid={grid} />
      ) : (
        <Empty
          reset={
            query || category || (!drafts && status)
              ? () => {
                  search('');
                  filter('');
                  select(drafts ? 'draft' : '');
                  go(0);
                }
              : undefined
          }
        />
      )}
      <div className="s-between s-pages">
        <p role="status">
          {list.length
            ? list.length + ' article' + (list.length === 1 ? '' : 's')
            : 'No matching articles.'}
        </p>
        {list.length > size && (
          <div className="s-row">
            <button disabled={!page} className="s-btn" onClick={() => go(page - 1)}>
              Previous
            </button>
            <span>
              {page + 1} / {Math.ceil(list.length / size)}
            </span>
            <button
              disabled={(page + 1) * size >= list.length}
              className="s-btn"
              onClick={() => go(page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </>
  );
}

export function Categories() {
  const { data, open } = usePortfolioAdmin();
  return (
    <div className="s-stack">
      {(['categories', 'tags'] as const).map((table) => {
        const isTag = table === 'tags';
        return (
          <section key={table} className={'s-box pa-' + table}>
            <div className="s-between">
              <h2>
                {isTag ? <TagIcon /> : <FolderOpen />}
                {isTag ? 'Tags' : 'Categories'} <small>{data[table].length}</small>
              </h2>
              {isTag && (
                <button className="s-btn" onClick={() => open({ kind: 'tag' })}>
                  <Plus /> New tag
                </button>
              )}
            </div>
            <div className="pa-taxonomy">
              {!data[table].length && <p>No {table} yet.</p>}
              {data[table].map((c) => {
                const usage = data.articles.filter((a) =>
                  isTag ? a.article_tags.some((x) => x.tag_id === c.id) : a.category_id === c.id,
                ).length;
                const locked = !!usage || data.settings.default_category === c.id;
                return (
                  <div key={c.id} className="s-tax">
                    {'accent' in c ? (
                      <i style={{ color: c.accent }}>
                        <FolderOpen />
                      </i>
                    ) : (
                      <TagIcon />
                    )}
                    <div>
                      <b>{c.name}</b>
                      {!active(c) && ' · Archived'}
                      {'slug' in c && (
                        <small>
                          /{c.slug}
                          {c.description && ' · ' + c.description}
                        </small>
                      )}
                    </div>
                    <small>
                      {usage} {usage === 1 ? 'article' : 'articles'}
                      {c.id === data.settings.default_category && ' · Default'}
                    </small>
                    <div className="s-row">
                      {active(c) && (
                        <button
                          className="s-icon"
                          aria-label={'Edit ' + c.name}
                          onClick={() =>
                            open('slug' in c ? { kind: 'category', category: c } : { kind: 'tag', tag: c })
                          }
                        >
                          <PenLine />
                        </button>
                      )}
                      <button
                        className="s-icon"
                        disabled={locked}
                        title={locked ? 'In use' : active(c) ? 'Archive' : 'Restore'}
                        aria-label={(active(c) ? 'Archive ' : 'Restore ') + c.name}
                        onClick={() =>
                          open({ kind: 'confirm', table, id: c.id, label: c.name, archive: active(c) })
                        }
                      >
                        {active(c) ? <Archive /> : <RotateCcw />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
export function fileBody(file: File, id?: string) {
  const form = new FormData();
  form.append('file', file);
  if (id) form.append('id', id);
  return form;
}
export const fileTypes = 'image/png,image/webp,image/avif,image/jpeg';
export function Library() {
  const { data, open, save, busy } = usePortfolioAdmin();
  const [grid, set] = useState(true),
    [query, search] = useState(''),
    [state, filter] = useState('active'),
    [drag, over] = useState(false);
  const list = data.media.filter(
    (m) =>
      (state === 'all' || (state === 'active') === active(m)) &&
      [m.filename, m.alt, m.caption].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );
  function drop(e: DragEvent) {
    e.preventDefault();
    over(false);
    if (!busy && e.dataTransfer.files[0]) save(fileBody(e.dataTransfer.files[0]));
  }
  return (
    <>
      <button
        className="s-drop"
        data-over={drag}
        disabled={busy}
        onDragOver={(e) => {
          e.preventDefault();
          over(true);
        }}
        onDragLeave={() => over(false)}
        onDrop={drop}
        onClick={() => open({ kind: 'upload' })}
      >
        <ImagePlus />
        <b>{busy ? 'Saving image…' : drag ? 'Release to upload' : 'Drop an image or choose a file'}</b>
        <small>Private storage · JPEG, PNG, WebP or AVIF · Up to {data.uploadMB ?? 8} MB</small>
      </button>
      <div className="s-tools">
        <SearchBar label="Search images" value={query} change={search} />
        <select aria-label="Image filter" value={state} onChange={(e) => filter(e.target.value)}>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
          <option value="all">All images</option>
        </select>
        <Views grid={grid} set={set} label="Image grid" />
      </div>
      <div className={grid ? 's-grid s-media' : 's-list s-box'}>
        {list.map((m: Media) => (
          <button
            key={m.id}
            className={grid ? 's-box s-asset' : 's-asset'}
            onClick={() => open({ kind: 'media', asset: m })}
          >
            <img src={imagePath(m)} alt={m.alt} loading="lazy" />
            <span>
              <b>{m.filename}</b>
              <small>
                {m.width} × {m.height} · {(m.bytes / 1024).toFixed(1)} KB
              </small>
            </span>
            <small>{!active(m) ? 'Archived' : m.public_path ? 'Public asset' : 'Private'}</small>
          </button>
        ))}
      </div>
      {!list.length && (
        <Empty
          images
          reset={() => {
            search('');
            filter('all');
          }}
        />
      )}
    </>
  );
}
