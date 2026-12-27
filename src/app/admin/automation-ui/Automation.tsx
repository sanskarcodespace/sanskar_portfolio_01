'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  CirclePause,
  FilePenLine,
  History,
  LoaderCircle,
  Play,
  RefreshCw,
  Sparkles,
  Workflow,
} from 'lucide-react';
import {
  type Brief,
  type Dashboard,
  type Job,
  type Run,
  type Posts,
  emptyPosts,
} from '@/lib/automation/model';
import { usePortfolioAdmin } from '../state';
import { Modal, send } from '../client';
import './automation.css';
import { CloudPanel } from './Cloud';
import { Planner, CalendarFields } from './Planner';
import { overlaps, type Plan } from '@/lib/automation/planning';

const labels: Record<string, string> = {
  dispatch: 'Connecting',
  research: 'Researching',
  outline: 'Outlining',
  compose: 'Writing',
  save: 'Validating',
  complete: 'Draft saved',
  failed: 'Failed',
  review: 'Needs review',
  approved: 'Approved',
  rejected: 'Rejected',
  archived: 'Archived',
};
const expired = (r: Run) => !r.finished_at && Date.now() - Date.parse(r.started_at) > 180000;
const stage = (r: Run) => (expired(r) ? 'failed' : r.stage);
const date = (s: string) =>
  new Date(s).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
function Badge({ status }: { status: string }) {
  return (
    <span className="au-badge" data-status={status}>
      {labels[status] ?? status}
    </span>
  );
}

