'use client';
import { useState, type FormEvent } from 'react';
import {
  Archive,
  BookOpen,
  SlidersHorizontal,
  Copy,
  Eye,
  History,
  LogOut,
  PenLine,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { type Media, imagePath } from '@/lib/portfolio-admin/types';
import { Activity, fileBody, fileTypes } from './Collections';
import { type Panel, usePortfolioAdmin } from './state';
import { Modal, active, slugify, send } from './client';

function values(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return new FormData(e.currentTarget);
}
const field = (f: FormData, key: string) => String(f.get(key) || '');
function MediaSelect({
  name,
  label,
  id,
  empty,
}: {
  name: string;
  label: string;
  id?: string | null;
  empty: string;
}) {
  const { data } = usePortfolioAdmin();
  const [choice, select] = useState(id || '');
  return (
    <label>
      {label}
      <select name={name} value={choice} onChange={(e) => select(e.target.value)}>
        <option value="">{empty}</option>
        {data.media.filter(active).map((m) => (
          <option value={m.id} key={m.id}>
            {m.filename} · {m.public_path ? 'Public' : 'Private'}
          </option>
        ))}
      </select>
      {choice && <img className="s-thumb" src={imagePath(data.media.find((m) => m.id === choice))} alt="" />}
    </label>
  );
}
function Footer({ label }: { label: string }) {
  const { busy, open, error } = usePortfolioAdmin();
  return (
    <div className="s-footer">
      {error && <p role="alert">{error}</p>}
      <div className="s-row">
        <button type="button" className="s-btn" onClick={() => open(null)} disabled={busy}>
          Cancel
        </button>
        <button className="s-btn s-solid" disabled={busy}>
          {busy ? 'Saving…' : label}
        </button>
      </div>
    </div>
  );
}
function NameSlug({ name, slug, category = false }: { name?: string; slug?: string; category?: boolean }) {
  const [url, set] = useState(slug || '');
  const [touched, touch] = useState(!!slug);
  const max = category ? 64 : 100;
  return (
    <>
      <label>
        {category ? 'Name' : 'Title'}
        <input
          required
          name={category ? 'name' : 'title'}
          maxLength={category ? 48 : 110}
          defaultValue={name}
          onChange={(e) => {
            if (!touched) set(slugify(e.target.value).slice(0, max).replace(/-$/, ''));
          }}
        />
      </label>
      <label>
        Slug
        <input
          required
          name="slug"
          value={url}
          pattern="[a-z0-9]+(\x2d[a-z0-9]+)*"
          maxLength={max}
          title="Lowercase letters, numbers and hyphens"
          onChange={(e) => {
            touch(true);
            set(e.target.value);
          }}
        />
      </label>
    </>
  );
}
function Asset({ m }: { m: Media }) {
  const { data, open, save } = usePortfolioAdmin();
  const [notice, tell] = useState('');
  const used = data.articles.filter((a) => a.cover_id === m.id || a.social_id === m.id);
  const inUse = !!used.length || [data.settings.photo_id, data.settings.social_id].includes(m.id);
  return (
    <>
      <img className="s-preview" src={imagePath(m)} alt={m.alt} />
      <b>{m.filename}</b>
      <small>
        {m.width} × {m.height} · {(m.bytes / 1024).toFixed(1)} KB ·{' '}
        {m.public_path ? 'Public asset' : 'Private image'}
      </small>
      <div className="s-tools">
        {m.public_path ? (
          <button
            className="s-btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.origin + m.public_path);
                tell('URL copied');
              } catch {
                tell(location.origin + m.public_path);
              }
            }}
          >
            <Copy />
            Copy public URL
          </button>
        ) : (
          active(m) &&
          !used.some((a) => ['published', 'scheduled'].includes(a.status)) && (
            <button className="s-btn" onClick={() => open({ kind: 'replace', asset: m })}>
              Replace image
            </button>
          )
        )}
        {!inUse && (
          <button
            className="s-btn"
            onClick={() =>
              open({
                kind: 'confirm',
                table: 'media_assets',
                id: m.id,
                archive: active(m),
                label: m.filename,
              })
            }
          >
            {active(m) ? 'Archive' : 'Restore'}
          </button>
        )}
      </div>
      {inUse && <small>In use · Protected from archiving</small>}
      {notice && <p role="status">{notice}</p>}
      {active(m) && (
        <form
          className="s-fields"
          onSubmit={(e) => save({ action: 'media', id: m.id, doc: Object.fromEntries(values(e)) })}
        >
          <label>
            Alternative text
            <input name="alt" defaultValue={m.alt} maxLength={240} />
          </label>
          <label>
            Caption
            <textarea name="caption" defaultValue={m.caption} maxLength={600} />
          </label>
          <Footer label="Save changes" />
        </form>
      )}
    </>
  );
}
export function Editor({ panel: p }: { panel: Panel }) {
  const { data, open, save, busy } = usePortfolioAdmin();
  const a = 'article' in p ? p.article : undefined;
  const titles = {
    new: 'New draft',
    edit: 'Edit article',
    copy: 'Duplicate as draft',
    options: a?.title || '',
    history: 'Revision history',
    category: p.kind === 'category' && p.category ? 'Edit category' : 'New category',
    tag: p.kind === 'tag' && p.tag ? 'Edit tag' : 'New tag',
    upload: 'Upload image',
    replace: 'Replace image',
    media: 'Image details',
    confirm: p.kind === 'confirm' && p.archive ? 'Archive item?' : 'Restore item?',
    activity: 'Recent activity',
  };
  return (
    <Modal
      title={titles[p.kind]}
      wide={['new', 'copy', 'edit', 'history'].includes(p.kind)}
      close={() => open(null)}
      busy={busy}
    >
      {p.kind === 'activity' && <Activity />}
      {p.kind === 'options' && a && (
        <div className="s-actions">
          {a.status !== 'archived' && (
            <a href={'/articles/' + a.slug}>
              <Eye />
              Preview article
            </a>
          )}
          {a.status !== 'archived' && (
            <button onClick={() => open({ kind: 'edit', article: a })}>
              <PenLine />
              Edit article
            </button>
          )}
          <button onClick={() => open({ kind: 'copy', article: a })}>
            <Copy />
            Duplicate as draft
          </button>
          {a.status !== 'archived' && (
            <button onClick={() => open({ kind: 'history', article: a })}>
              <History />
              Revision history
            </button>
          )}
          <button
            onClick={() =>
              open({
                kind: 'confirm',
                table: 'articles',
                expected: a.updated_at,
                id: a.id,
                label: a.title,
                archive: a.status !== 'archived',
              })
            }
          >
            {a.status === 'archived' ? (
              <>
                <RotateCcw />
                Restore
              </>
            ) : (
              <>
                <Archive />
                Archive
              </>
            )}
          </button>
        </div>
      )}
      {p.kind === 'confirm' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save({ ...p, action: 'lifecycle' });
          }}
        >
          <i className="s-mark pa-confirm">{p.archive ? <Archive /> : <RotateCcw />}</i>
          <p>
            <b>{p.label}</b>{' '}
            {p.archive
              ? 'will be removed from active views. You can restore it later.'
              : p.table === 'articles'
                ? 'will return as a private draft.'
                : 'will return to your library.'}
          </p>
          <Footer label={p.archive ? 'Archive' : 'Restore'} />
        </form>
      )}
      {p.kind === 'media' && <Asset m={p.asset} />}
      {(p.kind === 'replace' || p.kind === 'upload') && (
        <form
          className="s-fields"
          onSubmit={(e) =>
            save(fileBody(values(e).get('file') as File, p.kind === 'replace' ? p.asset.id : undefined))
          }
        >
          <p>
            {p.kind === 'replace' ? 'This changes the image wherever it is used. ' : ''}JPEG, PNG, WebP or
            AVIF up to {data.uploadMB ?? 8} MB. Images are saved privately as WebP.
          </p>
          <label>
            Choose image
            <input type="file" required accept={fileTypes} name="file" />
          </label>
          <Footer label={titles[p.kind]} />
        </form>
      )}
      {(p.kind === 'category' || p.kind === 'tag') && (
        <form
          className="s-fields"
          onSubmit={(e) =>
            save({
              action: p.kind,
              id: p.kind === 'category' ? p.category?.id : p.tag?.id,
              doc: Object.fromEntries(values(e)),
            })
          }
        >
          {p.kind === 'tag' ? (
            <label>
              Name
              <input name="name" maxLength={40} defaultValue={p.tag?.name} required />
            </label>
          ) : (
            <>
              <NameSlug name={p.category?.name} slug={p.category?.slug} category />
              <label>
                Description
                <textarea name="description" defaultValue={p.category?.description} maxLength={300} />
              </label>
              <label>
                Accent colour
                <input name="accent" type="color" defaultValue={p.category?.accent || '#336248'} />
              </label>
            </>
          )}
          <Footer label="Save changes" />
        </form>
      )}
    </Modal>
  );
}

