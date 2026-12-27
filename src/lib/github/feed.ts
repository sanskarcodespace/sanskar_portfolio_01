import 'server-only';
import { media, type Site } from '../cms/model';
import { repoKey } from './key';
import { githubState } from './cache';
import { zero, type Feed, type State, type Counts, type Card } from './types';

const studies: Record<string, string> = {
  fitsnap: 'journal',
  'halima-fitness-club': 'halima',
  'sanskar-studio': 'studio',
};
export function projectFeed(site: Site, state: State): Feed | null {
  const page = site.gitPage[0],
    raw = state.snapshot;
  if (!page || !raw || raw.login !== page.username.toLowerCase()) return null;
  const blocked = new Set(page.omitted?.split(','));
  const rules = new Map(site.repoRules.map((r, i) => [r.name.toLowerCase(), { r, i }]));
  const key = (name: string) => raw.login + '/' + name.toLowerCase();
  const rank = (c: Card) => rules.get(key(c.name))?.i ?? Infinity;
  const calendar: Record<string, Counts> = {},
    totals = zero();
  const repos: Card[] = [];
  for (const repo of raw.repos) {
    const fullName = key(repo.name);
    if (blocked.has(repoKey(fullName))) continue;
    const row = rules.get(fullName)?.r;
    const project =
      site.projects.find((p) => p.id === row?.project) ||
      site.projects.find(
        (p) => p.github.toLowerCase().replace(/\/$/, '') === 'https://github.com/' + fullName,
      );
    const shot =
      project && Object.hasOwn(studies, project.id)
        ? '/studies/' + studies[project.id] + '-small.webp'
        : '';
    const image = media(site, row?.thumbnail || project?.thumbnail || '');
    const activity = zero();
    repos.push({
      ...repo,
      activity,
      project: project?.slug || '',
      projectName: project?.name || '',
      featured: row ? row.featured === '1' : !!project,
      description: row?.description || project?.summary || repo.description,
      thumbnail: image ? image + '?w=704' : shot,
      // An approved case study can intentionally withhold a GitHub homepage URL.
      live: row?.live || (project ? project.live : repo.live),
    });
    for (const [date, counts] of Object.entries(raw.calendar[repo.id] || {})) {
      const cell = (calendar[date] ??= zero());
      for (const kind of ['commits', 'issues', 'pulls'] as const) {
        activity[kind] += counts[kind];
        cell[kind] += counts[kind];
        totals[kind] += counts[kind];
      }
    }
  }
  repos.sort(
    (a, b) =>
      rank(a) - rank(b) || Number(b.featured) - Number(a.featured) || b.updated.localeCompare(a.updated),
  );
  const shown = new Set(repos.map((p) => p.name));
  return {
    login: raw.login,
    at: raw.at,
    repos,
    calendar,
    totals,
    events: raw.events.filter((e) => shown.has(e.repository)),
    partial: raw.partial,
    filtered: repos.length !== raw.repos.length,
    error: state.error,
  };
}
export async function readFeed(site: Site) {
  const config = site.gitPage[0];
  if (!config) return null;
  const state = await githubState(config.username, Number(config.interval));
  return projectFeed(site, state);
}