function PostEditor({ job, save, disabled }: { job: Job; save: (value: Posts) => void; disabled: boolean }) {
  const [posts, set] = useState({ ...emptyPosts, ...job.social });
  const items = [
    ['linkedin', 'LinkedIn post', 3000],
    ['instagram', 'Instagram caption', 2200],
    ['summary', 'Short summary', 600],
  ] as const;
  return (
    <details className="au-details">
      <summary>
        Social drafts <ChevronDown />
      </summary>
      <p>Private notes only. Check the wording and sources before copying.</p>
      {items.map(([key, name, max]) => (
        <label key={key}>
          {name}
          <textarea
            rows={3}
            maxLength={max}
            value={posts[key]}
            onChange={(e) => set({ ...posts, [key]: e.target.value })}
          />
        </label>
      ))}
      <button className="s-btn" disabled={disabled} onClick={() => save(posts)}>
        Save social drafts
      </button>
    </details>
  );
}
type Decision = { title: string; description: string; body: object };
type Perform = (body: object, selection?: string) => Promise<boolean>;
function ReviewCard({
  job,
  dashboard,
  run,
  disabled,
  perform,
  confirm,
}: {
  job: Job;
  dashboard: Dashboard;
  run?: Run;
  disabled: boolean;
  perform: Perform;
  confirm: (d: Decision) => void;
}) {
  const article = dashboard.articles.find((a) => a.id === job.article_id);
  const revision = article?.updated_at ?? null;
  const action = (value: string) => ({ action: value, job: job.id, revision, changed: job.updated_at });
  const active = run && !run.finished_at && !expired(run);
  const automatic = dashboard.cloud?.history.find((h) => h.run === run?.id && h.state === 'pending');
  const failed = run && stage(run) === 'failed' && !automatic;
  const canGenerate =
    !disabled &&
    !active &&
    !dashboard.paused &&
    dashboard.used < dashboard.limit &&
    dashboard.month < dashboard.controls.monthly_limit;
  const blocked = disabled || !!active || !!automatic;
  const data = job.notes;
  const review = (kind: string, title: string, description: string) =>
    confirm({ title, description, body: action(kind) });
  const [part, select] = useState(0);
  return (
    <section className="au-review s-box">
      <header>
        <div className="au-row">
          <Badge status={active ? run.stage : !article && failed ? 'failed' : job.decision} />
          <small>
            {job.brief.engine === 'groq' ? 'Groq' : 'Local template'} · {job.brief.language} ·{' '}
            {job.brief.tone}
          </small>
        </div>
        <h2>{article?.title || job.brief.topic}</h2>
        <p>
          {job.brief.audience} · {job.brief.keyword}
        </p>
      </header>
      {automatic && (
        <p role="status">
          Retry queued · {new Date(automatic.due).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
        </p>
      )}
      {failed && (
        <div className="au-warning">
          <p>
            {run.error || 'Run expired.'} · Attempt {run.attempt} of 3
          </p>
          {run.attempt < 3 && run.expected === revision ? (
            <button
              className="s-btn"
              disabled={!canGenerate}
              onClick={() => perform({ action: 'retry', job: job.id, run: run.id })}
            >
              <RefreshCw />
              Retry failed workflow
            </button>
          ) : (
            <small>Retry unavailable. Review the latest revision or archive this request.</small>
          )}
        </div>
      )}
      {article && (
        <>
          <div className="au-row">
            <a className="s-btn" href={'/admin/write/' + article.id + '?preview=1'}>
              <BookOpen />
              Preview
            </a>
            <a className="s-btn" href={'/admin/write/' + article.id}>
              <FilePenLine />
              Edit draft
            </a>
          </div>
          <div className="au-review-text">
            <h3>Editorial checks</h3>
            <a href={'/admin/write/' + article.id + '?quality=1'}>Open current quality review ↗</a>
            {!!data.quality?.length && (
              <details>
                <summary>At generation · {data.quality.length} areas to review</summary>
                <ul>
                  {data.quality.map((v, i) => (
                    <li key={i}>{v}</li>
                  ))}
                </ul>
              </details>
            )}
            <ul>
              {data.flags?.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
            <h3>Source material</h3>
            {data.sources?.length ? (
              data.sources.map((s) => (
                <div className="au-source" key={s.url}>
                  <a href={s.url} target="_blank" rel="noreferrer">
                    {s.title} ↗
                  </a>
                  <p>{s.extract}</p>
                </div>
              ))
            ) : (
              <p>No matching source was retrieved. Verify factual claims independently.</p>
            )}
            {data.suggestions?.length ? (
              <>
                <h3>Suggested internal links</h3>
                {data.suggestions.map((s) => (
                  <a key={s.href} href={s.href} target="_blank" rel="noreferrer">
                    {s.label} ↗{' '}
                  </a>
                ))}
              </>
            ) : null}
          </div>
          {article.status === 'draft' && data.outline?.length ? (
            <div className="au-regen">
              <label>
                Article section
                <select value={part} onChange={(e) => select(Number(e.target.value))}>
                  {data.outline.map((heading, i) => (
                    <option value={i} key={i}>
                      {heading}
                    </option>
                  ))}
                </select>
              </label>
              <button
                disabled={!canGenerate}
                className="s-btn"
                onClick={() =>
                  confirm({
                    title: 'Regenerate section',
                    description:
                      'Replace the body of “' +
                      data.outline?.[part] +
                      '” in the saved draft? This resets approval. The prior revision stays in History.',
                    body: { action: 'regenerate', job: job.id, section: part, revision },
                  })
                }
              >
                <RefreshCw />
                Regenerate
              </button>
            </div>
          ) : null}
          {job.brief.social && (
            <PostEditor
              key={job.updated_at}
              job={job}
              disabled={blocked}
              save={(posts) => perform({ ...action('social'), posts })}
            />
          )}
        </>
      )}
      <div className="au-row">
        {article && job.decision !== 'approved' && (
          <button
            className="s-btn s-solid"
            disabled={blocked}
            onClick={() =>
              review(
                'approve',
                'Approve for publication',
                'Confirm that you reviewed this saved revision, checked the sources and removed unsupported claims. You must still publish or schedule it separately in the editor.',
              )
            }
          >
            <Check />
            Approve for publication
          </button>
        )}
        {article && job.decision !== 'rejected' && (
          <button
            className="s-btn"
            disabled={blocked}
            onClick={() =>
              review(
                'reject',
                'Reject draft',
                'Block publication of this working copy. You can edit it and approve a revised version later.',
              )
            }
          >
            Reject
          </button>
        )}
        {(!article || article.status === 'draft') && (
          <button
            className="s-btn"
            disabled={blocked}
            onClick={() =>
              review(
                'archive',
                'Archive',
                'Remove this request from the review queue and archive its draft. Execution history will remain.',
              )
            }
          >
            Archive
          </button>
        )}
      </div>
      {job.decision === 'approved' && (
        <small>Approved for this revision. Use the editor to publish or schedule.</small>
      )}
    </section>
  );
}

export default function Automation() {
  const { data } = usePortfolioAdmin();
  const categories = data.categories.filter((c) => !c.archived_at);
  const [brief, update] = useState<Brief>({
    topic: '',
    keyword: '',
    audience: '',
    category: categories.find((c) => c.id === data.settings.default_category)?.id ?? categories[0]?.id ?? '',
    tone: 'Practical',
    length: 'Standard',
    language: 'English',
    social: true,
    engine: 'template',
  });
  const [edit, editPlan] = useState<Plan>();
  const [state, set] = useState<Dashboard>(),
    [error, fail] = useState(''),
    [notice, say] = useState(''),
    [busy, lock] = useState(false),
    [selection, select] = useState(''),
    [ask, confirm] = useState<Decision>(),
    [pausing, pause] = useState(false);
  const current = useRef(0),
    saving = useRef(false);
  const load = useCallback(async () => {
    const id = ++current.current;
    try {
      const res = await fetch('/api/admin/automation', { cache: 'no-store' });
      if (res.status === 401) {
        location.replace('/admin/login');
        return;
      }
      if (!res.ok) throw Error();
      const next: Dashboard = await res.json();
      if (id === current.current) set(next);
    } catch {
      if (id === current.current) fail('Unable to refresh. Check your connection and try again.');
    }
  }, []);
  useEffect(() => {
    select(location.hash.slice(1));
    try {
      const raw = sessionStorage.getItem('portfolio:seo-brief');
      if (raw) {
        sessionStorage.removeItem('portfolio:seo-brief');
        const { topic, keyword } = JSON.parse(raw);
        if (typeof topic === 'string' && typeof keyword === 'string')
          update((v) => ({ ...v, topic: topic.slice(0, 104), keyword: keyword.slice(0, 80) }));
      }
    } catch {}
    void load();
  }, [load]);
  const active = state?.runs.find((r) => !r.finished_at && !expired(r));
  useEffect(() => {
    const waiting = state?.cloud
      ? !state.paused && (state.cloud.pending || state.cloud.next)
      : state?.plans.some((p) => ['scheduled', 'running'].includes(p.state)) || state?.controls.research_at;
    if (!busy && !active && !waiting) return;
    const delay = state?.cloud
      ? active || state.cloud.pending
        ? 12500
        : Math.min(3600000, Math.max(60000, Date.parse(state.cloud.next ?? '') - Date.now() + 65000) || 60000)
      : busy || active
        ? 2400
        : 20000;
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, delay);
    return () => clearInterval(timer);
  }, [
    load,
    busy,
    !!active,
    state?.cloud?.next,
    state?.cloud?.pending,
    state?.paused,
    !!state?.controls.research_at,
    state?.plans.some((p) => ['scheduled', 'running'].includes(p.state)),
  ]);
  const perform: Perform = async (body, id) => {
    if (saving.current) return false;
    saving.current = true;
    lock(true);
    say('');
    fail('');
    confirm(undefined);
    try {
      await send(body, '/automation');
      if (id !== undefined) select(id);
      say('Changes saved privately.');
      return true;
    } catch (e) {
      fail((e as Error).message);
      return false;
    } finally {
      await load();
      saving.current = false;
      lock(false);
    }
  };
  async function toggle() {
    if (!state || pausing) return;
    pause(true);
    fail('');
    say('');
    try {
      await send({ action: 'pause', paused: !state.paused }, '/automation');
      await load();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      pause(false);
    }
  }
  if (!state)
    return (
      <div className="s-box">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button className="s-btn" onClick={load}>
              Retry
            </button>
          </>
        ) : (
          <p role="status">Loading automation…</p>
        )}
      </div>
    );
  const jobs = state.jobs.filter((j) => j.decision !== 'archived');
  const selected = jobs.find((j) => j.id === selection) ?? jobs[0];
  const disabled =
    busy || state.paused || state.used >= state.limit || state.month >= state.controls.monthly_limit;
  const similar =
    brief.topic &&
    data.articles.find(
      (a) => a.status !== 'archived' && overlaps(brief.topic, brief.keyword, a.title, a.design?.focus),
    );
  const plan = async (payload: object) => {
    if (saving.current) return false;
    saving.current = true;
    lock(true);
    say('');
    fail('');
    try {
      await send(payload, '/calendar');
      await load();
      say('Calendar updated.');
      return true;
    } catch (e) {
      fail((e as Error).message);
      return false;
    } finally {
      saving.current = false;
      lock(false);
    }
  };
  const pick = (key: keyof Brief, label: string, values: string[]) => (
    <label>
      {label}
      <select value={String(brief[key])} onChange={(e) => update({ ...brief, [key]: e.target.value })}>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="au">
      <div className="au-banner s-box">
        <div className="au-row">
          <span className="au-mark">
            <Workflow />
          </span>
          <div>
            <b>
              {state.cloud
                ? state.connected
                  ? 'Cloud · Worker verified'
                  : 'Cloud · Awaiting first contact'
                : state.paused
                  ? 'Local · Paused'
                  : state.connected
                    ? 'Local · n8n connected'
                    : 'Local · n8n offline'}
            </b>
            <small>
              {state.used} of {state.limit} attempts today · Resets at midnight IST
            </small>
          </div>
        </div>
        <div className="au-row">
          <button
            className="s-btn"
            aria-label="Refresh workflows"
            onClick={() => {
              fail('');
              void load();
            }}
          >
            <RefreshCw />
          </button>
          <button className="s-btn" onClick={toggle} disabled={pausing}>
            {state.paused ? <Play /> : <CirclePause />}
            {state.paused ? 'Resume automation' : 'Pause automation'}
          </button>
        </div>
      </div>
      {state.month >= state.controls.monthly_limit && (
        <p role="alert">
          Monthly generation limit reached. Review Preferences or wait for the next IST month.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {(notice || busy || active) && (
        <p className="au-status" role="status">
          {busy || active ? (
            <>
              <LoaderCircle />
              {active ? labels[active.stage] : 'Working'}…
            </>
          ) : (
            notice
          )}
        </p>
      )}
      <CloudPanel d={state} busy={busy} save={plan} />
      <Planner
        d={state}
        articles={data.articles}
        busy={busy}
        save={plan}
        choose={(v, p) => {
          editPlan(p);
          update((b) => ({ ...b, ...v }));
          requestAnimationFrame(() =>
            document.querySelector<HTMLInputElement>('.au-form input[maxlength="104"]')?.focus(),
          );
        }}
        showJob={(id) => {
          select(id);
          requestAnimationFrame(() =>
            document.querySelector('.au-review')?.scrollIntoView({ block: 'center' }),
          );
        }}
      />
      <div className="au-columns">
        <div className="au-stack">
          <form
            className="s-box au-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (edit) return;
              if (!disabled && (await perform({ action: 'start', brief }, '')))
                update({ ...brief, topic: '', keyword: '' });
            }}
          >
            <h2>{edit ? 'Edit planned article' : 'New article'}</h2>
            {similar && <small>Check overlap with “{similar.title}” before drafting.</small>}
            <label>
              Topic
              <input
                required
                maxLength={104}
                placeholder="What will the reader learn?"
                value={brief.topic}
                onChange={(e) => update({ ...brief, topic: e.target.value })}
              />
            </label>
            <div className="au-pair">
              <label>
                Target keyword
                <input
                  required
                  maxLength={80}
                  value={brief.keyword}
                  onChange={(e) => update({ ...brief, keyword: e.target.value })}
                />
              </label>
              <label>
                Target audience
                <input
                  required
                  maxLength={100}
                  value={brief.audience}
                  onChange={(e) => update({ ...brief, audience: e.target.value })}
                />
              </label>
              <label>
                Category
                <select
                  required
                  value={brief.category}
                  onChange={(e) => update({ ...brief, category: e.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              {pick('language', 'Language', ['English', 'Hindi', 'Hinglish'])}
              <label>
                Desired length
                <select
                  value={brief.length}
                  onChange={(e) => update({ ...brief, length: e.target.value as Brief['length'] })}
                >
                  {['Short', 'Standard', 'Long'].map((s, i) => (
                    <option value={s} key={s}>
                      {s} · ~{(i + 1) * 300} words
                    </option>
                  ))}
                </select>
              </label>
              {pick('tone', 'Writing tone', ['Practical', 'Conversational', 'Analytical', 'Professional'])}
            </div>
            <label>
              Writing method
              <select
                value={brief.engine}
                onChange={(e) => update({ ...brief, engine: e.target.value as Brief['engine'] })}
              >
                <option value="template">Local writing template</option>
                <option value="groq" disabled={!state.ai}>
                  Groq AI{!state.ai ? ' · key unavailable' : ''}
                </option>
              </select>
            </label>
            <small>
              {brief.engine === 'groq'
                ? 'Sends the brief and source notes to Groq. No existing article body is sent.'
                : 'Creates an editable outline and prompts. Word targets and tone apply to Groq writing.'}
            </small>
            <label className="au-check">
              <input
                type="checkbox"
                checked={brief.social}
                onChange={(e) => update({ ...brief, social: e.target.checked })}
              />
              Include social drafts
            </label>
            <CalendarFields
              cloud={!!state.cloud}
              key={edit?.id || 'new'}
              brief={brief}
              edit={edit}
              done={() => {
                editPlan(undefined);
                update({ ...brief, topic: '', keyword: '' });
              }}
              onSave={plan}
              busy={busy}
            />
            {!edit && (
              <button className="s-btn s-solid" disabled={disabled || !brief.category}>
                <Sparkles />
                Generate draft
              </button>
            )}
          </form>
          <section className="s-box au-queue">
            <h2>Generated drafts</h2>
            {!jobs.length && <p>No drafts waiting for review.</p>}
            {jobs.map((j) => {
              const run = state.runs.find((r) => r.job_id === j.id);
              return (
                <button key={j.id} aria-pressed={selected?.id === j.id} onClick={() => select(j.id)}>
                  <span>{j.brief.topic}</span>
                  <Badge status={run && (!j.article_id || !run.finished_at) ? stage(run) : j.decision} />
                </button>
              );
            })}
          </section>
        </div>
        <div className="au-stack">
          {selected ? (
            <ReviewCard
              key={selected.id}
              job={selected}
              run={state.runs.find((r) => r.job_id === selected.id)}
              dashboard={state}
              disabled={busy}
              perform={perform}
              confirm={confirm}
            />
          ) : (
            <section className="s-box au-empty">
              <span className="au-mark">
                <FilePenLine />
              </span>
              <h2>Ready for your first brief</h2>
              <p>
                Review sources, open a draft in the editor and approve the exact version you want to publish.
              </p>
              <small>Nothing is published or sent automatically.</small>
            </section>
          )}
          <section className="s-box au-log">
            <h2>
              <History />
              Execution history
            </h2>
            {!state.runs.length && <p>No retained runs. Usage includes attempts from removed jobs.</p>}
            <div>
              {state.runs.map((r) => {
                const j = state.jobs.find((job) => job.id === r.job_id);
                return (
                  <article key={r.id}>
                    <div>
                      <b>{j?.brief.topic ?? 'Earlier request'}</b>
                      <small>
                        {date(r.started_at)} IST · {r.section < 0 ? 'Article' : 'Section ' + (r.section + 1)}{' '}
                        · Attempt {r.attempt}
                      </small>
                      {r.error && <small>{r.error}</small>}
                    </div>
                    <Badge status={stage(r)} />
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </div>
      {ask && (
        <Modal title={ask.title} close={() => confirm(undefined)}>
          <p>{ask.description}</p>
          <div className="s-row">
            <button className="s-btn" onClick={() => confirm(undefined)}>
              Cancel
            </button>
            <button className="s-btn s-solid" onClick={() => perform(ask.body)}>
              Confirm
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
