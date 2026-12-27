'use client';
import { kindOf, originOf } from '@/lib/automation/intelligence';
import { useState } from 'react';
import { CalendarDays, Compass, Settings2, ArrowDownRight } from 'lucide-react';
import { intent, overlaps, istInput, seeds, type Controls, type Plan } from '@/lib/automation/planning';
import type { Brief, Dashboard } from '@/lib/automation/model';
import type { Issue } from '@/lib/portfolio-admin/types';

type Request = (data: object) => Promise<boolean>;
const time = (date: string) =>
  new Date(date).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
const utc = (s: string) => new Date(s + ':00+05:30').toISOString();
const initial = () => istInput(Date.now() + 3600000);
export function CalendarFields({
  cloud,
  brief,
  edit,
  done,
  onSave,
  busy,
}: {
  cloud: boolean;
  brief: Brief;
  edit?: Plan;
  done: () => void;
  onSave: Request;
  busy: boolean;
}) {
  const [due, set] = useState(() => (edit ? istInput(edit.due) : initial()));
  const [series, repeat] = useState(!!edit?.series);
  const [schedule, auto] = useState(edit?.state === 'scheduled');
  return (
    <details className="plan-fields" open={!!edit}>
      <summary>{edit ? 'Edit calendar entry' : 'Add to calendar'}</summary>
      <div className="au-stack">
        <label>
          Draft date and time · IST
          <input type="datetime-local" value={due} onChange={(e) => set(e.target.value)} />
        </label>
        <label className="au-check">
          <input type="checkbox" checked={schedule} onChange={(e) => auto(e.target.checked)} />
          {cloud && series ? 'Queue a private draft from this time' : 'Generate a private draft at this time'}
        </label>
        {cloud && schedule && (
          <label className="au-check">
            <input type="checkbox" checked={series} onChange={(e) => repeat(e.target.checked)} /> Use the next
            available draft series slot
          </label>
        )}
        <small>
          {schedule && cloud
            ? series
              ? 'Requires a draft series schedule. The date above is the earliest start.'
              : 'Runs on Supabase, even with your Mac off.'
            : schedule
              ? 'Runs when the local clock is available, even if you sign out.'
              : 'Planning only. No workflow will run.'}
        </small>
        <div className="au-row">
          <button
            type="button"
            className="s-btn"
            disabled={busy || !due || !brief.topic.trim() || !brief.keyword.trim() || !brief.audience.trim()}
            onClick={async () => {
              if (
                await onSave({
                  action: 'calendar',
                  id: edit?.id,
                  updated: edit?.updated_at,
                  due: utc(due),
                  schedule,
                  series: cloud && schedule && series,
                  brief,
                })
              )
                done();
            }}
          >
            {edit ? 'Save entry' : 'Save to calendar'}
          </button>
          {edit && (
            <button type="button" className="s-btn" onClick={done}>
              Cancel edit
            </button>
          )}
        </div>
      </div>
    </details>
  );
}
function Options({ d, busy, save }: { d: Dashboard; busy: boolean; save: Request }) {
  const c = d.controls;
  const [v, patch] = useState({
    daily_limit: Math.min(c.daily_limit, d.cap),
    monthly_limit: c.monthly_limit,
    editorial: c.editorial,
    optimize: c.optimize,
    cadence: c.cadence,
  });
  const [date, change] = useState(c.research_at ? istInput(c.research_at) : initial);
  return (
    <form
      className="au-form plan-options"
      onSubmit={(e) => {
        e.preventDefault();
        void save({ action: 'settings', ...v, research_at: v.cadence === 'off' ? null : utc(date) });
      }}
    >
      <label>
        Automatic research
        <select
          value={v.cadence}
          onChange={(e) => patch({ ...v, cadence: e.target.value as Controls['cadence'] })}
        >
          {['off', 'daily', 'weekly', 'monthly'].map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </label>
      {v.cadence !== 'off' && (
        <label>
          Next research · IST
          <input type="datetime-local" required value={date} onChange={(e) => change(e.target.value)} />
        </label>
      )}
      <label>
        Daily generation limit
        <input
          type="number"
          required
          min="1"
          max={d.cap}
          value={v.daily_limit || ''}
          onChange={(e) => patch({ ...v, daily_limit: Number(e.target.value) })}
        />
      </label>
      <label>
        Monthly generation limit
        <input
          type="number"
          required
          min="1"
          max="500"
          value={v.monthly_limit || ''}
          onChange={(e) => patch({ ...v, monthly_limit: Number(e.target.value) })}
        />
      </label>
      <label className="au-check">
        <input
          type="checkbox"
          checked={v.editorial}
          onChange={(e) => patch({ ...v, editorial: e.target.checked })}
        />
        Automatic editorial improvement
      </label>
      <label className="au-check">
        <input
          type="checkbox"
          checked={v.optimize}
          onChange={(e) => patch({ ...v, optimize: e.target.checked })}
        />
        Automatic SEO optimisation
      </label>
      <small>
        Applies to new generations only. Local checks always run. Retries and section regenerations count
        toward both limits. Scheduled drafts use the social setting saved in their brief.
      </small>
      <button className="s-btn s-solid" disabled={busy}>
        Save preferences
      </button>
    </form>
  );
}
export function Planner({
  d,
  articles,
  choose,
  save,
  busy,
  showJob,
}: {
  d: Dashboard;
  articles: Issue[];
  choose: (v: Partial<Brief>, p?: Plan) => void;
  save: Request;
  busy: boolean;
  showJob: (id: string) => void;
}) {
  const [tab, go] = useState('');
  const c = d.controls,
    online = c.heartbeat && Date.now() - Date.parse(c.heartbeat) < 160000;
  const events = d.events.filter((x) => x.kind !== 'research'),
    recent = d.events.find((x) => x.kind === 'research');
  const planned = d.plans.filter((p) => p.state !== 'complete');
  const today = istInput(Date.now()).slice(0, 10);
  const outdated = articles.filter(
    (a) =>
      a.status === 'published' &&
      a.published_at &&
      Date.now() - Date.parse(a.edition_saved_at || a.published_at) > 180 * 86400000,
  );
  return (
    <section className="s-box planner">
      <div className="au-row">
        {(
          [
            ['Research', Compass],
            ['Calendar', CalendarDays],
            ['Preferences', Settings2],
          ] as const
        ).map(([name, Icon]) => (
          <button
            key={name}
            className="s-btn"
            aria-expanded={tab === name}
            onClick={() => go(tab === name ? '' : name)}
          >
            <Icon />
            {name}
            {name === 'Calendar' && planned.length ? ' · ' + planned.length : ''}
          </button>
        ))}
        <small>
          {d.cloud
            ? d.cloud.armed
              ? 'Cloud clock active'
              : 'Cloud standby'
            : online
              ? 'Clock connected'
              : 'Clock inactive'}{' '}
          · IST
        </small>
      </div>
      {(recent?.success === false || planned.some((p) => p.state === 'failed')) && (
        <p role="alert">
          {recent?.success === false
            ? 'Research unavailable. Previous ideas retained. Retry in Research. '
            : ''}
          {planned.some((p) => p.state === 'failed')
            ? 'Scheduled draft failed. Open Calendar for recovery.'
            : ''}
        </p>
      )}
      {tab === 'Research' && (
        <div className="au-stack">
          <div className="au-row">
            <button
              className="s-btn s-solid"
              disabled={busy || d.paused}
              onClick={() => save({ action: 'research' })}
            >
              Research now
            </button>
            <small>
              {c.researched_at
                ? 'Research snapshot · ' + time(c.researched_at) + ' IST · ' + c.topics.length + ' matches'
                : 'Evergreen ideas available offline'}
            </small>
          </div>
          <small>
            Trending ideas come from community lists. Feed updates and evergreen ideas have separate labels.{' '}
            <a href="/admin/seo">Explore keyword clusters ↗</a>
          </small>
          <div className="plan-grid">
            {[...c.topics, ...seeds].map((i) => {
              const related = articles.find(
                (a) => a.status !== 'archived' && overlaps(i.topic, i.keyword, a.title, a.design?.focus),
              );
              const queue = planned.find((p) => overlaps(i.topic, i.keyword, p.brief.topic, p.brief.keyword));
              return (
                <article key={i.url}>
                  <small>
                    {kindOf(i)} · {i.area} · {originOf(i)}
                    {i.by ? ' · ' + i.by : ''}
                  </small>
                  <h3>{i.topic}</h3>
                  <p>
                    {intent(i.topic)} · {i.keyword} / {i.secondary}
                  </p>
                  <small>
                    {related
                      ? 'Overlap · ' + related.title + '. Consider a follow-up on ' + i.secondary + '.'
                      : queue
                        ? 'In calendar · ' + time(queue.due)
                        : 'Possible gap · No close topic found.'}
                  </small>
                  <div className="au-row">
                    <a target="_blank" rel="noreferrer" href={i.url}>
                      Source ↗
                    </a>
                    <button className="s-btn" onClick={() => choose({ topic: i.topic, keyword: i.keyword })}>
                      Use idea <ArrowDownRight />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          {outdated.map((a) => (
            <a key={a.id} href={'/admin/write/' + a.id + '?quality=1'}>
              Review references and dates · {a.title} ↗
            </a>
          ))}
        </div>
      )}
      {tab === 'Calendar' && (
        <div className="au-stack">
          <small>
            Set a time under New article. Missed times run at the next available tick. No automatic
            publishing.
          </small>
          {c.cadence !== 'off' && c.research_at && (
            <b>
              Research · {c.cadence} · {time(c.research_at)} IST
            </b>
          )}
          {!d.plans.length && <p>No articles planned yet.</p>}
          {d.plans.map((p) => (
            <article className="plan-line" key={p.id}>
              <div>
                <small>
                  {time(p.due)} IST · {p.series ? 'Series · ' : ''}
                  {p.state} · {p.brief.engine === 'groq' ? 'Groq' : 'Template'} · {p.brief.language}
                </small>
                <h3>{p.brief.topic}</h3>
                {p.error && <p>{p.error}</p>}
              </div>
              <div className="au-row">
                {p.job_id ? (
                  <button className="s-btn" onClick={() => showJob(p.job_id!)}>
                    {p.state === 'failed' ? 'Open retry' : 'View run'}
                  </button>
                ) : (
                  p.state !== 'running' && (
                    <>
                      <button className="s-btn" onClick={() => choose(p.brief, p)}>
                        {p.state === 'failed' ? 'Reschedule' : 'Edit'}
                      </button>
                      <button
                        className="s-btn"
                        disabled={busy}
                        onClick={() => save({ action: 'cancel', id: p.id, updated: p.updated_at })}
                      >
                        Cancel
                      </button>
                    </>
                  )
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {tab === 'Preferences' && (
        <div className="au-columns">
          <Options d={d} busy={busy} save={save} />
          <div className="au-stack">
            <h3>Usage this month</h3>
            <p>
              {d.month} / {c.monthly_limit} generation attempts · {events.length} Groq{' '}
              {events.length === 1 ? 'request' : 'requests'} ·{' '}
              {events.reduce((n, r) => n + (r.tokens ?? 0), 0).toLocaleString()} reported tokens
            </p>
            <small>
              {
                events.filter(
                  (x) => x.kind === 'improvement' && istInput(x.started_at).slice(0, 10) === today,
                ).length
              }{' '}
              / 20 editorial requests today. Missing token counts are excluded. Removing a job does not reset
              the attempt limits.
            </small>
            <h3>Recent activity</h3>
            {d.events.slice(0, 8).map((e, i) => (
              <small key={i}>
                {time(e.started_at)} · {e.kind} ·{' '}
                {e.success === null ? 'Unconfirmed' : e.success ? 'Complete' : 'Failed'}
                {e.tokens ? ' · ' + e.tokens + ' tokens' : ''}
              </small>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
