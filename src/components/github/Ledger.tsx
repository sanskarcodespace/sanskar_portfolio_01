'use client';
import { useMemo, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { GitBranch, ArrowUpRight } from 'lucide-react';
import {
  breakdown,
  summary,
  dateText,
  stamp,
  calendarDays,
  isoDay,
  sum,
  zero,
  day,
  type Counts,
} from '@/lib/github/types';
import { reduced } from '../profile/Motion';
import './github.css';

type Summary = ReturnType<typeof summary>;
export function NumberMark({ value }: { value: number }) {
  const target = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = target.current;
    if (!el || !value || reduced()) return;
    let frame = 0;
    const start = performance.now();
    function step(t: number) {
      const progress = Math.min(1, Math.max(0, (t - start) / 690));
      el!.textContent = String(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span ref={target}>{value}</span>;
}
function label(time: number, c: Counts) {
  const n = sum(c);
  return (
    dateText(time) +
    ' · ' +
    (n
      ? [
          c.commits && c.commits + ' commit' + (c.commits === 1 ? '' : 's'),
          c.pulls && c.pulls + ' pull request' + (c.pulls === 1 ? '' : 's'),
          c.issues && c.issues + ' issue' + (c.issues === 1 ? '' : 's'),
        ]
          .filter(Boolean)
          .join(', ')
      : 'No tracked contributions')
  );
}
function Calendar({ data }: { data: Summary }) {
  const first = Date.parse(isoDay(data.at)) - (calendarDays - 1) * day;
  const offset = new Date(first).getUTCDay();
  const width = Math.ceil((offset + calendarDays) / 7);
  const ref = useRef<HTMLDivElement>(null);
  const [selected, select] = useState<number | null>(null);
  const [focus, move] = useState(calendarDays - 1);
  const [hover, over] = useState<number | null>(null);
  const index = hover ?? selected;
  const cell = (i: number) => data.calendar[isoDay(first + i * day)] || zero();
  const labels = useMemo(
    () =>
      Array.from({ length: calendarDays }, (_, i) => {
        const time = first + i * day;
        return label(time, data.calendar[isoDay(time)] || zero());
      }),
    [data.calendar, first],
  );
  const describe = (i: number) => labels[i];

  function key(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const target: Record<string, number> = {
      ArrowLeft: i - 7,
      ArrowRight: i + 7,
      ArrowUp: i - 1,
      ArrowDown: i + 1,
      Home: 0,
      End: calendarDays - 1,
    };
    if (!Object.hasOwn(target, e.key)) return;
    e.preventDefault();
    const next = Math.min(calendarDays - 1, Math.max(0, target[e.key]));
    ref.current?.querySelectorAll('button')[next]?.focus();
  }
  const months = [],
    days = [];
  for (let i = 0; i < calendarDays; i++) {
    const date = new Date(first + i * day),
      col = Math.floor((offset + i) / 7) + 1,
      n = sum(cell(i));
    if (date.getUTCDate() === 1 && col <= width - 2)
      months.push(
        <span key={i} style={{ gridColumn: col, gridRow: 1 }}>
          {date.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })}
        </span>,
      );
    days.push(
      <button
        key={i}
        type="button"
        aria-label={describe(i)}
        aria-pressed={selected === i}
        data-level={Math.min(4, n)}
        style={{ gridColumn: col, gridRow: date.getUTCDay() + 2 }}
        tabIndex={focus === i ? 0 : -1}
        onKeyDown={(e) => key(e, i)}
        onMouseEnter={() => over(i)}
        onFocus={() => {
          move(i);
          over(i);
        }}
        onBlur={() => over(null)}
        onClick={() => {
          move(i);
          select(i === selected ? null : i);
        }}
      />,
    );
  }
  return (
    <>
      <div className="gh-scale">
        <div className="gh-days" aria-hidden="true">
          <span>Mon</span>
          <span>Wed</span>
          <span>Fri</span>
        </div>
        <div
          className="gh-scroll"
          ref={ref}
          role="group"
          aria-label="Daily contributions in UTC. Use arrow keys to explore, Enter to pin."
          onMouseLeave={() => over(null)}
        >
          <div className="gh-heat" style={{ gridTemplateColumns: 'repeat(' + width + ',minmax(0,1fr))' }}>
            {months}
            {days}
          </div>
        </div>
      </div>
      <div className="gh-key">
        <p aria-live="polite">
          {index === null ? dateText(first) + ' – ' + dateText(data.at) + ' · UTC' : describe(index)}
        </p>
        <div aria-label="Contributions per day">
          0{' '}
          {[0, 1, 2, 3, 4].map((n) => (
            <i key={n} data-level={n} />
          ))}{' '}
          4+
        </div>
      </div>
    </>
  );
}
export function Ledger({ data, compact = false }: { data: Summary; compact?: boolean }) {
  const metrics = [
    ['Public repos', data.count],
    ['Commits', data.totals.commits],
    ['Stars', data.stars],
    ['Forks', data.forks],
  ] as const;
  return (
    <section className={'gh-ledger' + (compact ? ' gh-compact' : '')} aria-label="Developer activity">
      {compact && (
        <div className="gh-head">
          <h2>On GitHub.</h2>
          <a className="folio-link" href="/github">
            Explore repositories <ArrowUpRight size={18} />
          </a>
        </div>
      )}
      <div className="gh-paper">
        <div className="gh-rings" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="gh-head">
          <div className="gh-total">
            <GitBranch aria-hidden size={25} />
            <strong>
              <NumberMark value={sum(data.totals)} />
            </strong>{' '}
            {sum(data.totals) === 1 ? 'tracked contribution' : 'tracked contributions'}
          </div>
          <dl>
            {metrics.map(([key, n]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>
                  <NumberMark value={n} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <Calendar data={data} />
      </div>
      <div className="gh-caption">
        <p>
          Partial count · {breakdown(data.totals)} by @{data.login} over 365 days. Only{' '}
          {data.filtered ? 'displayed' : 'owned'} public, non-fork repositories. Reviews excluded.
        </p>
        <p>
          {data.error ? 'Saved copy' : 'Synced'} · {stamp(data.at)}
        </p>
      </div>
      {data.error && <p role="status">{data.error}. Showing the last available data.</p>}
      {!!data.partial.length && (
        <p role="status">
          Incomplete GitHub results · {data.partial.join(', ')}. Some counts may be lower.
        </p>
      )}
    </section>
  );
}
