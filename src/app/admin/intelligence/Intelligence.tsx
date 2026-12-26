'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ChevronRight,
  Compass,
  FilePenLine,
  LockKeyhole,
  RefreshCw,
  Search,
} from 'lucide-react';
import { areaOf, seeds, overlaps, type Idea } from '@/lib/automation/planning';
import { evaluate, kindOf, originOf, study } from '@/lib/automation/intelligence';
import type { SearchReport } from '@/lib/automation/search-console';
import { usePortfolioAdmin } from '../state';
import { send } from '../client';
import './intelligence.css';

type Snapshot = { topics: Idea[]; researched_at: string | null; connected: boolean; paused: boolean };
const tabs = ['Opportunities', 'Topic clusters', 'Action list', 'Search Console'] as const;
const kinds = ['Trending', 'Update', 'Evergreen'] as const;
const review = (id: string) => '/admin/write/' + id + '?quality=1';
function brief(topic: string, keyword: string) {
  try {
    sessionStorage.setItem('portfolio:seo-brief', JSON.stringify({ topic, keyword }));
    location.assign('/admin/automation');
  } catch {
    location.assign('/admin/automation');
  }
}
function Keywords({ guide, keyword }: { guide: ReturnType<typeof study>; keyword: string }) {
  return (
    <div className="si-words">
      <small>Suggested search intent</small>
      <b>{guide.goal}</b>
      <small>Long-tail keywords</small>
      <div className="si-pills">
        {guide.longTail.map((k) => (
          <span key={k}>{k}</span>
        ))}
      </div>
      <small>Questions to answer</small>
      {guide.questions.map((q) => (
        <button key={q} title="Start a brief for this question" onClick={() => brief(q, keyword)}>
          {q}
          <ChevronRight />
        </button>
      ))}
      <small>Suggested pillar</small>
      <b>{guide.pillar}</b>
    </div>
  );
}
function Console({ connected }: { connected: boolean }) {
  const [stats, set] = useState<SearchReport>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  async function load() {
    wait(true);
    fail(false);
    try {
      const response = await fetch('/api/admin/seo', {
        method: 'POST',
        headers: { 'X-Portfolio-Admin': '1' },
        cache: 'no-store',
      });
      if (!response.ok) throw Error();
      set(await response.json());
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  if (!connected)
    return (
      <section className="s-box si-connect">
        <LockKeyhole />
        <h2>Search Console is off</h2>
        <p>
          Search queries, impressions, clicks, CTR and average position need your permission to read a
          verified Google property. No account is connected.
        </p>
        <details>
          <summary>How access works</summary>
          <p>
            After authorisation, configure a verified property and a read-only OAuth token on the server.
            Reports load only when requested. Never paste credentials into the editor.
          </p>
        </details>
      </section>
    );
  return (
    <section className="s-box si-report">
      <h2>Google Search Console</h2>
      <button className="s-btn" disabled={busy} onClick={load}>
        {busy ? 'Loading…' : 'Load search performance'}
      </button>
      {error && <p role="alert">Unable to load performance. Check read access and retry.</p>}
      {stats && (
        <>
          <small>
            {stats.startDate} – {stats.endDate} · Pacific dates · Top rows for article URLs only. CTR
            comparisons use the returned pages weighted by impressions.
          </small>
          {(['articles', 'queries'] as const).map((key) => (
            <div key={key}>
              <h3>{key === 'articles' ? 'Article performance' : 'Queries by article'}</h3>
              {!stats[key].length ? (
                <p>No data returned for this period.</p>
              ) : (
                <div className="si-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{key === 'articles' ? 'Article' : 'Query and page'}</th>
                        <th>Clicks</th>
                        <th>Impressions</th>
                        <th>CTR</th>
                        <th>Avg. position</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats[key].map((r, i) => (
                        <tr key={i}>
                          <td>
                            {r.query && (
                              <b>
                                {r.query}
                                <br />
                              </b>
                            )}
                            <a href={r.url} rel="noreferrer" target="_blank">
                              {new URL(r.url).pathname}
                            </a>
                            {r.action && <p>{r.action}</p>}
                          </td>
                          <td>{r.clicks}</td>
                          <td>{r.impressions}</td>
                          <td>{(100 * r.ctr).toFixed(2)}%</td>
                          <td>{r.position.toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
export default function Intelligence() {
  const { data } = usePortfolioAdmin();
  const [snap, set] = useState<Snapshot>(),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  const [tab, go] = useState<(typeof tabs)[number]>('Opportunities'),
    [area, filter] = useState(''),
    [kind, pick] = useState(''),
    [gap, only] = useState(false),
    [query, search] = useState('');
  async function load(refresh = false) {
    wait(true);
    fail('');
    try {
      if (refresh) await send({ action: 'research' }, '/calendar');
      const r = await fetch('/api/admin/seo', { cache: 'no-store' });
      if (!r.ok) throw Error('Could not load the research snapshot. Sign in again or retry.');
      set(await r.json());
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  const { topics, clusters, active, conflicts } = useMemo(
    () => evaluate([...(snap?.topics || []), ...seeds], data.articles),
    [snap, data.articles],
  );
  const stale = active.filter(
    (a) => Date.now() - Date.parse(a.edition_saved_at || a.updated_at) > 180 * 86400000,
  );
  const visible = topics.filter(
    (t) => (!area || area === t.area) && (!kind || kind === kindOf(t)) && (!gap || !t.match),
  );
  const term = query.trim();
  const matches = term
    ? active.filter(
        (a) =>
          overlaps(term, term, a.title, a.design.focus) || a.title.toLowerCase().includes(term.toLowerCase()),
      )
    : [];
  const slices = kinds.map((k) => topics.filter((i) => kindOf(i) === k).length);
  const a = (100 * slices[0]) / topics.length,
    b = (100 * (slices[0] + slices[1])) / topics.length;
  const gaps = topics.filter((i) => !i.match);
  const jump = (name: string) => {
    filter(name);
    pick('');
    only(false);
    go('Opportunities');
  };
  return (
    <div className="si">
      <div className="si-row si-top">
        <div className="si-tabs">
          {tabs.map((name) => (
            <button key={name} aria-pressed={tab === name} onClick={() => go(name)}>
              {name}
            </button>
          ))}
        </div>
        <button className="s-btn s-solid" disabled={busy || snap?.paused} onClick={() => load(true)}>
          <RefreshCw />
          {busy ? 'Loading…' : snap?.paused ? 'Research paused' : 'Refresh research'}
        </button>
      </div>
      {error && (
        <p role="alert">
          {error} <button onClick={() => load(true)}>Retry</button>
        </p>
      )}
      {tab === 'Search Console' ? (
        snap ? (
          <Console connected={snap.connected} />
        ) : (
          <p>Loading access status…</p>
        )
      ) : (
        <>
          <div className="si-charts">
            <section className="s-box">
              <div className="si-row">
                <h2>Topic coverage</h2>
                <small>Ideas by cluster</small>
              </div>
              <div className="si-bars">
                {clusters.map((c) => {
                  const n = c.topics.length,
                    m = c.topics.filter((t) => t.match).length;
                  return (
                    <button
                      key={c.area}
                      title={m + ' covered, ' + (n - m) + ' possible gaps'}
                      aria-pressed={area === c.area}
                      onClick={() => jump(area === c.area ? '' : c.area)}
                    >
                      <span>{c.area}</span>
                      <i>
                        <i
                          style={{
                            width: (100 * n) / Math.max(...clusters.map((t) => t.topics.length)) + '%',
                          }}
                        >
                          <i style={{ width: (100 * m) / n + '%' }} />
                        </i>
                      </i>
                      <b>{n}</b>
                    </button>
                  );
                })}
              </div>
              <div className="si-key">
                <span>Article match</span>
                <span>Possible gap</span>
              </div>
            </section>
            <section className="s-box">
              <div className="si-row">
                <h2>Research mix</h2>
                <small>
                  {snap?.researched_at
                    ? new Date(snap.researched_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        timeZone: 'Asia/Kolkata',
                      })
                    : 'Offline list'}
                </small>
              </div>
              <div className="si-mix">
                <button
                  className="si-dial"
                  aria-label="Show all research"
                  onClick={() => jump('')}
                  style={{
                    background:
                      'conic-gradient(var(--s-green) ' +
                      a +
                      '%, var(--si-gold) ' +
                      a +
                      '% ' +
                      b +
                      '%, var(--si-blue) ' +
                      b +
                      '%)',
                  }}
                >
                  <span>
                    <strong>{topics.length}</strong>ideas
                  </span>
                </button>
                <div>
                  {kinds.map((k, i) => (
                    <button
                      key={k}
                      aria-pressed={kind === k}
                      disabled={!slices[i]}
                      onClick={() => {
                        jump('');
                        pick(kind === k ? '' : k);
                      }}
                    >
                      <i />
                      {k === 'Update' ? 'Updates' : k}
                      <b>{slices[i]}</b>
                    </button>
                  ))}
                </div>
              </div>
              <small>
                Trending reflects community lists at refresh. Updates come from publication feeds. Counts
                measure ideas, not search traffic.
              </small>
            </section>
          </div>
          {tab === 'Opportunities' && (
            <>
              <section className="s-box si-search">
                <label>
                  <Search />
                  <input
                    type="search"
                    placeholder="Research a keyword locally"
                    aria-label="Research a keyword locally"
                    maxLength={80}
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                {term && (
                  <div>
                    <Keywords keyword={term} guide={study(term, areaOf(term)?.area || area)} />
                    <p>
                      {matches.length
                        ? 'Review overlap before starting a new draft.'
                        : 'No close match found in the current library.'}
                    </p>
                    {matches.map((v) => (
                      <a key={v.id} href={review(v.id)}>
                        {v.title} ↗
                      </a>
                    ))}
                  </div>
                )}
              </section>
              <div className="si-row">
                <h2 aria-live="polite">
                  {area || kind || 'All opportunities'} · {visible.length}
                </h2>
                <div className="si-tabs">
                  <button aria-pressed={gap} onClick={() => only(!gap)}>
                    Possible gaps
                  </button>
                  <button onClick={() => jump('')}>Reset</button>
                </div>
              </div>
              <div className="si-grid">
                {visible.map((i) => (
                  <article key={i.url} className="s-box si-idea">
                    <div className="si-row">
                      <small>{i.area}</small>
                      <span className="si-tag" data-kind={kindOf(i)}>
                        {kindOf(i)}
                      </span>
                    </div>
                    <h3>{i.topic}</h3>
                    <small>
                      <a href={i.url} rel="noreferrer" target="_blank">
                        {originOf(i)} ↗
                      </a>
                      {i.by ? ' · ' + i.by : ''}
                      {i.published ? ' · ' + new Date(i.published).toLocaleDateString('en-IN') : ''}
                    </small>
                    <p>
                      {i.match
                        ? 'Review overlap with '
                        : i.related
                          ? 'Consider a follow-up to '
                          : 'Potential gap in your library.'}
                      {(i.match || i.related) && (
                        <a href={review((i.match || i.related)!.id)}>{(i.match || i.related)!.title}</a>
                      )}
                    </p>
                    <details>
                      <summary>
                        {i.keyword}
                        <ChevronRight />
                      </summary>
                      <Keywords guide={i.guide} keyword={i.keyword} />
                    </details>
                    <button className="s-btn" onClick={() => brief(i.topic, i.keyword)}>
                      <FilePenLine />
                      Open in Automation
                    </button>
                  </article>
                ))}
                {!visible.length && <p>No matching opportunities. Reset your filters to see all ideas.</p>}
              </div>
            </>
          )}
          {tab === 'Topic clusters' && (
            <div className="si-grid">
              {clusters.map((c) => (
                <article className="s-box si-idea" key={c.area}>
                  <small>{c.area} · Suggested pillar</small>
                  <h3>{c.pillar}</h3>
                  <p>
                    {c.articles.length} existing articles · {c.topics.length} supporting ideas
                  </p>
                  {c.articles.map((a) => (
                    <a key={a.id} href={review(a.id)}>
                      {a.title} ↗
                    </a>
                  ))}
                  <button className="s-btn" onClick={() => jump(c.area)}>
                    Explore cluster <ArrowUpRight />
                  </button>
                  <button className="s-btn" onClick={() => brief(c.pillar, c.area)}>
                    Plan pillar article
                  </button>
                </article>
              ))}
            </div>
          )}
          {tab === 'Action list' && (
            <div className="si-actions">
              <section className="s-box">
                <h2>Possible keyword competition · {conflicts.length}</h2>
                <p>
                  Compare reader intent before merging articles. Matches use the same focus phrase or
                  significant overlap in title and keyword terms.
                </p>
                {!conflicts.length && <small>No overlapping pairs in the active library.</small>}
                {conflicts.map(({ a, b, reason }) => (
                  <p key={a.id + b.id}>
                    {reason} · <a href={review(a.id)}>{a.title}</a> / <a href={review(b.id)}>{b.title}</a>
                  </p>
                ))}
              </section>
              <section className="s-box">
                <h2>Freshness review · {stale.length}</h2>
                {!stale.length ? (
                  <p>No articles past the six-month review interval.</p>
                ) : (
                  stale.map((v) => (
                    <p key={v.id}>
                      Recheck dates and references in <a href={review(v.id)}>{v.title} ↗</a>
                    </p>
                  ))
                )}
                {active
                  .filter((v) => !v.design.focus)
                  .map((v) => (
                    <p key={v.id}>
                      Choose a primary query for <a href={review(v.id)}>{v.title} ↗</a>
                    </p>
                  ))}
              </section>
              <section className="s-box">
                <h2>Content gaps · {gaps.length}</h2>
                <p>
                  Check the nearest article before expanding a cluster. Suggested phrases and questions are
                  generated locally.
                </p>
                <button
                  className="s-btn"
                  onClick={() => {
                    jump('');
                    only(true);
                  }}
                >
                  <Compass />
                  Explore gaps
                </button>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
