import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { owner, database, configured, hosted } from '../portfolio-admin/server';
import { addProfilePages, withGitHub, original } from './defaults';
import { publish, validateContent } from './check';
import { withAppearance, blank, type Site } from './model';

const initial = publish(original());
type Release = { site: Site; version: number; changed: string };
let latest: Release | undefined;
export const release = cache(async (): Promise<Release> => {
  if (hosted ? process.env.PORTFOLIO_CMS_ENABLED !== 'true' : !configured())
    return { site: initial, version: 1, changed: '' };
  const previous = latest;
  const { data, error } = await database()
    .rpc('read_site', { known: previous?.version ?? 0 })
    .single<{ version: number; changed_at: string; content: Site | null }>();
  if (error || !data) throw new Error('Published portfolio temporarily unavailable.');
  if (previous && data.version === previous.version && data.changed_at === previous.changed)
    return previous;
  if (!data.content) throw new Error('Cannot verify this edition.');
  const current = {
    site: data.content.gitPage
      ? withAppearance(data.content)
      : data.content.bioPage
        ? publish(withGitHub(withAppearance(data.content)))
        : publish(addProfilePages(data.content)),
    version: Number(data.version),
    changed: data.changed_at,
  };
  latest = current;
  return current;
});
// Never replay an old biography, withdrawn project, contact or uploaded file during an outage.
function fallback() {
  const safe = original();
  for (const k of Object.keys(safe)) {
    if (['nav', 'theme', 'headings', 'resume'].includes(k)) continue;
    safe[k] = ['contact', 'ai', 'seo', 'home', 'card'].includes(k) ? [blank(k, k)] : [];
  }
  safe.contact[0].zone = 'UTC';
  Object.assign(safe.home[0], {
    name: 'Portfolio',
    heading: 'Temporarily unavailable',
    intro: 'Please try again shortly.',
    phrases: 'Offline',
    role: 'Portfolio',
    city: '',
    hometown: '',
  });
  Object.assign(safe.ai[0], { enabled: '0', model: '0' });
  Object.assign(safe.seo[0], { index: '0', description: 'Please try again shortly.' });
  return publish(safe);
}
export const website = cache(async () => {
  const preview = (await headers()).get('x-cms-preview');
  if (preview === 'draft') {
    const session = await owner();
    if (!session) notFound();
    const [{ data }, { data: files }] = await Promise.all([
      session.db.from('site_workspace').select('draft').single(),
      session.db.from('site_files').select('*'),
    ]);
    if (!data || !files) notFound();
    return publish(validateContent(addProfilePages(data.draft), files, true));
  }
  const { site, version } = await release().catch(() => ({ site: fallback(), version: 0 }));
  return { ...site, ai: [{ ...site.ai[0], version: String(version) }] } as Site;
});
