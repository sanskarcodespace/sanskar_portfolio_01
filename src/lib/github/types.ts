export const accountPattern = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
export const repoPattern = /^(?!\.{1,2}$)[a-z\d._-]{1,100}$/i;
export const day = 86400000;
export const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10);
export const calendarDays = 365;
export type Counts = { commits: number; issues: number; pulls: number };
export const zero = (): Counts => ({ commits: 0, issues: 0, pulls: 0 });
export const sum = (c: Counts) => c.commits + c.issues + c.pulls;
export const quantity = (n: number, unit: string, plural = unit + 's') =>
  n + ' ' + (n === 1 ? unit : plural);
export function breakdown(c: Counts) {
  return (
    quantity(c.commits, 'indexed commit') +
    ', ' +
    quantity(c.pulls, 'pull request') +
    ' and ' +
    quantity(c.issues, 'issue')
  );
}
export type Repository = {
  id: number;
  name: string;
  description: string;
  live: string;
  language: string;
  bytes: Record<string, number> | null;
  stars: number;
  forks: number;
  fork: boolean;
  archived: boolean;
  updated: string;
  pushed: string | null;
};
export type Activity = { repository: string; action: string; time: string };
export type Quota = { limit: number; remaining: number; reset: number };
export type Snapshot = {
  login: string;
  at: number;
  repos: Repository[];
  events: Activity[];
  calendar: Record<string, Record<string, Counts>>;
  partial: string[];
};
export type State = {
  snapshot?: Snapshot;
  attempted: number;
  retry: number;
  error?: string;
  calls: number;
  limits: Record<string, Quota>;
};
export type Card = Repository & {
  activity: Counts;
  featured: boolean;
  thumbnail: string;
  project: string;
  projectName: string;
};
export type Feed = {
  login: string;
  at: number;
  repos: Card[];
  events: Activity[];
  partial: string[];
  error?: string;
  calendar: Record<string, Counts>;
  totals: Counts;
  filtered: boolean;
};
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
export const dateText = (t: number | string) => dateFormatter.format(new Date(t));
export function stamp(t: number) {
  const d = new Date(t);
  return dateText(t) + ' · ' + d.toISOString().slice(11, 16) + ' UTC';
}
export function languages(repos: Repository[]) {
  const bytes = new Map<string, number>();
  for (const repo of repos)
    for (const [language, count] of Object.entries(repo.bytes || {}))
      if (count > 0) bytes.set(language, (bytes.get(language) || 0) + count);
  return [...bytes].sort((a, b) => b[1] - a[1]);
}
export function summary({ at, totals, calendar, partial, error, filtered, login, repos }: Feed) {
  return {
    at,
    totals,
    calendar,
    partial,
    error,
    filtered,
    login,
    count: repos.length,
    stars: repos.reduce((n, r) => n + r.stars, 0),
    forks: repos.reduce((n, r) => n + r.forks, 0),
  };
}
