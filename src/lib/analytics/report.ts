import { actions } from './events';
import { projects } from '@/lib/projects';

const DAY = 86400000;
export const todayIST = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export const shift = (d: string, n: number) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
export const distance = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
export const dateText = (day: string) =>
  new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const periodText = (from: string, to: string) =>
  from === to ? dateText(from) : dateText(from) + ' – ' + dateText(to);
export const metrics = ['views', 'visitors', 'sessions', 'engaged'] as const;
export const names = ['Page views', 'Est. visitors', 'Sessions', 'Avg. engagement'];
export const pretty = (value: number, index: number) =>
  index === 3
    ? (value >= 60 ? Math.floor(value / 60) + 'm ' : '') + (value % 60) + 's'
    : value.toLocaleString('en-IN');
export type Row = { day: string; hour: number; metric: string; label: string; value: number };
export type Report = {
  start: string;
  end: string;
  prior: string;
  stream: 'test' | 'live';
  comparable: boolean;
  rows: Row[];
  enabled: boolean;
};
export type Pair = [string, number];
export function pageName(path: string) {
  const project = projects.find((p) => path === '/projects/' + p.slug);
  return (
    project?.name ||
    (path === '/'
      ? 'Homepage'
      : path === '/articles'
        ? 'Article catalogue'
        : path.replace('/articles/', '').replaceAll('-', ' '))
  );
}
export function summary(report: Report) {
  const { rows, start, end, prior } = report;
  const span = distance(start, end) + 1;
  function period(begin: string, last: string) {
    const selected = rows.filter((r) => r.day >= begin && r.day <= last);
    const totals: Record<string, number> = {};
    const buckets = Array.from({ length: span === 1 ? 24 : span }, (_, i) => ({
      label: span === 1 ? String(i).padStart(2, '0') + ':00' : dateText(shift(begin, i)),
      values: [0, 0, 0, 0],
    }));
    const groups = new Map<string, Map<string, number>>();
    for (const { metric, day, hour, label, value } of selected) {
      const group = groups.get(metric) ?? new Map<string, number>();
      group.set(label, (group.get(label) ?? 0) + value);
      groups.set(metric, group);
      totals[metric] = (totals[metric] ?? 0) + value;
      const i = metrics.findIndex((m) => m === metric);
      if (i >= 0) buckets[span === 1 ? hour : distance(begin, day)].values[i] += value;
    }
    function get(key: string, label = '') {
      return groups.get(key)?.get(label) ?? 0;
    }
    function group(key: string): Pair[] {
      return Array.from(groups.get(key) ?? new Map<string, number>()).sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
      );
    }
    const values = metrics.map((k) => get(k));
    const avg = (a: number, b: number) => (b ? Math.round(a / b) : 0);
    values[3] = avg(values[3], values[2]);
    const completed = (totals.outcome || 0) - get('outcome', 'cancelled') - get('outcome', 'error');
    const ai = get('outcome', 'groq') + get('outcome', 'cached');
    const attempts = completed + get('outcome', 'error');
    return {
      get,
      values,
      group,
      buckets,
      hasData: selected.length > 0,
      actions: Object.entries(actions).map(([key, label]): Pair => [label, get('action', key)]),
      ai: {
        questions: get('action', 'question'),
        starts: get('starts'),
        ai,
        success: attempts ? Math.round((100 * ai) / attempts) : null,
        fallback: completed - ai,
        latency: completed ? avg(get('latency'), completed) : null,
        related: get('related'),
        errors: get('outcome', 'error'),
        cancelled: get('outcome', 'cancelled'),
      },
    };
  }
  return { current: period(start, end), previous: period(prior, shift(start, -1)) };
}
export function download(report: Report) {
  const { stream, start, end, rows } = report;
  const quote = (s: string | number) =>
    '"' +
    String(s)
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const body = [
    ['Traffic', 'Day (IST)', 'Hour (IST)', 'Metric', 'Label', 'Value'],
    ...rows
      .filter((r) => r.day >= start)
      .map((r) => [
        stream,
        r.day,
        metrics.some((k) => k === r.metric) ? r.hour : '',
        r.metric,
        r.label,
        r.value,
      ]),
  ]
    .map((r) => r.map(quote).join(','))
    .join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', body], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'portfolio-' + stream + '-' + start + '-' + end + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
