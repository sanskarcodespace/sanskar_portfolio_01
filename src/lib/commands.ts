import { identity, profileLinks, shown, timeline, type Site } from './cms/model';

export type Entry = {
  id: string;
  title: string;
  group: string;
  hint: string;
  terms: string;
  href?: string;
};
export function entry(title: string, group: string, href: string, hint = '', terms = ''): Entry {
  return { id: href, title, group, href, hint, terms };
}
export function commands(site: Site) {
  const home = identity(site),
    items: Entry[] = [];
  function action(id: string, title: string, terms: string, href?: string) {
    items.push({ id, title, group: 'Quick action', terms, hint: '', href });
  }
  action('resume', home.download, 'download resume cv pdf', home.resume);
  action('ability', 'Open Ability Card', 'technology toolkit flip portrait');
  if (site.ai[0]?.enabled === '1') action('ask', 'Ask Sanskar AI', 'assistant chat questions');
  if (site.forms.length) action('hire', 'Hire Me', 'enquiry contact freelance internship work together');
  action('theme', 'Toggle theme', 'light dark mode pull cord');
  if (home.email) action('email', 'Copy professional email', 'clipboard email address contact');
  if (home.github) action('github', 'Open GitHub', 'profile social code', home.github);
  if (home.linkedin) action('linkedin', 'Open LinkedIn', 'profile social', home.linkedin);
  const section = (title: string, href: string, terms = '') =>
    items.push(entry(title, 'Navigate', href, '', terms));
  section(site.nav[0].home, '/#home', 'top introduction homepage portrait');
  if (site.projects.length) section('Projects', '/#work', 'doors case studies work');
  if (site.story.length) section(site.nav[0].story, '/#story', 'timeline experience education research');
  if (shown(site, 'contact')) section(site.nav[0].contact, '/#contact', 'get in touch footer');
  for (const key of ['services', 'testimonials']) {
    if (shown(site, key) && site[key]?.length) section(key[0].toUpperCase() + key.slice(1), '/#' + key);
  }
  const links = profileLinks(site);
  for (const l of links) section(l.label, l.href);
  if (site.gitPage.length)
    section('GitHub repositories', '/github#repositories', 'featured source code language');
  for (const p of site.projects)
    items.push(
      entry(
        p.name,
        'Project',
        '/projects/' + p.slug,
        p.summary,
        p.label + ' ' + p.stack + ' ' + p.category,
      ),
    );
  for (const item of timeline(site)) {
    const award = item.type === 'Award';
    const url =
      award && links.some((x) => x.href === '/about#achievements')
        ? '/about#award-' + item.id
        : '/#' + (item.id === 'quantum-research' ? item.id : 'experience-' + item.id);
    items.push(
      entry(
        item.title,
        award ? 'Achievement' : item.type === 'Education' ? 'Education' : 'Experience',
        url,
        [item.organisation, item.date].filter(Boolean).join(' · '),
        item.type + ' ' + item.points.join(' '),
      ),
    );
  }
  if (links.some((l) => l.href === '/about#skills')) {
    const seen = new Set<string>();
    for (const r of site.skills) {
      const tools = r.items
        .split(/[,\n]/)
        .map((t) => t.trim())
        .filter(Boolean);
      for (const name of tools.length ? tools : [r.name]) {
        if (seen.has(name)) continue;
        seen.add(name);
        items.push(
          entry(
            name,
            'Skill',
            '/about#skill-' + encodeURIComponent(name),
            r.category || r.name,
            r.name + ' ' + r.proof,
          ),
        );
      }
    }
  }
  if (links.some((l) => l.href === '/about#achievements'))
    for (const a of site.honours)
      items.push(entry(a.title, 'Achievement', '/about#award-' + a.id, a.issuer, a.description));
  for (const a of site.certificates)
    items.push(
      entry(
        a.title,
        'Certificate',
        '/certificates#certificate-' + a.id,
        a.issuer,
        a.skills + ' ' + a.category,
      ),
    );
  for (const l of site.links)
    if (l.url && !items.some((e) => e.href === l.url) && !/^\/(?:admin|website-preview)/.test(l.url))
      section(l.name, l.url);
  return items;
}
