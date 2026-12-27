import 'server-only';
import { z } from 'zod';
import {
  accountPattern,
  repoPattern,
  calendarDays,
  day,
  isoDay,
  zero,
  type Repository,
  type State,
  type Activity,
  type Snapshot,
  type Counts,
} from './types';

const profile = z.object({ login: z.string(), id: z.number() });
const timestamp = z.iso.datetime();
const count = z.int().nonnegative();
const repository = z.object({
  id: count,
  name: z.string().regex(repoPattern),
  private: z.literal(false),
  visibility: z.literal('public'),
  owner: profile,
  language: z.string().nullable(),
  description: z.string().nullable(),
  homepage: z.string().nullish(),
  pushed_at: timestamp.nullable(),
  updated_at: timestamp,
  stargazers_count: count,
  forks_count: count,
  fork: z.boolean(),
  archived: z.boolean(),
});
const event = z.object({
  public: z.literal(true),
  type: z.string(),
  created_at: timestamp,
  repo: z.object({ id: count }),
  actor: profile,
});
const actions: Record<string, string> = {
  PushEvent: 'Pushed changes',
  CreateEvent: 'Created a ref or repository',
  DeleteEvent: 'Deleted a ref',
  PullRequestEvent: 'Updated a pull request',
  PullRequestReviewEvent: 'Reviewed a pull request',
  PullRequestReviewCommentEvent: 'Commented on a review',
  IssuesEvent: 'Updated an issue',
  IssueCommentEvent: 'Posted a comment',
  ReleaseEvent: 'Updated a release',
  ForkEvent: 'Forked a repository',
  PublicEvent: 'Made a repository public',
  CommitCommentEvent: 'Commented on a commit',
};
const results = z.object({
  incomplete_results: z.boolean(),
  total_count: count,
  items: z.array(z.unknown()),
});
const commit = z.object({
  sha: z.string(),
  author: profile.nullable(),
  repository: z.object({ id: count, private: z.literal(false) }),
  commit: z.object({ author: z.object({ date: z.iso.datetime({ offset: true }) }).nullable() }),
});
const issue = z.object({
  id: count,
  user: profile.nullable(),
  repository_url: z.string(),
  created_at: timestamp,
  pull_request: z.unknown().optional(),
});
function publicLink(value: string | null | undefined) {
  if (!value) return '';
  try {
    const u = new URL(value);
    if (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      u.hostname.includes('.') &&
      !/^(?:[0-9.]+|.*\.(?:local|localhost|internal|test))$/i.test(u.hostname)
    )
      return u.href;
  } catch {}
  return '';
}
const minute = 60000;
const lower = (s: string) => s.toLowerCase();
class GitError extends Error {
  constructor(
    message: string,
    readonly retry = 0,
  ) {
    super(message);
  }
}

