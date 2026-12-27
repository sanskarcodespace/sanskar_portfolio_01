'use client';
import { useCommandTarget, focusResult } from '../interactions/useCommandTarget';
import { useState } from 'react';
import { ArrowUpRight, GitCommitHorizontal, GitFork, Star, Search, Plus } from 'lucide-react';
import { breakdown, dateText, summary, languages, type Card, type Feed } from '@/lib/github/types';
import { tilt, level } from '../profile/Motion';
import { Ledger } from './Ledger';

const colours = ['#287565', '#b05832', '#547093', '#c59c4b', '#95718e', '#6d854c', '#93816c', '#768889'];
const percent = (value: number) => (value < 0.001 ? '<0.1%' : +(value * 100).toFixed(1) + '%');
const repoUrl = (login: string, name: string) => 'https://github.com/' + login + '/' + name;
function Languages({ feed, active, pick }: { feed: Feed; active: string; pick: (name: string) => void }) {
  const rows = languages(feed.repos),
    total = rows.reduce((n, row) => n + row[1], 0);
  const [hover, focus] = useState('');
  const display = rows.find(([name]) => name === (hover || active)) || rows[0];
  let from = 0;
  return (
    <section className="gh-sources">
      <p className="folio-kicker">By code size</p>
      <h2>Languages.</h2>
      {display ? (
        <>
          <div className="gh-plot">
            <div className="gh-wheel">
              <svg viewBox="-55 -55 110 110" role="group" aria-label="Code share by language">
                {rows.map(([name, bytes], i) => {
                  const share = (bytes * 100) / total,
                    offset = from;
                  from += share;
                  return (
                    <circle
                      key={name}
                      r="45"
                      pathLength="100"
                      stroke={colours[i % colours.length]}
                      strokeDasharray={share + ' ' + (100 - share)}
                      strokeDashoffset={-offset}
                      opacity={hover || active ? ((hover || active) === name ? 1 : 0.5) : 1}
                      onMouseEnter={() => focus(name)}
                      onMouseLeave={() => focus('')}
                      onClick={() => pick(name)}
                    >
                      <title>{name + ' · ' + percent(bytes / total)}</title>
                    </circle>
                  );
                })}
              </svg>
              <div>
                <strong>{percent(display[1] / total)}</strong>
                {display[0]}
              </div>
            </div>
            <div className="gh-legend">
              {rows.map(([name, bytes], i) => (
                <button
                  key={name}
                  aria-pressed={active === name}
                  onClick={() => pick(name)}
                  onMouseEnter={() => focus(name)}
                  onMouseLeave={() => focus('')}
                  onFocus={() => focus(name)}
                  onBlur={() => focus('')}
                >
                  <i style={{ background: colours[i % colours.length] }} />
                  {name}
                  <span>{percent(bytes / total)}</span>
                </button>
              ))}
            </div>
          </div>
          <p className="gh-fine">
            GitHub language bytes, excluding forks. Select a language to filter{' '}
            <a href="#repositories">repositories ↓</a>
          </p>
        </>
      ) : (
        <p className="gh-fine">No language breakdown available.</p>
      )}
    </section>
  );
}
function History({ feed }: { feed: Feed }) {
  const [limit, setLimit] = useState(4);
  return (
    <section className="gh-history">
      <p className="folio-kicker">Public events</p>
      <h2>Recent work.</h2>
      {feed.events.length ? (
        <ol>
          {feed.events.slice(0, limit).map((e, i) => (
            <li key={i}>
              <GitCommitHorizontal size={19} aria-hidden />
              <div>
                {e.action}
                <a href={repoUrl(feed.login, e.repository)} target="_blank" rel="noreferrer">
                  {e.repository} ↗
                </a>
              </div>
              <time dateTime={e.time}>{dateText(e.time)}</time>
            </li>
          ))}
        </ol>
      ) : (
        <p>No recent public events available.</p>
      )}
      {feed.events.length > 4 && (
        <button
          className="folio-link"
          onClick={() => setLimit(limit >= feed.events.length ? 4 : limit + 5)}
        >
          {limit >= feed.events.length ? 'Show fewer' : 'More activity'}
        </button>
      )}
      <p className="gh-fine">
        A selection from the latest public events. A push can contain multiple commits.
      </p>
    </section>
  );
}
function Repository({ login, r }: { login: string; r: Card }) {
  const rows = languages([r]),
    total = rows.reduce((n, row) => n + row[1], 0);
  return (
    <article
      className="gh-file"
      id={'repo-' + r.name.toLowerCase()}
      onPointerMove={tilt}
      onPointerLeave={level}
    >
      <div className="gh-file-top">
        <span data-featured={r.featured}>
          {r.featured ? 'Featured' : r.archived ? 'Archived' : r.fork ? 'Fork' : 'Repository'}
        </span>
        <span>
          <Star size={15} aria-label="Stars" />
          {r.stars}
          <GitFork size={15} aria-label="Forks" />
          {r.forks}
        </span>
      </div>
      {r.thumbnail && (
        <img src={r.thumbnail} width={704} height={400} loading="lazy" decoding="async" alt="" />
      )}
      <h3>
        <a href={repoUrl(login, r.name)} target="_blank" rel="noreferrer">
          {r.name} ↗
        </a>
      </h3>
      {r.description && <p>{r.description}</p>}
      <div className="gh-bottom">
        <small>
          {r.language && r.language + ' · '}Updated {dateText(r.updated)}
        </small>
        <details>
          <summary>
            Details <Plus size={17} />
          </summary>
          <p>
            {r.fork ? 'Fork' : r.archived ? 'Archived repository' : 'Public repository'}
            {r.pushed ? ' · Last push ' + dateText(r.pushed) : ''}
          </p>
          {!r.fork && <p>Tracked in 365 days · {breakdown(r.activity)}</p>}
          <p>
            {rows.length
              ? rows.map(([name, n]) => name + ' ' + percent(n / total)).join(' · ')
              : 'Language breakdown unavailable.'}
          </p>
        </details>
        <nav aria-label={r.name + ' links'}>
          <a href={repoUrl(login, r.name)} target="_blank" rel="noreferrer">
            GitHub ↗
          </a>
          {r.live && (
            <a href={r.live} target="_blank" rel="noreferrer">
              Live site ↗
            </a>
          )}
          {r.project && <a href={'/projects/' + r.project}>Case study →</a>}
        </nav>
      </div>
    </article>
  );
}
function Explorer({ feed }: { feed: Feed }) {
  const [language, filter] = useState(''),
    [group, setGroup] = useState('All'),
    [sort, order] = useState('Curated'),
    [query, search] = useState('');
  function reset() {
    search('');
    setGroup('All');
    filter('');
  }
  useCommandTarget('repo-', (slug) => {
    if (document.getElementById('repo-' + slug) || !feed.repos.some((r) => r.name.toLowerCase() === slug))
      return;
    reset();
    requestAnimationFrame(() =>
      focusResult(document.getElementById('repo-' + slug)?.querySelector<HTMLElement>('summary') || null),
    );
  });
  const result = feed.repos.filter(
    (r) =>
      (group !== 'Featured' || r.featured) &&
      (!language || !!r.bytes?.[language]) &&
      [r.name, r.description, r.language, r.projectName, ...Object.keys(r.bytes || {})]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  if (sort !== 'Curated')
    result.sort((a, b) =>
      sort === 'Recently updated'
        ? b.updated.localeCompare(a.updated)
        : sort === 'Most stars'
          ? b.stars - a.stars
          : sort === 'Most forks'
            ? b.forks - a.forks
            : a.name.localeCompare(b.name),
    );
  return (
    <>
      <div className="gh-desk">
        <Languages
          feed={feed}
          active={language}
          pick={(name) => {
            reset();
            filter(name === language ? '' : name);
          }}
        />
        <History feed={feed} />
      </div>
      <section id="repositories">
        <p className="folio-kicker">Source code</p>
        <div className="gh-head">
          <h2>Repositories.</h2>
          <label className="gh-search">
            <Search size={20} />
            <input
              type="search"
              value={query}
              placeholder="Search repositories"
              aria-label="Search repositories"
              onChange={(e) => search(e.target.value)}
            />
          </label>
        </div>
        <div className="folio-filters">
          {['All', 'Featured'].map((g) => (
            <button key={g} aria-pressed={group === g} onClick={() => setGroup(g)}>
              {g}
            </button>
          ))}
          <select
            value={language}
            aria-label="Filter by language"
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All languages</option>
            {languages(feed.repos).map(([name]) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <select value={sort} aria-label="Sort repositories" onChange={(e) => order(e.target.value)}>
            {['Curated', 'Recently updated', 'Most stars', 'Most forks', 'Name'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <span role="status">
            {result.length} of {feed.repos.length}
          </span>
        </div>
        <div className="gh-files">
          {result.map((r) => (
            <Repository key={r.id} r={r} login={feed.login} />
          ))}
        </div>
        {!result.length && (
          <p>
            No matching repositories.{' '}
            <button className="folio-link" onClick={reset}>
              Clear filters
            </button>
          </p>
        )}
      </section>
    </>
  );
}
export function Activity({ title, login, feed }: { title: string; login: string; feed: Feed | null }) {
  return (
    <div className="gh-page">
      <header className="gh-head gh-intro">
        <div>
          <p className="folio-kicker">Developer log</p>
          <h1>{title}</h1>
        </div>
        <a href={'https://github.com/' + login} target="_blank" rel="noreferrer">
          @{login}
          <ArrowUpRight size={25} />
        </a>
      </header>
      {feed ? (
        <>
          <Ledger data={summary(feed)} />
          {feed.repos.length ? <Explorer feed={feed} /> : <p>No public repositories to display.</p>}
        </>
      ) : (
        <p className="folio-deck" role="status">
          GitHub data is unavailable right now. You can still visit the public profile above.
        </p>
      )}
    </div>
  );
}