function Authenticator() {
  const [enrollment, show] = useState<{ factor: string; qr: string } | null>(null);
  const [code, update] = useState(''),
    [busy, wait] = useState(false),
    [message, note] = useState('');
  async function setup() {
    wait(true);
    note('');
    try {
      if (!enrollment) show(await send({ action: 'enroll' }, '/session'));
      else {
        await send({ action: 'confirm', factor: enrollment.factor, otp: code }, '/session');
        show(null);
        update('');
        note('Authenticator enabled. Use a fresh code at each sign-in.');
      }
    } catch (e) {
      note((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div>
      {enrollment && (
        <>
          <p>Scan privately with your authenticator app. Keep a secure backup before confirming.</p>
          <img
            src={enrollment.qr}
            alt="Authenticator setup QR code"
            width="180"
            height="180"
            style={{ background: '#fff', padding: 8, maxWidth: '100%' }}
          />
          <label>
            Authenticator code
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => update(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault();
              }}
            />
          </label>
        </>
      )}
      <button type="button" disabled={busy || (!!enrollment && !/^\d{6}$/.test(code))} onClick={setup}>
        <ShieldCheck />
        {enrollment ? 'Confirm code' : 'Set up authenticator'}
      </button>
      {enrollment && (
        <button
          type="button"
          onClick={() => {
            show(null);
            update('');
            note('');
          }}
        >
          Cancel
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
export function Preferences() {
  const { data, save, logout, busy, error } = usePortfolioAdmin();
  const s = data.settings;
  return (
    <form
      className="s-prefs"
      onSubmit={(e) => {
        const f = values(e);
        save({
          action: 'settings',
          doc: {
            ...Object.fromEntries(f),
            photo_id: field(f, 'photo_id') || null,
            social_id: field(f, 'social_id') || null,
            default_category: field(f, 'default_category') || null,
          },
        });
      }}
    >
      <div className="s-stack">
        <section className="s-box s-fields">
          <h2>
            <img
              className="pa-face"
              src={
                imagePath(data.media.find((m) => m.id === s.photo_id && active(m))) || '/hero-suit-400.webp'
              }
              alt=""
            />
            Author profile
          </h2>
          <label>
            Author name
            <input name="author_name" defaultValue={s.author_name} required maxLength={80} />
          </label>
          <label>
            Biography
            <textarea name="bio" defaultValue={s.bio} maxLength={600} />
          </label>
          <MediaSelect name="photo_id" id={s.photo_id} label="Author photograph" empty="Portfolio portrait" />
        </section>
        <section className="s-box s-fields">
          <h2>
            <BookOpen />
            Journal defaults
          </h2>
          <label>
            Journal title
            <input name="journal_title" required defaultValue={s.journal_title} maxLength={90} />
          </label>
          <label>
            Journal description
            <textarea name="description" defaultValue={s.description} maxLength={400} />
          </label>
          <div className="s-pair">
            <label>
              Default category
              <select name="default_category" defaultValue={s.default_category || ''}>
                <option value="">Choose per article</option>
                {data.categories.filter(active).map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Publication status
              <input value="Draft · Private" readOnly />
            </label>
          </div>
          <MediaSelect
            name="social_id"
            id={s.social_id}
            label="Default sharing image"
            empty="Generate from article"
          />
        </section>
      </div>
      <div className="s-stack">
        <section className="s-box s-fields">
          <h2>
            <SlidersHorizontal />
            Admin preferences
          </h2>
          <label>
            Dashboard appearance
            <select name="appearance" defaultValue={s.appearance}>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <p>Applies to the admin dashboard only. The toolbar switch overrides it for this tab.</p>
          {error && <p role="alert">{error}</p>}
          <button className="s-btn s-solid" disabled={busy}>
            {busy ? 'Saving…' : 'Save settings'}
          </button>
        </section>
        <section className="s-box s-actions">
          <h2 id="account" tabIndex={-1}>
            <ShieldCheck />
            Account security
          </h2>
          <p>Owner only · Sessions expire after one hour.</p>
          {data.hosted && <Authenticator />}
          <a href="/admin/login?recover=1">
            <ShieldCheck />
            Reset password
          </a>
          <button type="button" onClick={logout} disabled={busy}>
            <LogOut /> Sign Out
          </button>
        </section>
      </div>
    </form>
  );
}
