'use client';
import { useState } from 'react';
import { Cloud, Clock3, History, CalendarDays } from 'lucide-react';
import type { Dashboard, CloudStatus } from '@/lib/automation/model';
import { istInput } from '@/lib/automation/planning';

type Props = { d: Dashboard; busy: boolean; save: (body: object) => Promise<boolean> };
function when(value: string | null) {
  return value
    ? new Date(value).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      })
    : '—';
}
function Schedule({ d, busy, save, kind }: { kind: 'drafts' | 'freshness' } & Props) {
  const c = d.cloud!;
  const [cadence, set] = useState(c[kind]);
  const [date, change] = useState(() =>
    istInput(c[kind === 'drafts' ? 'drafts_at' : 'freshness_at'] ?? Date.now() + 3600000),
  );
  return (
    <form
      className="au-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save({
          action: kind,
          cadence,
          at: cadence === 'off' ? null : new Date(date + ':00+05:30').toISOString(),
        });
      }}
    >
      <label>
        {kind === 'drafts' ? 'Draft series' : 'Freshness review'}
        <select value={cadence} onChange={(e) => set(e.target.value as CloudStatus['drafts'])}>
          {['off', 'daily', 'weekly', 'monthly'].map((x) => (
            <option key={x} value={x}>
              {x[0].toUpperCase() + x.slice(1)}
            </option>
          ))}
        </select>
      </label>
      {cadence !== 'off' && (
        <label>
          Next run · IST
          <input required type="datetime-local" value={date} onChange={(e) => change(e.target.value)} />
        </label>
      )}
      <small>
        {kind === 'drafts'
          ? 'Takes one eligible series brief per run, oldest first. Empty slots are skipped.'
          : 'Flags published articles older than 180 days for your review. No automatic edits.'}
      </small>
      <button disabled={busy} className="s-btn">
        {kind === 'drafts' ? 'Save series' : 'Save review'}
      </button>
    </form>
  );
}
export function CloudPanel(props: Props) {
  const { d, save, busy } = props,
    c = d.cloud;
  if (!c) return null;
  const series = d.plans.filter((p) => p.series && p.state === 'scheduled').length;
  return (
    <section className="s-box au-stack au-cloud">
      <div className="au-row">
        <h2>
          <Cloud /> Cloud automation
        </h2>
        <span className="au-badge">{d.paused ? 'Paused' : c.armed ? 'Clock active' : 'Standby'}</span>
      </div>
      <div className="au-metrics">
        <div>
          <small>Last success · IST</small>
          <b>{when(c.last)}</b>
        </div>
        <div>
          <small>Next check · IST</small>
          <b>{d.paused ? 'Paused' : c.next ? when(c.next) : c.pending ? 'In progress' : 'Unscheduled'}</b>
        </div>
        <div>
          <small>Groq requests today</small>
          <b>{c.today} / 12</b>
        </div>
        <div>
          <small>Edge requests this month</small>
          <b>{c.calls} / 1,000</b>
        </div>
      </div>
      <small>
        {d.month} / {d.controls.monthly_limit} generation attempts this month, including retries. Only
        requests reaching Groq count toward provider usage. Last worker contact · {when(c.seen)} IST ·{' '}
        {c.requests} Groq {c.requests === 1 ? 'request' : 'requests'} this month ·{' '}
        {c.tokens.toLocaleString('en-IN')} reported tokens · {((c.calls / 500000) * 100).toFixed(4)}% of the
        shared Free Edge allowance. Other services and direct calls are excluded.
      </small>
      <details>
        <summary>
          <CalendarDays /> Schedules · {series} series briefs · {c.reminders.length} reminders
        </summary>
        <div className="au-pair">
          <Schedule {...props} kind="drafts" key={'drafts' + c.drafts_at} />
          <Schedule {...props} kind="freshness" key={'freshness' + c.freshness_at} />
        </div>
        <small>
          Research · {d.controls.cadence} · Edit research and limits in Preferences. Last freshness check ·{' '}
          {when(c.checked)} IST
        </small>
        {c.reminders.map((r) => (
          <a className="s-btn" key={r.id} href={'/admin/write/' + r.id}>
            {r.title} · Review
          </a>
        ))}
      </details>
      <details>
        <summary>
          <History /> Cloud history · {c.history.length} recent tasks
        </summary>
        {!c.history.length && <p>No cloud tasks have run yet.</p>}
        {c.history.map((r) => (
          <article className="plan-line" key={r.id}>
            <div>
              <b>
                {r.kind} · {r.state}
              </b>
              <small>
                {when(r.finished ?? r.started ?? r.scheduled)} IST · {r.attempts} of 3 attempts
              </small>
              {r.calls
                ?.filter((h) => h.error)
                .map((h) => (
                  <p key={h.at}>
                    {when(h.at)} · {h.error}
                  </p>
                ))}
              {r.last_error && !r.calls?.some((h) => h.error === r.last_error) && <p>{r.last_error}</p>}
              {r.state === 'pending' && (
                <small>
                  <Clock3 /> Next attempt · {when(r.due)} IST
                </small>
              )}
            </div>
            {r.kind !== 'draft' && r.state === 'failed' && r.attempts < 3 && (
              <button
                className="s-btn"
                disabled={busy || d.paused}
                onClick={() => void save({ action: 'repeat', task: r.id })}
              >
                Retry
              </button>
            )}
          </article>
        ))}
      </details>
      <small>Private drafts only. A Free Supabase project can pause after a week of inactivity.</small>
    </section>
  );
}
