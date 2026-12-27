'use client';
import { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/core';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCheck,
  ChevronDown,
  Columns2,
  Eye,
  FilePenLine,
  History,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  NotebookPen,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import { Cover } from '@/components/journal/Cover';
import { OpeningSpread } from '@/components/journal/OpeningSpread';
import { Essay } from '@/components/journal/Manuscript';
import type { AdminData, Media } from '@/lib/portfolio-admin/types';
import { manuscript, measure, proofArticle, validUrl, type Snapshot } from '@/lib/journal/document';
import { Modal, timestamp } from '../client';
import { QualityPanel } from './QualityPanel';
import { Composer } from './Composer';
import { HistoryPanel, LibraryPicker, SettingsPanel, type Section, type Target } from './Panels';
import { useDraft, type Intent } from './useDraft';
import '@/components/journal/reading.css';
import './writer.css';

const labels = {
  publish: 'Publish now',
  schedule: 'Schedule publication',
  unpublish: 'Unpublish',
  archive: 'Archive article',
};
type Decision = Exclude<Intent, 'save'>;
type Dialog = 'library' | 'link' | 'history' | 'workflow' | Decision;
type Mode = 'Write' | 'Split' | 'Preview';
const displayModes = [
  ['Write', FilePenLine],
  ['Split', Columns2],
  ['Preview', Eye],
] as const;
const help = {
  publish:
    'Make the current version visible to signed-out visitors on this Mac. This replaces any queued release.',
  schedule:
    'This version will go live at the selected Indian Standard Time. Later edits stay private until you publish or schedule again.',
  unpublish: 'Withdraw the live edition and cancel any scheduled publication. Keep your working draft.',
  archive:
    'Remove this article from the local journal and cancel any schedule. You can restore it from All Articles.',
};
export function Writer({
  data,
  seoContext,
  original,
  duplicate,
  history,
  qualityMode,
  previewMode,
  automation,
}: {
  qualityMode: boolean;
  previewMode: boolean;
  automation: { id: string; decision: string; approved_revision: string | null } | null;
  data: AdminData;
  seoContext: import('./SeoPanel').SeoContext;
  original?: Snapshot;
  duplicate: boolean;
  history: boolean;
}) {
  const {
    draft: d,
    record,
    change,
    dirty,
    busy,
    error,
    message,
    conflict,
    save,
    fork,
  } = useDraft(data, original, duplicate);
  const [media, setMedia] = useState(data.media),
    [mode, setMode] = useState<Mode>(previewMode ? 'Preview' : 'Write'),
    [panel, setPanel] = useState<Section | 'Quality' | undefined>(qualityMode ? 'Quality' : undefined);
  const [mobile, phone] = useState(false),
    [dark, theme] = useState(data.settings.appearance === 'dark'),
    [previewDark, previewTheme] = useState(false),
    [focus, concentrate] = useState(false);
  const [dialog, show] = useState<Dialog | undefined>(history && original ? 'history' : undefined),
    [target, aim] = useState<Target>('inline'),
    [link, url] = useState(''),
    [date, time] = useState('');
  const [, tick] = useState(0);
  const [uploading, uploadState] = useState(false),
    [warning, warn] = useState(''),
    [drag, hover] = useState(false);
  const ref = useRef<Editor | null>(null);
  useEffect(() => {
    try {
      const appearance = sessionStorage.getItem('portfolio-admin:appearance');
      if (appearance) theme(appearance === 'dark');
    } catch {}
  }, []);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !dialog && !e.defaultPrevented) {
        concentrate(false);
        setPanel(undefined);
      }
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [dialog]);
  const cover = panel === 'Cover',
    preview = mode !== 'Write' && !cover;
  const { words, minutes } = measure(d.body, d.description);
  const volume = record?.volume || Math.max(3, ...data.articles.map((a) => a.volume)) + 1;
  const proof = proofArticle(d, data, media, volume);
  const blocked = busy || uploading || conflict;
  const queued = record?.scheduled_at && Date.parse(record.scheduled_at) > Date.now();
  useEffect(() => {
    if (!queued || !record?.scheduled_at) return;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      const rest = Date.parse(record.scheduled_at!) - Date.now();
      if (rest > 0) timer = setTimeout(check, Math.min(rest, 2147483647));
      else tick((n) => n + 1);
    };
    check();
    return () => clearTimeout(timer);
  }, [queued, record?.scheduled_at]);
  const needsReview =
    automation &&
    (automation.decision !== 'approved' || dirty || record?.updated_at !== automation.approved_revision);
  const released = record?.status === 'published' || record?.status === 'scheduled';
  const privateChanges = released && (dirty || record?.edition_saved_at !== record?.updated_at);
  const status = queued ? 'Scheduled' : released ? 'Published' : 'Draft';
  function modal(which?: Dialog) {
    warn('');
    show(which);
  }
  function section(next?: Section | 'Quality') {
    setPanel(next);
    setMode('Write');
    concentrate(false);
  }
  function insert(m: Media, destination: Target) {
    if (destination === 'inline')
      ref.current
        ?.chain()
        .focus()
        .insertContent([
          { type: 'picture', attrs: { id: m.id, alt: m.alt, caption: m.caption } },
          { type: 'paragraph' },
        ])
        .run();
    else if (destination === 'cover') change({ cover_id: m.id, design: { ...d.design, alt: m.alt } });
    else change({ social_id: m.id, design: { ...d.design, socialAlt: undefined } });
  }
  async function upload(files: File[], destination: Target) {
    if (uploading) return;
    warn('');
    uploadState(true);
    try {
      for (const file of files) {
        const maxMB = data.uploadMB ?? 8;
        if (file.size > maxMB * 1024 * 1024) throw Error(`Choose an image up to ${maxMB} MB.`);
        const form = new FormData();
        form.set('file', file);
        const response = await fetch('/api/admin', {
          method: 'POST',
          headers: { 'X-Portfolio-Admin': '1' },
          body: form,
        });
        const result = await response.json();
        if (!response.ok) throw Error(result.error);
        const m = result.asset as Media;
        setMedia((old) => [m, ...old]);
        insert(m, destination);
      }
      modal();
    } catch (e) {
      warn((e as Error).message || 'Upload failed.');
    } finally {
      uploadState(false);
    }
  }
  function choose(dest: Target) {
    aim(dest);
    modal('library');
  }
  function applyLink(value: string) {
    const editor = ref.current;
    if (!editor) return;
    if (value && !validUrl(value)) {
      warn('Use a full http or https link, or a path starting with /.');
      return;
    }
    const chain = editor.chain().focus().extendMarkRange('link');
    if (!value) chain.unsetLink().run();
    else if (editor.state.selection.empty && !editor.isActive('link'))
      chain
        .insertContent({ type: 'text', text: value, marks: [{ type: 'link', attrs: { href: value } }] })
        .run();
    else chain.setLink({ href: value }).run();
    modal();
  }
  async function confirm(decision: Decision) {
    const when = decision === 'schedule' && date ? new Date(date + '+05:30') : null;
    if (decision === 'schedule' && (!when || !(when.getTime() > Date.now()))) {
      warn('Choose a future date and time in IST.');
      return;
    }
    const ok = await save(decision, when?.toISOString() || null);
    modal();
    if (ok) time('');
  }
  const indicator =
    error ||
    warning ||
    (uploading
      ? 'Uploading…'
      : busy
        ? 'Saving…'
        : dirty
          ? 'Unsaved changes'
          : message || (record ? 'Saved' : 'New draft'));
  const coverView = (
    <div className="wr-book" data-mobile={mobile}>
      <span className="issue-button" data-theme-cover={d.theme} role="img" aria-label={proof.cover.alt}>
        <span className="issue-place">
          <span className="issue-stack">
            <Cover article={proof} eager />
          </span>
        </span>
      </span>
      <small>
        Vol. {proof.volume}
        {!record ? ' · Assigned on first save' : ''} · {minutes} min read
      </small>
    </div>
  );
  return (
    <div className="portfolio-admin wr" data-mode={dark ? 'dark' : 'light'} data-focus={focus}>
      <header className="wr-top">
        <div className="s-row">
          <a className="s-icon" aria-label="Back to all articles" href="/admin/articles">
            <ArrowLeft />
          </a>
          <a href="/admin" className="wr-home" aria-label="Overview">
            <img src="/icon.svg" width="33" height="33" alt="SS" />
          </a>
          <span className="wr-crumb">
            Journal <span>/</span> Vol. {proof.volume}
          </span>
          <span
            className="s-status"
            data-state={status.toLowerCase()}
            title={queued && record?.scheduled_at ? timestamp(record.scheduled_at) : status}
          >
            {status}
            {privateChanges ? ' · Edited' : ''}
          </span>
        </div>
        <div className="s-row">
          <button
            className="s-icon wr-theme"
            aria-label={dark ? 'Use light mode' : 'Use dark mode'}
            onClick={() => theme(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            className="s-icon"
            title="Revision history"
            aria-label="Revision history"
            disabled={!record || blocked || dirty}
            onClick={() => modal('history')}
          >
            <History />
          </button>
          <button className="s-btn" disabled={blocked} onClick={() => save()}>
            Save draft
          </button>
          <button className="s-btn s-solid" disabled={blocked} onClick={() => modal('workflow')}>
            Publish <ChevronDown />
          </button>
        </div>
      </header>
      <nav className="wr-nav" aria-label="Editor modes">
        <div className="wr-tabs">
          {displayModes.map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={mode === name && !panel}
              onClick={() => {
                setPanel(undefined);
                setMode(name);
                concentrate(false);
              }}
            >
              <Icon />
              {name}
            </button>
          ))}
        </div>
        <div className="wr-tabs">
          {(['Details', 'Cover', 'SEO', 'Quality'] as const).map((name) => (
            <button
              key={name}
              aria-pressed={panel === name}
              onClick={() => section(panel === name ? undefined : name)}
            >
              {name}
            </button>
          ))}
        </div>
        <button
          className="s-icon wr-focus"
          title="Focus mode"
          aria-label={focus ? 'Exit focus mode' : 'Focus mode'}
          onClick={() => {
            section();
            concentrate(!focus);
          }}
        >
          {focus ? <Minimize2 /> : <Maximize2 />}
        </button>
      </nav>
      {focus && (
        <button className="s-icon wr-exit" aria-label="Exit focus mode" onClick={() => concentrate(false)}>
          <Minimize2 />
        </button>
      )}
      <main className="wr-main" data-panel={panel} data-view={mode}>
        <div
          hidden={cover || mode === 'Preview'}
          className="wr-paper"
          data-over={drag}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              hover(true);
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hover(false);
          }}
          onDrop={(e) => {
            hover(false);
            if (e.dataTransfer.files.length) {
              e.preventDefault();
              if (!(e.target as Element).closest('.tiptap'))
                void upload(Array.from(e.dataTransfer.files), 'inline');
            }
          }}
        >
          <div className="wr-sheet">
            <div className="wr-label">
              {proof.category} <i /> Volume {proof.volume}
            </div>
            <textarea
              name="title"
              className="wr-title"
              rows={1}
              maxLength={110}
              aria-label="Article title"
              placeholder="Untitled article"
              value={d.title}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  document.getElementById('wr-subtitle')?.focus();
                }
              }}
              onChange={(e) => change({ title: e.target.value.replace(/\n/g, ' ') })}
            />
            <textarea
              id="wr-subtitle"
              rows={1}
              name="subtitle"
              aria-label="Article subtitle"
              placeholder="Add a subtitle…"
              value={d.subtitle}
              maxLength={200}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  ref.current?.commands.focus('start');
                }
              }}
              onChange={(e) => change({ subtitle: e.target.value.replace(/\n/g, ' ') })}
            />
            <Composer
              editorRef={ref}
              initial={d.body}
              onChange={(body) => change({ body })}
              image={(files) => (files ? void upload(files, 'inline') : choose('inline'))}
              link={() => {
                url(ref.current?.getAttributes('link').href || '');
                modal('link');
              }}
            />
          </div>
        </div>
        {(preview || cover) && (
          <section className="wr-proof" aria-label={cover ? 'Cover preview' : 'Live preview'}>
            <div className="s-between wr-proofbar">
              <b>{cover ? 'Magazine preview' : 'Live preview'}</b>
              <div className="wr-tabs">
                {!cover && record && !dirty && (
                  <a
                    className="s-icon"
                    href={'/articles/' + d.slug}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open full reader"
                    title="Open full reader"
                  >
                    <ArrowUpRight />
                  </a>
                )}
                <button aria-label="Desktop preview" aria-pressed={!mobile} onClick={() => phone(false)}>
                  <Monitor />
                </button>
                <button aria-label="Mobile preview" aria-pressed={mobile} onClick={() => phone(true)}>
                  <Smartphone />
                </button>
                <button
                  aria-label="Toggle preview theme"
                  aria-pressed={previewDark}
                  onClick={() => previewTheme(!previewDark)}
                >
                  {previewDark ? <Sun /> : <Moon />}
                </button>
              </div>
            </div>
            <div className="wr-frame" data-mobile={mobile} data-theme={previewDark ? 'dark' : 'light'}>
              {cover ? (
                coverView
              ) : (
                <article className="publication" data-theme-cover={d.theme}>
                  <OpeningSpread article={proof} photo={data.settings.photo_id || undefined} />
                  <Essay copy={manuscript(d)} description={d.description} />
                </article>
              )}
            </div>
          </section>
        )}
        {panel && (
          <aside className="wr-aside">
            <div className="s-between">
              <h2>
                {panel === 'Details'
                  ? 'Article details'
                  : panel === 'Quality'
                    ? 'Editorial quality'
                    : panel === 'Cover'
                      ? 'Cover designer'
                      : 'Search & sharing'}
              </h2>
              <button aria-label="Close panel" className="s-icon" onClick={() => section()}>
                <X />
              </button>
            </div>
            {panel === 'Quality' ? (
              <QualityPanel
                record={record}
                draft={d}
                editorRef={ref}
                waiting={dirty || blocked}
                update={change}
                history={() => modal('history')}
                job={automation?.id}
                seo={() => section('SEO')}
              />
            ) : (
              <SettingsPanel
                seoContext={seoContext}
                currentId={record?.id}
                data={data}
                d={d}
                change={change}
                media={media}
                section={panel}
                choose={choose}
              />
            )}
          </aside>
        )}
      </main>
      <footer className="wr-bottom">
        <div
          className="s-row"
          role={error || warning ? 'alert' : 'status'}
          title={record ? timestamp(record.updated_at) : ''}
        >
          {!dirty && !busy && !error && <CheckCheck />}
          {indicator}
          {conflict && (
            <>
              <button onClick={fork}>Save as copy</button>
              <button onClick={() => location.reload()}>Reload</button>
            </>
          )}
        </div>
        {queued && record?.scheduled_at ? (
          <small>Scheduled · {timestamp(record.scheduled_at)}</small>
        ) : privateChanges ? (
          <small>Unpublished edits</small>
        ) : (
          <small>⌘ / Ctrl + S to save · / for commands</small>
        )}
        <span>
          {words} {words === 1 ? 'word' : 'words'} · {minutes} min read
        </span>
      </footer>
      {dialog && (
        <Modal
          key={dialog}
          title={
            dialog === 'link'
              ? 'Hyperlink'
              : dialog === 'library'
                ? 'Media library'
                : dialog === 'workflow'
                  ? 'Publish on localhost'
                  : dialog === 'history'
                    ? 'Revision history'
                    : labels[dialog]
          }
          close={() => modal()}
          busy={busy || uploading}
          wide={dialog === 'library'}
        >
          {warning && <p role="alert">{warning}</p>}
          {dialog === 'library' ? (
            <LibraryPicker
              maxMB={data.uploadMB ?? 8}
              busy={uploading}
              media={media}
              choose={(m) => {
                insert(m, target);
                modal();
              }}
              upload={(files) => void upload(files, target)}
            />
          ) : dialog === 'link' ? (
            <form
              className="s-fields"
              onSubmit={(e) => {
                e.preventDefault();
                applyLink(link.trim());
              }}
            >
              <label>
                URL
                <input
                  type="text"
                  value={link}
                  placeholder="https://"
                  onChange={(e) => url(e.target.value)}
                />
              </label>
              <div className="s-row">
                <button className="s-btn s-solid" disabled={!link.trim()}>
                  Apply link
                </button>
                {ref.current?.isActive('link') && (
                  <button type="button" className="s-btn" onClick={() => applyLink('')}>
                    Remove link
                  </button>
                )}
              </div>
            </form>
          ) : dialog === 'history' && record ? (
            <HistoryPanel
              id={record.id}
              data={data}
              restore={(draft) => {
                ref.current?.commands.setContent(draft.body, { emitUpdate: false });
                change(draft);
                modal();
                section();
                void save();
              }}
            />
          ) : dialog === 'workflow' ? (
            <div className="s-actions">
              <p>
                Vol. {proof.volume} · {proof.title}
              </p>
              {needsReview && automation && (
                <p>
                  Save your changes, then{' '}
                  <a style={{ textDecoration: 'underline' }} href={'/admin/automation#' + automation.id}>
                    review this revision in Automation
                  </a>
                  .
                </p>
              )}
              <button disabled={!!needsReview} onClick={() => modal('publish')}>
                <ArrowUpRight />
                Publish now
              </button>
              <button disabled={!!needsReview} onClick={() => modal('schedule')}>
                <History />
                Schedule publication
              </button>
              {released && (
                <button onClick={() => modal('unpublish')}>
                  <FilePenLine />
                  Unpublish
                </button>
              )}
              {record && (
                <button onClick={() => modal('archive')}>
                  <NotebookPen />
                  Archive article
                </button>
              )}
            </div>
          ) : (
            dialog !== 'history' && (
              <div className="s-fields">
                <b>{proof.title}</b>
                <p>{help[dialog]}</p>
                {dialog === 'schedule' && (
                  <label>
                    Publication time (IST)
                    <input
                      type="datetime-local"
                      step={1}
                      value={date}
                      onChange={(e) => time(e.target.value)}
                    />
                  </label>
                )}
                <div className="s-row">
                  <button className="s-btn" disabled={busy} onClick={() => modal()}>
                    Cancel
                  </button>
                  <button className="s-btn s-solid" disabled={blocked} onClick={() => confirm(dialog)}>
                    {busy ? 'Saving…' : 'Confirm ' + labels[dialog].toLowerCase()}
                  </button>
                </div>
              </div>
            )
          )}
        </Modal>
      )}
    </div>
  );
}
