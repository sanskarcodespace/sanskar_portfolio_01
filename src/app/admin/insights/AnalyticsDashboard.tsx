'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FlaskConical,
  Eye,
  UsersRound,
  MousePointer2,
  Timer,
  RefreshCw,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import {
  summary,
  download,
  pageName,
  periodText,
  names,
  todayIST,
  shift,
  type Report,
  type Pair,
} from '@/lib/analytics/report';
import { Change, Counter, Distribution, Empty, Trend } from './Charts';
import './analytics.css';

const choices = ['Today', 'Yesterday', '7 days', '30 days', '90 days', 'Custom'];
const icons = [Eye, UsersRound, MousePointer2, Timer];
function range(preset: string, today: string) {
  const end = preset === 'Yesterday' ? shift(today, -1) : today;
  return { start: shift(end, 1 - (parseInt(preset) || 1)), end };
}
function Table({
  title,
  rows,
  columns = ['Views'],
  empty,
}: {
  title: string;
  rows: [string, ...number[]][];
  columns?: string[];
  empty: string;
}) {
  return (
    <section className="s-box an-table">
      <header>
        <h2>{title}</h2>
      </header>
      {rows.length ? (
        <div>
          <table aria-label={title}>
            <thead>
              <tr>
                <th>{columns[0] === 'Count' ? 'Action' : 'Content'}</th>
                {columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, ...counts]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {counts.map((n, i) => (
                    <td key={i}>{n.toLocaleString('en-IN')}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>{empty}</Empty>
      )}
    </section>
  );
}
function Insights({ report }: { report: Report }) {
  const stats = useMemo(() => summary(report), [report]);
  const { current, previous } = stats,
    { ai } = current;
  const pages = current.group('page'),
    projects = pages.filter(([p]) => p.startsWith('/projects/')),
    articles = pages.filter(([p]) => p.startsWith('/articles/'));
  const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
  const details = [
    ['Conversations', ai.starts],
    ['Questions', ai.questions],
    ['AI success', ai.success === null ? '—' : ai.success + '%'],
    ['Fallbacks', ai.fallback],
    ['Avg. response', ai.latency === null ? '—' : ai.latency + ' ms'],
    ['Article interactions', ai.related],
    ['Errors', ai.errors],
    ['Cancelled', ai.cancelled],
  ];
  return (
    <>
      <div className="an-context">
        <span>
          {report.stream === 'test' ? <FlaskConical /> : <Eye />}
          {report.stream === 'test' ? 'Local test traffic only' : 'Production traffic'}
          {!report.enabled ? ' · Collection off' : ''}
        </span>
        <p>
          {periodText(report.start, report.end)} IST{' '}
          {report.comparable && <> · vs {periodText(report.prior, shift(report.start, -1))}</>}
        </p>
      </div>
      {!current.hasData && (
        <div className="an-note">
          <b>{report.enabled ? 'No events for these dates.' : 'Collection is disabled.'}</b>{' '}
          {report.stream === 'test'
            ? 'Only signed-out visitors who start a local test are counted.'
            : 'Real visitor tracking awaits approval.'}
        </div>
      )}
      <div className="an-kpis">
        {names.map((name, i) => {
          const Icon = icons[i];
          return (
            <section key={name} className="s-box">
              <header>
                {name}
                <Icon />
              </header>
              <Counter value={current.values[i]} index={i} />
              <Change
                index={i}
                value={current.values[i]}
                prior={previous.values[i]}
                available={report.comparable}
              />
            </section>
          );
        })}
      </div>
      <div className="an-duo">
        <Trend stats={stats} compare={report.comparable} />
        <Distribution label="Traffic sources" rows={current.group('source')} />
      </div>
      <div className="an-thirds">
        <Distribution label="Devices" rows={current.group('device')} ring />
        <Distribution label="Browsers" rows={current.group('browser')} />
        <Distribution
          label="Countries"
          rows={current.group('country').map(([k, n]): Pair => [countryNames.of(k) || k, n])}
          empty="No country data. Local tests do not use IP lookup."
        />
      </div>
      <div className="an-thirds">
        <Table
          title="Most visited pages"
          rows={pages.map(([key, n]) => [pageName(key), n])}
          empty="No page views recorded."
        />
        <Table
          title="Popular projects"
          columns={['Visits', 'Doors']}
          rows={Array.from(
            new Set([...projects.map(([p]) => p.slice(10)), ...current.group('door').map(([p]) => p)]),
          ).map((slug) => [
            pageName('/projects/' + slug),
            current.get('page', '/projects/' + slug),
            current.get('door', slug),
          ])}
          empty="No project visits or door opens."
        />
        <Table
          title="Most-read articles"
          columns={['Views', 'Ends']}
          rows={articles.map(([key, n]) => [pageName(key), n, current.get('reads', key)])}
          empty="Views of published articles appear here."
        />
      </div>
      <div className="an-two">
        <Table
          title="Portfolio interactions"
          columns={['Count']}
          rows={current.actions.filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])}
          empty="No interactions for these dates."
        />
        <section className="s-box an-ai">
          <header>
            <h2>Ask Sanskar</h2>
            <Sparkles />
          </header>
          {!ai.questions && !current.group('outcome').length ? (
            <Empty>Conversation statistics appear after a question.</Empty>
          ) : (
            <>
              <dl>
                {details.map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <p>
                AI success counts generated and cached AI answers out of all resolved attempts, including
                errors. Cancelled requests are excluded. Fallbacks are guide responses. Timing measures
                completed replies.
              </p>
            </>
          )}
        </section>
      </div>
      <p className="an-method">
        Visitor estimates sum unique browsers per day. Sessions restart after 30 minutes idle, at midnight IST
        or in a new tab. Engagement is average active time per session. Ends count reaching the end of an
        article. Clicks and drafts do not confirm sent enquiries or bookings.
      </p>
    </>
  );
}
export default function AnalyticsDashboard() {
  const today = todayIST();
  const [stream, select] = useState<'test' | 'live'>('test');
  const [preset, choose] = useState('7 days');
  const [custom, dates] = useState(() => range('7 days', today));
  const [reload, update] = useState(0);
  const [result, set] = useState<{ key: string; report?: Report; error?: string }>();
  const { start, end } = preset === 'Custom' ? custom : range(preset, today);
  const valid = start && end && start <= end && end <= today && start >= shift(today, -179);
  const params = new URLSearchParams({ stream, start, end }).toString(),
    key = params + ':' + reload;
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    fetch('/api/admin/analytics?' + params, { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        if (response.status === 401) {
          location.replace('/admin/login');
          return;
        }
        if (!response.ok) throw Error();
        const report = await response.json();
        if (!controller.signal.aborted) set({ key, report });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          set({ key, error: 'Unable to load analytics. Refresh to try again.' });
      });
    return () => controller.abort();
  }, [key, params, valid]);
  const report = result?.key === key ? result.report : undefined;
  return (
    <div className="an">
      <div className="an-tools">
        <div className="an-presets" role="group" aria-label="Date range">
          {choices.map((label) => (
            <button key={label} aria-pressed={label === preset} onClick={() => choose(label)}>
              {label}
            </button>
          ))}
        </div>
        <div className="an-controls">
          <select
            aria-label="Traffic environment"
            value={stream}
            onChange={(e) => select(e.target.value === 'live' ? 'live' : 'test')}
          >
            <option value="test">Local test</option>
            <option value="live">Production</option>
          </select>
          <button
            className="s-btn"
            title="Refresh analytics"
            aria-label="Refresh analytics"
            onClick={() => update((v) => v + 1)}
          >
            <RefreshCw />
          </button>
          <button
            className="s-btn s-solid"
            disabled={!report?.rows.some((r) => r.day >= start)}
            onClick={() => report && download(report)}
          >
            <Download />
            CSV
          </button>
        </div>
      </div>
      {preset === 'Custom' && (
        <div className="an-custom">
          {(['start', 'end'] as const).map((k) => (
            <label key={k}>
              {k === 'start' ? 'From' : 'To'}
              <input
                type="date"
                min={shift(today, -179)}
                max={today}
                value={custom[k]}
                onChange={(e) => dates({ ...custom, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
      )}
      {!valid ? (
        <p role="alert">Choose an ordered date range within the last 180 days.</p>
      ) : result?.key !== key ? (
        <p role="status">Loading analytics…</p>
      ) : !report ? (
        <p role="alert">{result.error}</p>
      ) : (
        <Insights report={report} />
      )}
      {report?.stream === 'test' && report.enabled && (
        <p className="an-help">
          Copy the{' '}
          <a href="/?analytics=test" target="_blank" rel="noopener noreferrer">
            test link <ArrowUpRight />
          </a>{' '}
          into a signed-out private window and choose Start test. Admin sessions are excluded.
        </p>
      )}
    </div>
  );
}
