import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { stamp, type Quota } from '@/lib/github/types';
import type { Site } from '@/lib/cms/model';
type Status = {
  login: string;
  at?: number;
  attempted?: number;
  error: string;
  retry: number;
  calls: number;
  limits: Record<string, Quota>;
  partial: string[];
  repos: string[];
};
async function read(manual = false): Promise<Status> {
  const r = await fetch('/api/admin/github', {
    method: manual ? 'POST' : 'GET',
    cache: 'no-store',
    headers: { 'x-portfolio-admin': '1' },
  });
  const body = await r.json();
  if (!r.ok) throw Error(body.error || 'Unable to read GitHub status.');
  return body;
}
export default function GitHubStatus({
  site,
  save,
  customise,
}: {
  site: Site;
  save: () => Promise<boolean>;
  customise: (key: string) => void;
}) {
  const [info, set] = useState<Status>(),
    [busy, wait] = useState(false),
    [message, say] = useState(''),
    [choice, pick] = useState('');
  useEffect(() => {
    let active = true;
    read()
      .then((r) => {
        if (active) set(r);
      })
      .catch(() => {
        if (active) say('Unable to connect to the admin endpoint.');
      });
    return () => {
      active = false;
    };
  }, []);
  const login = site.gitPage[0].username.toLowerCase();
  const current = info?.login === login ? info : undefined;
  const full = login + '/' + choice;
  const has = site.repoRules.some((r) => r.name.toLowerCase() === full.toLowerCase());
  async function update() {
    wait(true);
    say('');
    try {
      if (!(await save())) return;
      const next = await read(true);
      set(next);
      pick('');
      say(
        next.error
          ? 'Showing the last available result.'
          : info?.at === next.at
            ? 'Already refreshed. Wait one minute between syncs.'
            : 'Public data refreshed.',
      );
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="cms-card gh-control">
      <div className="cms-topline">
        <h2>
          {busy
            ? 'Syncing…'
            : current?.error
              ? 'Connection interrupted'
              : current?.at
                ? current.partial.length
                  ? 'Partial sync'
                  : 'Connected'
                : 'Awaiting sync'}
        </h2>
        <button type="button" className="cms-btn" disabled={busy} onClick={update}>
          <RefreshCw size={15} />
          Refresh GitHub
        </button>
      </div>
      <p>Last successful sync · {current?.at ? stamp(current.at) : 'No saved data'} </p>
      {!!current?.attempted && (
        <p>
          Last attempt · {stamp(current.attempted)} · {current.calls} API calls
        </p>
      )}
      {Object.entries(current?.limits || {}).map(([key, q]) => (
        <p key={key}>
          {key === 'search' ? 'Search' : 'Core'} · {q.remaining} of {q.limit} requests left at sync ·
          reset {stamp(q.reset)}
        </p>
      ))}
      {current?.error && (
        <p role="alert">
          {current.error}. Retry after {stamp(current.retry)}.
        </p>
      )}
      {!!current?.partial.length && <p>Incomplete data · {current.partial.join(', ')}</p>}
      <p role="status">{message}</p>
      {!!current?.repos.length && (
        <div className="cms-actions">
          <select aria-label="Public repository" value={choice} onChange={(e) => pick(e.target.value)}>
            <option value="">Choose a public repository</option>
            {current.repos.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <button
            type="button"
            className="cms-btn accent"
            disabled={!choice || busy}
            onClick={() => customise(full)}
          >
            {has ? 'Edit repository' : 'Customise repository'}
          </button>
        </div>
      )}
      <p>
        Refresh reads public data for the saved username. It never publishes edits. Linked projects are
        featured by default. Drag custom entries to set their order. Archive a rule to return to GitHub
        defaults.
      </p>
      <p>
        Public GitHub links must also be enabled in Contact. Hidden repositories are excluded from the
        activity totals.
      </p>
    </section>
  );
}