// Anonymous by design. Only retain display fields, counts and public dates.
export async function syncPublic(login: string, previous?: State, request = fetch): Promise<State> {
  if (!accountPattern.test(login)) throw Error('Invalid account');
  const now = Date.now();
  const prior = previous?.snapshot?.login === login ? previous.snapshot : undefined;
  const status: State = { attempted: now, calls: 0, limits: {}, retry: 0 };
  const partial = new Set<string>();
  const signal = AbortSignal.timeout(20500);
  async function get(path: string) {
    if (status.calls >= 30 || signal.aborted) throw new GitError('Sync budget reached');
    status.calls++;
    const res = await request('https://api.github.com/' + path, {
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(6500)]),
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Sanskar-Portfolio' },
    });
    const h = res.headers,
      resource = path.startsWith('search/') ? 'search' : 'core';
    const limit = Number(h.get('x-ratelimit-limit')),
      remaining = Number(h.get('x-ratelimit-remaining')),
      reset = Number(h.get('x-ratelimit-reset')) * 1000;
    if (limit && reset) status.limits[resource] = { limit, remaining, reset };
    if ([403, 429].includes(res.status))
      throw new GitError(
        'GitHub request limit reached',
        Math.max(
          remaining === 0 ? reset : 0,
          Date.now() + Math.max(60, Number(h.get('retry-after')) || 0) * 1000,
        ),
      );
    if (res.status === 404) throw new GitError('Public resource unavailable');
    if (!res.ok) throw new GitError('GitHub is temporarily unavailable');
    return { body: (await res.json()) as unknown, more: /rel="next"/.test(h.get('link') || '') };
  }
  let verified: Repository[] | undefined;
  try {
    const repos: Repository[] = [];
    let ownerId = 0;
    for (let page = 1; page <= 3; page++) {
      const { body, more } = await get(
        'users/' + login + '/repos?type=owner&sort=pushed&per_page=100&page=' + page,
      );
      for (const value of z.array(z.unknown()).parse(body)) {
        const row = repository.safeParse(value);
        if (!row.success || lower(row.data.owner.login) !== login) {
          partial.add('repositories');
          continue;
        }
        const r = row.data;
        if (!ownerId) ownerId = r.owner.id;
        if (ownerId !== r.owner.id || repos.some((p) => p.id === r.id)) continue;
        const match = prior?.repos.find(
          (p) => p.id === r.id && p.pushed === r.pushed_at && p.updated === r.updated_at,
        );
        repos.push({
          id: r.id,
          name: r.name,
          description: (r.description || '').slice(0, 420),
          live: publicLink(r.homepage),
          language: r.language || '',
          bytes: r.language ? match?.bytes || null : {},
          stars: r.stargazers_count,
          forks: r.forks_count,
          fork: r.fork,
          archived: r.archived,
          updated: r.updated_at,
          pushed: r.pushed_at,
        });
      }
      if (!more) break;
      if (page === 3) partial.add('repositories');
    }
    verified = repos;
    const calendar: Snapshot['calendar'] = {},
      events: Activity[] = [];
    if (repos.length) {
      const byId = new Map(repos.map((r) => [r.id, r]));
      const byURL = new Map(
        repos.map((r) => ['https://api.github.com/repos/' + login + '/' + lower(r.name), r]),
      );
      const from = isoDay(now - (calendarDays - 1) * day);
      for (const key of ['commits', 'issues'] as const) {
        const seen = new Set<string>();
        for (let page = 1; page <= 3; page++) {
          const q =
            'author:' +
            login +
            ' is:public ' +
            (key === 'commits' ? 'author-date' : 'created') +
            ':>=' +
            from;
          const { body, more } = await get(
            'search/' + key + '?q=' + encodeURIComponent(q) + '&per_page=100&page=' + page,
          );
          const data = results.parse(body);
          if (data.incomplete_results) partial.add(key);
          for (const item of data.items) {
            let r: Repository | undefined, date: string | undefined, id: string, kind: keyof Counts;
            if (key === 'commits') {
              const c = commit.safeParse(item);
              if (!c.success) {
                partial.add(key);
                continue;
              }
              if (c.data.author?.id !== ownerId) continue;
              r = byId.get(c.data.repository.id);
              date = c.data.commit.author?.date;
              id = c.data.sha;
              kind = 'commits';
            } else {
              const i = issue.safeParse(item);
              if (!i.success) {
                partial.add(key);
                continue;
              }
              if (i.data.user?.id !== ownerId) continue;
              r = byURL.get(lower(i.data.repository_url));
              date = i.data.created_at;
              id = String(i.data.id);
              kind = i.data.pull_request ? 'pulls' : 'issues';
            }
            if (!r || r.fork || !date || seen.has(id)) continue;
            const dayKey = isoDay(Date.parse(date));
            if (dayKey < from || dayKey > isoDay(now)) continue;
            seen.add(id);
            const days = (calendar[String(r.id)] ??= {});
            const value = (days[dayKey] ??= zero());
            value[kind]++;
          }
          if (!more) {
            if (data.total_count > 100 * (page - 1) + data.items.length) partial.add(key);
            break;
          }
          if (page === 3) partial.add(key);
        }
      }
      const activity = await get('users/' + login + '/events/public?per_page=100');
      for (const v of z.array(z.unknown()).parse(activity.body)) {
        const result = event.safeParse(v);
        if (!result.success) continue;
        const e = result.data,
          repo = byId.get(e.repo.id);
        if (e.actor.id !== ownerId || !repo || !Object.hasOwn(actions, e.type)) continue;
        events.push({ repository: repo.name, action: actions[e.type], time: e.created_at });
      }
      for (const r of repos) {
        if (r.fork || r.bytes) continue;
        if (status.calls >= 24 || status.limits.core?.remaining < 4 || Date.now() - now > 15500) {
          partial.add('languages');
          break;
        }
        try {
          const { body } = await get('repos/' + login + '/' + encodeURIComponent(r.name) + '/languages');
          r.bytes = z.record(z.string(), count).parse(body);
        } catch (e) {
          if (e instanceof GitError && e.message === 'Public resource unavailable') {
            repos.splice(repos.indexOf(r), 1);
          } else if (prior || (e instanceof GitError && e.retry)) throw e;
          partial.add('languages');
          break;
        }
      }
    }
    status.snapshot = { login, at: Date.now(), repos, calendar, events, partial: [...partial] };
  } catch (e) {
    status.retry = Math.max(Date.now() + 10 * minute, e instanceof GitError ? e.retry : 0);
    status.error = e instanceof GitError ? e.message : 'GitHub could not be reached';
    if (prior && !(status.error === 'Public resource unavailable' && !verified)) {
      const stillPublic = verified && new Set(verified.map((r) => r.id + ':' + r.name));
      status.snapshot = stillPublic
        ? { ...prior, repos: prior.repos.filter((p) => stillPublic.has(p.id + ':' + p.name)) }
        : prior;
    }
  }
  return status;
}
