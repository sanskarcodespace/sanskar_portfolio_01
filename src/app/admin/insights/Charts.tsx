import { useEffect, useId, useState } from 'react';
import { ChartSpline, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { names, pretty, type Pair, type summary } from '@/lib/analytics/report';

type Stats = ReturnType<typeof summary>;
const colors = ['var(--s-green)', '#c08a41', '#769db3', '#9b82ad', '#8eae85'];
export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="an-empty">
      <ChartSpline />
      {children}
    </div>
  );
}
export function Counter({ value, index }: { value: number; index: number }) {
  const [count, set] = useState(value);
  useEffect(() => {
    if (!value || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      set(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    function step(now: number) {
      const p = Math.min(1, Math.max(0, (now - start) / 540));
      set(Math.round(value * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <strong aria-label={pretty(value, index)}>
      <span aria-hidden>{pretty(count, index)}</span>
    </strong>
  );
}
export function Change({
  index,
  value,
  prior,
  available,
}: {
  index: number;
  value: number;
  prior: number;
  available: boolean;
}) {
  if (!available) return <small>Comparison unavailable</small>;
  if (!prior) return <small>{value ? 'No prior activity' : 'No change'}</small>;
  const diff = Math.round((value / prior - 1) * 100);
  const Arrow = diff > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <small className="an-change">
      <span data-direction={Math.sign(diff)}>
        {!!diff && <Arrow />}
        {Math.abs(diff)}%
      </span>{' '}
      vs {pretty(prior, index)}
    </small>
  );
}
export function Trend({ stats, compare }: { stats: Stats; compare: boolean }) {
  const [metric, pick] = useState(0);
  const [hover, focus] = useState<number | null>(null);
  const id = useId();
  const { current, previous } = stats;
  const a = current.buckets.map((b) => b.values[metric]);
  const b = previous.buckets.map((b) => b.values[metric]);
  const max = Math.max(...a, ...b),
    top = Math.ceil(max / 4) * 4 || 4;
  const count = a.length;
  const x = (i: number) => (1000 * i) / (count - 1),
    y = (val: number) => 200 - (val / top) * 196;
  const curve = (v: number[]) => v.map((n, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(n)).join(' ');
  const line = curve(a);
  function pointer(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    focus(Math.max(0, Math.min(count - 1, Math.round(((e.clientX - r.left) / r.width) * (count - 1)))));
  }
  const i = hover === null ? null : Math.min(hover, count - 1);
  const ticks = Array.from({ length: Math.min(6, count) }, (_, j) =>
    Math.round((j * (count - 1)) / (Math.min(6, count) - 1)),
  );
  return (
    <section className="s-box an-trend">
      <header>
        <h2>Traffic over time</h2>
        <select aria-label="Chart metric" value={metric} onChange={(e) => pick(Number(e.target.value))}>
          {names.slice(0, 3).map((n, j) => (
            <option key={n} value={j}>
              {n}
            </option>
          ))}
        </select>
      </header>
      <div className="an-legend">
        <span>Selected</span>
        {compare && <span>Previous</span>}
      </div>
      {max === 0 ? (
        <Empty>No traffic for these dates.</Empty>
      ) : (
        <>
          <div
            className="an-plot"
            role="slider"
            aria-label={names[metric] + ' by time'}
            aria-valuemin={1}
            aria-valuemax={count}
            aria-valuenow={(i ?? 0) + 1}
            aria-valuetext={
              current.buckets[i ?? 0].label + ' · ' + a[i ?? 0] + (compare ? ', previously ' + b[i ?? 0] : '')
            }
            tabIndex={0}
            onFocus={() => focus((v) => v ?? 0)}
            onBlur={() => focus(null)}
            onKeyDown={(e) => {
              const k = e.key;
              if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape'].includes(k)) {
                e.preventDefault();
                focus(
                  k === 'Escape'
                    ? null
                    : k === 'Home'
                      ? 0
                      : k === 'End'
                        ? count - 1
                        : Math.max(0, Math.min(count - 1, (i ?? 0) + (k === 'ArrowRight' ? 1 : -1))),
                );
              }
            }}
            onPointerMove={pointer}
            onPointerDown={pointer}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') focus(null);
            }}
          >
            {[0, 1, 2, 3, 4].map((t) => (
              <span className="an-gridline" key={t} style={{ bottom: t * 24.5 + '%' }}>
                <small>{((top * t) / 4).toLocaleString('en-IN')}</small>
              </span>
            ))}
            <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden>
              <defs>
                <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor="currentColor" stopOpacity=".27" />
                  <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
                </linearGradient>
              </defs>
              <path d={line + ' L1000 200 L0 200 Z'} fill={'url(#' + id + ')'} />
              {compare && (
                <path
                  d={curve(b)}
                  vectorEffect="non-scaling-stroke"
                  strokeDasharray="5 5"
                  fill="none"
                  stroke="#be945b"
                  strokeWidth="1.75"
                />
              )}
              <path
                d={line}
                strokeLinejoin="round"
                stroke="currentColor"
                strokeWidth="2.5"
                fill="none"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {ticks.map((t, index) => (
              <small
                key={t}
                data-minor={
                  index !== 0 && index !== ticks.length - 1 && index !== Math.floor(ticks.length / 2)
                }
                className="an-tick"
                style={{ left: x(t) / 10 + '%' }}
              >
                {current.buckets[t].label}
              </small>
            ))}
            {i !== null && (
              <div className="an-cursor" style={{ left: x(i) / 10 + '%' }}>
                <i style={{ top: y(a[i]) / 2 + '%' }} />
                <div
                  role="tooltip"
                  className="an-tip"
                  style={i >= (count - 1) / 2 ? { right: 8 } : { left: 8 }}
                >
                  <strong>{current.buckets[i].label}</strong>
                  <span>
                    {names[metric]} · {a[i]}
                  </span>
                  {compare && <span>Prior · {b[i]}</span>}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
export function Distribution({
  label,
  rows,
  ring = false,
  empty = 'No sessions recorded.',
}: {
  label: string;
  rows: Pair[];
  ring?: boolean;
  empty?: string;
}) {
  const sum = rows.reduce((n, p) => n + p[1], 0);
  let cursor = 0;
  const stops = rows.map(([, v], i) => {
    const from = cursor;
    cursor += (v / sum) * 100;
    return colors[i % colors.length] + ' ' + from + '% ' + cursor + '%';
  });
  return (
    <section className="s-box an-group">
      <header>
        <h2>{label}</h2>
        <small>Sessions</small>
      </header>
      {!sum ? (
        <Empty>{empty}</Empty>
      ) : (
        <div className={ring ? 'an-ring-row' : ''}>
          {ring && (
            <div className="an-ring" style={{ background: 'conic-gradient(' + stops.join(',') + ')' }}>
              <b>{sum.toLocaleString('en-IN')}</b>
            </div>
          )}
          <ul>
            {rows.map(([label, n], i) => (
              <li key={label} tabIndex={0} title={label + ' · ' + n + ' sessions'}>
                <div>
                  {ring && <i style={{ background: colors[i % colors.length] }} />}
                  <span>{label}</span>
                  <b>{n.toLocaleString('en-IN')}</b>
                  <small>{((100 * n) / sum).toFixed(1)}%</small>
                </div>
                {!ring && (
                  <div className="an-bar">
                    <i style={{ width: (100 * n) / sum + '%' }} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
