'use client';
import type { Media } from '@/lib/portfolio-admin/types';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Archive,
  ArchiveRestore,
  Check,
  ChevronDown,
  Copy,
  Eye,
  FileClock,
  GripVertical,
  Plus,
  Upload,
  Download,
} from 'lucide-react';
import {
  groups,
  withAppearance,
  usage,
  keys,
  active,
  blank,
  media,
  type Site,
  type Stored,
  type Row,
} from '@/lib/cms/model';
import { Modal, slugify } from '../client';
import { Fields, UploadFile, fileUrl, size, type Target, type Focus } from './Fields';
import { Preview, Diff } from './Compare';
import GitHubStatus from './GitHubStatus';
import './site.css';

type Revision = { version: number; created_at: string; action: string; sections: string[] };
type State = {
  version: number;
  updated_at: string;
  files: Stored[];
  history: Revision[];
  draft: Site;
  published: Site;
  downloads: { stream: string; value: number }[];
};
type Command = 'draft' | 'cancel' | 'restore' | 'publish' | 'reset';
type Review = { version?: number; snapshot: Site };
const endpoint = '/api/admin/site';
const date = (v: string) =>
  new Date(v).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }) + ' IST';
async function api<T>(data?: object, query = ''): Promise<T> {
  const file = data instanceof FormData;
  const res = await fetch(endpoint + query, {
    cache: 'no-store',
    method: data ? 'POST' : 'GET',
    headers: { 'x-portfolio-admin': '1', ...(!file && { 'Content-Type': 'application/json' }) },
    body: file ? data : data ? JSON.stringify(data) : undefined,
  });
  const body = await res.json();
  if (!res.ok) throw Error(body.error || 'Could not save this draft.');
  return body;
}
function exportJson(name: string, data: unknown) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = 'portfolio-' + name + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const title = (row: Row) => row.name || row.title || row.question || row.from || row.type || row.id;
// PostgreSQL JSONB can return fields in a different order from a new draft.
function changed(a: Row[], b: Row[]) {
  return (
    a.length !== b.length ||
    a.some((row, i) => Object.keys(row).some((field) => row[field] !== b[i][field]))
  );
}
function Board({ screen, data, journal }: { screen: string; data: State; journal: Media[] }) {
  const [site, render] = useState(data.draft),
    [live, publish] = useState(data.published),
    [files, library] = useState(data.files);
  const [history, log] = useState(data.history),
    [time, stamp] = useState(data.updated_at),
    [status, setStatus] = useState('Saved'),
    [error, fail] = useState(''),
    [busy, lock] = useState(false);
  const [upload, uploadTo] = useState<Target>(),
    [preview, show] = useState(false),
    [approval, confirmRelease] = useState(false),
    [revisions, inspect] = useState(false),
    [review, view] = useState<Review>(),
    [part, selectPart] = useState('');
  const [query, search] = useState(''),
    [filter, filterBy] = useState('All'),
    [focus, edit] = useState<Focus>(),
    [message, notify] = useState('');
  useEffect(() => {
    function locate() {
      const id = location.hash.slice(5);
      if (!id) return;
      const key = keys.find((k) => groups[k].screen === screen && data.draft[k].some((r) => r.id === id));
      if (key) {
        edit({ key, id });
        requestAnimationFrame(() =>
          document.getElementById('cms-' + id)?.scrollIntoView({ block: 'center' }),
        );
      }
    }
    locate();
    window.addEventListener('hashchange', locate);
    return () => window.removeEventListener('hashchange', locate);
  }, [screen, data]);
  const changes = useRef(site),
    saved = useRef(site),
    version = useRef(data.version),
    timer = useRef<number>(0),
    flight = useRef<Promise<boolean> | null>(null),
    drag = useRef<Focus | null>(null);
  const used = usage(site),
    liveUsage = usage(live);
  const fields = keys.filter((k) => groups[k].screen === screen);
  const diff = keys.filter((k) => changed(site[k], live[k]));
  function update(next: Site) {
    changes.current = next;
    render(next);
    setStatus('Unsaved');
    fail('');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), 1000);
  }
  function patch(key: string, id: string, field: string, value: string) {
    const s = changes.current;
    update({
      ...s,
      [key]: s[key].map((r) =>
        r.id !== id
          ? r
          : {
              ...r,
              [field]: value,
              ...(key === 'projects' && field === 'name' && (!r.slug || r.slug === slugify(r.name))
                ? { slug: slugify(value) }
                : {}),
            },
      ),
    });
  }
  async function write(operation: Command, content: Site, extra: object = {}) {
    setStatus('Saving…');
    try {
      const res = await api<{ version: number; updated_at: string; draft?: Site }>({
        operation,
        version: version.current,
        ...(operation === 'draft' ? { content } : {}),
        ...extra,
      });
      const previous = saved.current;
      const next = res.draft || content;
      if (version.current !== res.version) {
        const sections =
          operation === 'publish' ? diff : keys.filter((k) => changed(previous[k], next[k]));
        log((items) =>
          [
            { version: res.version, sections, created_at: res.updated_at, action: operation },
            ...items,
          ].slice(0, 150),
        );
        stamp(res.updated_at);
      }
      version.current = res.version;
      saved.current = next;
      if (operation !== 'draft') {
        render(next);
        changes.current = next;
        edit(undefined);
        if (operation === 'publish') publish(next);
      }
      setStatus(changes.current === saved.current ? 'Saved' : 'Unsaved');
      fail('');
      return true;
    } catch (e) {
      fail((e as Error).message);
      setStatus('Save failed');
      return false;
    }
  }
  async function flush(): Promise<boolean> {
    clearTimeout(timer.current);
    if (flight.current && !(await flight.current)) return false;
    if (saved.current === changes.current) return true;
    if (flight.current) return flush();
    const task = write('draft', changes.current);
    flight.current = task;
    const ok = await task;
    flight.current = null;
    return ok;
  }
  async function run(kind: Command | 'preview' | 'review', extra: object = {}) {
    if (busy) return;
    lock(true);
    try {
      if (kind !== 'cancel' && !(await flush())) return;
      if (kind === 'draft') {
        notify('Draft saved');
        return;
      }
      if (kind === 'preview' || kind === 'review') {
        await api({ operation: 'validate', version: version.current });
        if (kind === 'preview') show(true);
        else confirmRelease(true);
        return;
      }
      clearTimeout(timer.current);
      if (flight.current) await flight.current;
      if (await write(kind, changes.current, extra)) {
        view(undefined);
        inspect(false);
        confirmRelease(false);
        notify(
          kind === 'publish'
            ? 'Website updated'
            : kind === 'cancel'
              ? 'Changes discarded'
              : 'Restored to private draft',
        );
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (changes.current !== saved.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener('beforeunload', warn);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('beforeunload', warn);
    };
  }, []);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => notify(''), 3600);
    return () => clearTimeout(t);
  }, [message]);
  function move(key: string, from: number, to: number) {
    const rows = [...site[key]];
    if (from < 0 || to < 0 || to >= rows.length) return;
    rows.splice(to, 0, ...rows.splice(from, 1));
    update({ ...site, [key]: rows });
  }
  function customise(name: string) {
    const row = site.repoRules.find((r) => r.name.toLowerCase() === name.toLowerCase());
    if (row) {
      edit({ key: 'repoRules', id: row.id });
      requestAnimationFrame(() =>
        document.getElementById('cms-' + row.id)?.scrollIntoView({ block: 'center' }),
      );
      return;
    }
    const project = site.projects.find(
      (p) => p.github.toLowerCase().replace(/\/$/, '') === 'https://github.com/' + name.toLowerCase(),
    );
    add('repoRules', { name, project: project?.id || '', featured: project ? '1' : '0', hidden: '0' });
  }
  function add(key: string, copy?: Row) {
    const id = crypto.randomUUID();
    const row = { ...blank(key, id), ...copy, id, archived: '0' } as Row;
    if (key === 'projects') {
      row.name = copy ? 'Copy of ' + copy.name : '';
      row.slug = copy ? slugify(row.name) + '-' + id.slice(0, 5) : '';
      row.featured = '1';
      row.visible = '1';
      row.canonical = '';
      row.label = copy?.label || 'Project';
    }
    if (['blocks', 'story', 'skills', 'links', 'socials', 'faq', 'forms', 'redirects'].includes(key))
      row.visible = '1';
    if (key === 'blocks') {
      row.project = focus?.key === 'projects' ? focus.id : site.projects[0]?.id || '';
    }
    if (key === 'testimonials') {
      row.consent = '0';
      row.visible = '0';
    }
    const next = { ...site, [key]: [...site[key], row] };
    if (copy && key === 'projects')
      next.blocks = [
        ...site.blocks,
        ...site.blocks
          .filter((b) => b.project === copy.id)
          .map((b) => ({ ...b, id: crypto.randomUUID(), project: id })),
      ];
    update(next);
    edit({ key, id });
    search('');
    filterBy('All');
    requestAnimationFrame(() =>
      document.getElementById('cms-' + id)?.scrollIntoView({ block: 'center' }),
    );
  }
  async function attach(form: FormData) {
    if (!upload) return;
    const { key, id, field, type } = upload;
    const { file, duplicate } = await api<{ file: Stored; duplicate: boolean }>(form);
    library((old) => [file, ...old.filter((x) => x.id !== file.id)]);
    if (
      type !== 'any' &&
      !(type === 'document'
        ? file.kind !== 'video'
        : type === 'gallery'
          ? file.kind === 'image'
          : type === file.kind)
    )
      throw Error('Choose a compatible file.');
    const s = changes.current;
    const existing = s.media.find((m) => m.file === file.id);
    if (existing?.archived === '1')
      throw Error('This asset is archived. Restore it in Media Library first.');
    const m = existing || {
      ...blank('media', crypto.randomUUID()),
      name: file.name,
      file: file.id,
      folder: screen === 'resume' ? 'Résumés' : '',
    };
    const next: Site = { ...s, media: existing ? s.media : [m, ...s.media] };
    if (key === 'media' && id) {
      if (existing && existing.id !== id)
        throw Error('This file already exists. Select it from the library.');
      next.media = s.media.map((r) => (r.id === id ? { ...r, file: file.id, name: file.name } : r));
    } else if (key !== 'media') {
      next[key] = s[key].map((r) =>
        r.id === id
          ? {
              ...r,
              [field]:
                type === 'gallery' ? [...new Set([r[field], m.id].filter(Boolean))].join('\n') : m.id,
            }
          : r,
      );
    } else {
      edit({ key, id: m.id });
      filterBy('All');
      search('');
    }
    update(next);
    uploadTo(undefined);
    notify(duplicate ? 'Reused existing file' : 'Uploaded privately');
    await flush();
  }
  async function readVersion(v: number) {
    try {
      view({ version: v, snapshot: await api<Site>(undefined, '?revision=' + v) });
      selectPart('');
    } catch (e) {
      fail((e as Error).message);
    }
  }
  const inventory = site.media.map((m) => ({
    ...m,
    usage: [...(used.get(m.id) || [])],
    bytes: files.find((f) => f.id === m.file)?.bytes,
  }));
  const historyView = (
    <div className="cms-history">
      {history.map((item) => (
        <button key={item.version} onClick={() => readVersion(item.version)}>
          <FileClock size={18} />
          <span>
            <b>
              v{item.version} · {item.action}
            </b>
            <small>{item.sections.map((s) => groups[s]?.title || s).join(', ')}</small>
          </span>
          <time>{date(item.created_at)}</time>
        </button>
      ))}
    </div>
  );
  function assetButton(label: string, key = 'media', id = '', field = '', type = 'any') {
    return (
      <button className="cms-btn" onClick={() => uploadTo({ key, id, field, type })}>
        <Upload size={15} />
        {label}
      </button>
    );
  }
  const slug =
    focus?.key === 'projects' ? site.projects.find((p) => p.id === focus.id && active(p))?.slug : '';
  const resume = site.resume[0];
  return (
    <div className="cms">
      <div className="cms-bar">
        <div className="cms-status" aria-live="polite">
          <strong key={status}>
            {status === 'Saved' && <Check size={15} />} {status} · v{version.current}
          </strong>
          <small>{date(time)}</small>
        </div>
        <div className="cms-actions">
          <button
            className="cms-btn"
            onClick={() => inspect(true)}
            title="Revision history"
            aria-label="Revision history"
          >
            <FileClock size={17} />
          </button>
          <button disabled={busy} className="cms-btn" onClick={() => run('draft')}>
            Save Draft
          </button>
          <button disabled={busy} className="cms-btn" onClick={() => run('preview')}>
            <Eye size={16} />
            Preview Changes
          </button>
          <button
            disabled={busy || !diff.length}
            className="cms-btn accent"
            onClick={() => run('review')}
          >
            Publish Changes{diff.length ? ' · ' + diff.length : ''}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="cms-error">
          {error} <button onClick={() => exportJson('unsaved', site)}>Export edits</button>
        </p>
      )}
      {message && (
        <p role="status" className="cms-toast">
          {message}
        </p>
      )}
      {diff.length > 0 && (
        <div className="cms-pending">
          <span>Private changes · {diff.map((k) => groups[k].title).join(', ')}</span>
          <button
            disabled={busy}
            onClick={() =>
              confirm('Discard the complete website draft and return to the published version?') &&
              run('cancel')
            }
          >
            Cancel Changes
          </button>
        </div>
      )}
      <fieldset disabled={busy}>
        {screen === 'appearance' && (
          <div className="cms-pending">
            <p>
              Device preferences always take priority. Cursor and magnetic effects use a mouse only. Try ⌘
              K or Ctrl K inside the private preview.
            </p>
            <span>Drag sections or use the arrows. The hero and footer stay at the edges.</span>
            <button
              onClick={() =>
                confirm('Reset the theme, navigation and section layout in your draft?') && run('reset')
              }
            >
              Reset to Original Design
            </button>
          </div>
        )}
        {screen === 'contact' && (
          <p className="cms-hint">
            Phone and WhatsApp stay private until explicitly shown. A guided enquiry uses a public email
            destination and opens the visitor’s email app.
          </p>
        )}
        {screen === 'github' && <GitHubStatus site={site} save={flush} customise={customise} />}
        {screen === 'knowledge' && (
          <p className="cms-hint">
            Use public facts only. AI answers use published website content. Groq also requires the
            existing server configuration.
          </p>
        )}
        {['services', 'testimonials'].includes(screen) && (
          <p className="cms-hint">
            Enable a reviewed entry and its section under Website Appearance to show it publicly.
          </p>
        )}
        {screen === 'certificates' && (
          <p className="cms-hint">
            Visible certificates appear in the document archive once the Certificates section is enabled
            in <a href="/admin/appearance">Appearance</a>. Awards from{' '}
            <a href="/admin/experience">My Story</a> and additional achievements appear on About Me. Use
            Preview Changes before publishing.
          </p>
        )}
        {screen === 'skills' && (
          <p className="cms-hint">
            Each listed technology has a card on About Me. Entries with the same filter name are grouped.
            The first four featured groups also appear on the Ability Card.
          </p>
        )}
        {screen === 'resume' && (
          <section className="cms-card">
            <small>PUBLISHED DOWNLOAD</small>
            <h2>{live.resume[0].name}</h2>
            <p>
              Activating a new file requires publishing this draft. Previous PDFs stay in the library.
            </p>
            <div className="cms-actions">
              {assetButton('Upload PDF', 'resume', resume.id, 'file', 'pdf')}
              <a
                className="cms-btn"
                target="_blank"
                rel="noreferrer"
                href={media(site, resume.file) || '/api/admin/site/original'}
              >
                Preview PDF
              </a>
              <button className="cms-btn" onClick={() => patch('resume', resume.id, 'file', '')}>
                Use approved original
              </button>
            </div>
            <p>
              Recorded download clicks ·{' '}
              {['live', 'test']
                .map(
                  (mode) =>
                    mode +
                    ' ' +
                    (data.downloads || [])
                      .filter((d) => d.stream === mode)
                      .reduce((a, d) => a + Number(d.value), 0),
                )
                .join(' · ')}
              . Only consented analytics are counted.
            </p>
          </section>
        )}
        {screen === 'media' && (
          <section className="cms-card">
            <h2>Website assets</h2>
            <p>
              {files.length} unique files · {size(files.reduce((n, f) => n + f.bytes, 0))} stored.
              Replacements take effect after publication.
            </p>
            <div className="cms-actions">
              {assetButton('Upload asset')}
              <input
                type="search"
                placeholder="Search assets or folders"
                aria-label="Search website assets"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <select
                value={filter}
                aria-label="Filter assets"
                onChange={(e) => filterBy(e.target.value)}
              >
                {[
                  'All',
                  'Unused',
                  'Archived',
                  'image',
                  'pdf',
                  'video',
                  ...new Set(site.media.map((m) => m.folder).filter(Boolean)),
                ].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </div>
          </section>
        )}
        {screen === 'backup' && (
          <section className="cms-card">
            <h2>Website backup</h2>
            <p>
              Exports include website fields and media references only. Keep these files private.
              Restoring uses the original library files in this database.
            </p>
            <div className="cms-actions">
              <button className="cms-btn" onClick={() => exportJson('content', site)}>
                <Download size={16} />
                Content JSON
              </button>
              <button className="cms-btn" onClick={() => exportJson('media', inventory)}>
                Media inventory
              </button>
            </div>
            <label>
              Restore a website JSON file
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    if (file.size > 1600000) throw Error();
                    const input = JSON.parse(await file.text());
                    if (
                      !keys.every(
                        (k) =>
                          Array.isArray(input[k]) &&
                          input[k].every(
                            (r: Row) =>
                              r &&
                              typeof r.id === 'string' &&
                              Object.values(r).every((v) => typeof v === 'string'),
                          ),
                      )
                    )
                      throw Error();
                    selectPart('');
                    view({ snapshot: withAppearance(input) });
                  } catch {
                    fail('Choose a valid website content export.');
                  }
                }}
              />
            </label>
          </section>
        )}
        {(screen === 'history' || screen === 'backup') && historyView}
        {fields.map((k) => {
          const g = groups[k];
          const visible = site[k].filter(
            (r) =>
              k !== 'media' ||
              ([r.name, r.alt, r.folder].join(' ').toLowerCase().includes(query.trim().toLowerCase()) &&
                (filter === 'All' ||
                  (filter === 'Archived' && r.archived === '1') ||
                  (filter === 'Unused' && !used.has(r.id) && !liveUsage.has(r.id)) ||
                  r.folder === filter ||
                  filter === files.find((f) => f.id === r.file)?.kind)),
          );
          return (
            <section className="cms-card" key={k}>
              <div className="cms-topline">
                <h2>
                  {g.title} {!g.single && <small>{visible.length}</small>}
                </h2>
                {!g.single && !g.fixed && k !== 'media' && k !== 'repoRules' && (
                  <button className="cms-btn" onClick={() => add(k)}>
                    <Plus size={16} />
                    Add{' '}
                    {(
                      {
                        story: 'entry',
                        projects: 'project',
                        blocks: 'block',
                        skills: 'skill',
                        notes: 'chapter',
                        honours: 'achievement',
                        certificates: 'certificate',
                      } as Record<string, string>
                    )[k] || 'item'}
                  </button>
                )}
              </div>
              {!visible.length && (
                <p className="cms-empty">
                  {site[k].length ? 'No matching assets.' : 'No entries yet. Add one when you’re ready.'}
                </p>
              )}
              {visible.map((r) => {
                const i = site[k].indexOf(r),
                  expanded = g.single || (focus?.key === k && focus.id === r.id);
                const archived = r.archived === '1',
                  ordered =
                    !g.single &&
                    k !== 'media' &&
                    (!g.fixed || k === 'sections') &&
                    !(k === 'sections' && r.id === 'contact');
                const kind = k === 'media' ? files.find((f) => f.id === r.file) : undefined;
                return (
                  <div
                    className={'cms-entry ' + (expanded ? 'open' : '')}
                    key={r.id}
                    id={'cms-' + r.id}
                    onDragOver={(e) => {
                      if (ordered && drag.current?.key === k) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (ordered && drag.current?.key === k)
                        move(
                          k,
                          site[k].findIndex((a) => a.id === drag.current?.id),
                          i,
                        );
                      drag.current = null;
                    }}
                  >
                    {!g.single && (
                      <div className="cms-summary">
                        {ordered && (
                          <span
                            draggable
                            onDragStart={(e) => {
                              drag.current = { key: k, id: r.id };
                              e.dataTransfer.setData('text/plain', r.id);
                            }}
                            onDragEnd={() => (drag.current = null)}
                            title="Drag to reorder"
                          >
                            <GripVertical size={17} />
                          </span>
                        )}
                        {kind?.kind === 'image' && (
                          <img src={fileUrl(r.file) + '?w=240'} width={46} height={46} alt="" />
                        )}
                        <button
                          className="cms-title"
                          aria-expanded={expanded}
                          onClick={() => edit(expanded ? undefined : { key: k, id: r.id })}
                        >
                          <strong>
                            {k === 'sections' ? r.id : title(r) === r.id ? 'Untitled' : title(r)}
                          </strong>
                          <small>
                            {archived
                              ? 'Archived'
                              : r.visible === '0' || r.hidden === '1'
                                ? 'Hidden'
                                : r.visible === '1'
                                  ? 'Visible'
                                  : ''}{' '}
                            {(k === 'slides' || k === 'tours') &&
                              site.projects.find((p) => p.id === r.id.split('--')[0])?.name}
                            {k === 'slides' &&
                              ' · ' +
                                (Number.isInteger(Number(r.id.split('--')[1]))
                                  ? 'Step ' + (Number(r.id.split('--')[1]) + 1)
                                  : r.id.split('--')[1])}
                            {k === 'blocks' ? site.projects.find((p) => p.id === r.project)?.name : ''}{' '}
                            {kind && size(kind.bytes) + ' · ' + (used.get(r.id)?.size || 0) + ' uses'}
                          </small>
                        </button>
                        {ordered && (
                          <>
                            <button
                              className="cms-tool"
                              disabled={i === 0}
                              aria-label="Move up"
                              onClick={() => move(k, i, i - 1)}
                            >
                              <ArrowUp size={16} />
                            </button>
                            <button
                              className="cms-tool"
                              disabled={
                                i === site[k].length - 1 ||
                                (k === 'sections' && site[k][i + 1]?.id === 'contact')
                              }
                              aria-label="Move down"
                              onClick={() => move(k, i, i + 1)}
                            >
                              <ArrowDown size={16} />
                            </button>
                          </>
                        )}
                        <button
                          className="cms-tool"
                          aria-label={'Edit ' + title(r)}
                          onClick={() => edit(expanded ? undefined : { key: k, id: r.id })}
                        >
                          <ChevronDown size={18} />
                        </button>
                      </div>
                    )}
                    {expanded && (
                      <>
                        {kind && (
                          <div className="cms-actions">
                            <a
                              className="cms-btn"
                              href={fileUrl(r.file)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Preview asset
                            </a>
                            {assetButton('Replace everywhere', 'media', r.id, 'file', kind.kind)}
                            <small>{[...(used.get(r.id) || [])].join(' / ') || 'Unused in draft'}</small>
                          </div>
                        )}
                        <Fields
                          site={site}
                          group={k}
                          files={files}
                          row={r}
                          upload={uploadTo}
                          patch={(field, value) => patch(k, r.id, field, value)}
                        />
                        {!g.fixed && !g.single && (
                          <div className="cms-actions">
                            {k !== 'media' && k !== 'repoRules' && !archived && (
                              <button className="cms-btn" onClick={() => add(k, r)}>
                                <Copy size={15} />
                                Duplicate
                              </button>
                            )}
                            <button
                              className="cms-btn"
                              disabled={
                                !archived && k === 'media' && (used.has(r.id) || liveUsage.has(r.id))
                              }
                              onClick={() => {
                                if (archived || confirm('Archive this entry in your draft?'))
                                  patch(k, r.id, 'archived', archived ? '0' : '1');
                              }}
                            >
                              {archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
                              {archived ? 'Restore' : 'Archive'}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}
      </fieldset>
      {upload && (
        <UploadFile
          site={site}
          journal={journal}
          target={upload}
          onUpload={attach}
          close={() => uploadTo(undefined)}
        />
      )}
      {preview && (
        <Preview
          site={site}
          slug={
            slug ||
            (screen === 'github'
              ? '/github'
              : screen === 'about' || screen === 'skills'
                ? '/about'
                : screen === 'certificates'
                  ? '/certificates'
                  : '')
          }
          close={() => show(false)}
        />
      )}
      {revisions && !review && (
        <Modal title="Revision history" close={() => inspect(false)}>
          {historyView}
        </Modal>
      )}
      {approval && (
        <Modal title="Publish website changes?" wide close={() => confirmRelease(false)} busy={busy}>
          <div className="cms-review">
            <p>
              Compare the published website on the left with your complete draft on the right. This does
              not publish journal articles.
            </p>
            <Diff old={live} next={site} />
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="cms-btn accent" onClick={() => run('publish')}>
              Confirm publication
            </button>
          </div>
        </Modal>
      )}
      {review && (
        <Modal title="Restore into private draft" wide close={() => view(undefined)} busy={busy}>
          <div className="cms-review">
            <Diff old={site} next={review.snapshot} />
            {error && <p role="alert">{error}</p>}
            <div className="cms-actions">
              <select
                value={part}
                aria-label="Section to restore"
                onChange={(e) => selectPart(e.target.value)}
              >
                <option value="">Entire website</option>
                {keys.map((k) => (
                  <option value={k} key={k}>
                    {groups[k].title}
                  </option>
                ))}
              </select>
              <button
                className="cms-btn accent"
                disabled={busy}
                onClick={() =>
                  confirm('Replace the selected draft content? The published website stays unchanged.') &&
                  run('restore', {
                    section: part,
                    revision: review.version,
                    content: review.version ? undefined : review.snapshot,
                  })
                }
              >
                Restore draft
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
export default function WebsiteEditor({ screen, journal }: { screen: string; journal: Media[] }) {
  const [data, set] = useState<State>(),
    [error, fail] = useState('');
  useEffect(() => {
    let active = true;
    api<State>()
      .then((d) => {
        if (active) set(d);
      })
      .catch((e) => fail(e.message));
    return () => {
      active = false;
    };
  }, []);
  if (error) return <p role="alert">{error}</p>;
  if (!data)
    return (
      <div className="cms-skeleton" role="status">
        Loading content…
      </div>
    );
  return <Board screen={screen} data={data} journal={journal} />;
}
