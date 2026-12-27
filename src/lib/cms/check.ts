import { accountPattern, repoPattern } from '../github/types';
import { repoKey } from '../github/key';
import { z } from 'zod';
import {
  keys,
  groups,
  active,
  lines,
  usage,
  shown,
  type Site,
  type Stored,
  type Row,
  assetTypes,
} from './model';
import { original } from './defaults';
const base = original();
export class Invalid extends Error {}
const invalid = (issue: string): never => {
  throw new Invalid(issue);
};
const name = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;
const path = /^\/(?!\/)(?:about|certificates|github|projects\/[a-z0-9-]+|articles(?:\/[a-z0-9-]+)?)?$/;
function safeLink(s: string) {
  if (/^\/?#[a-zA-Z0-9_-]+$/.test(s) || path.test(s)) return true;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && !u.password && !u.username && !/[\s\\]/.test(s);
  } catch {
    return false;
  }
}
export function validateContent(input: unknown, files: Stored[], strict: boolean): Site {
  const parsed = z
    .record(z.string(), z.array(z.record(z.string(), z.string())).max(240))
    .safeParse(input);
  if (!parsed.success || Object.keys(parsed.data).length !== keys.length)
    return invalid('Invalid website backup.');
  const s = parsed.data;
  if (JSON.stringify(s).length > 440000) invalid('Website content exceeds the size limit.');
  const stored = new Map(files.map((f) => [f.id, f]));
  for (const key of keys) {
    const g = groups[key],
      rows = s[key];
    if (!rows || new Set(rows.map((r) => r.id)).size !== rows.length)
      invalid('Missing or duplicate entries in ' + g.title);
    if (
      (g.single || g.fixed) &&
      (rows.length !== base[key].length ||
        base[key].some((r) => !rows.some((v) => v.id === r.id && v.archived === '0')))
    )
      invalid('Keep the original ' + g.title + ' slots.');
    for (const row of rows) {
      if (
        !name.test(row.id || '') ||
        !['0', '1'].includes(row.archived) ||
        Object.keys(row).length !== Object.keys(g.fields).length + 2
      )
        invalid('Invalid record in ' + g.title);
      for (const [k, d] of Object.entries(g.fields)) {
        const v = row[k],
          error = (why: string) => invalid(g.title + ' · ' + d.label + ' ' + why);
        if (
          /(?:gsk_|sb_secret_|gh[pousr]_|sk-proj-|Bearer\s+)[\w.-]{10,}|-----BEGIN .*PRIVATE KEY-----|eyJhbGciOi[\w.-]{30,}/i.test(
            v,
          )
        )
          error('must not contain credentials.');
        if (typeof v !== 'string' || v.length > (d.max || 200) || /[\u0000-\u0009\u000B-\u001F]/.test(v))
          error('is invalid or too long.');
        if (v && !v.trim() && !['area', 'lines'].includes(d.type)) error('cannot contain only spaces.');
        if (!v.trim()) {
          if (d.type === 'check' || d.type === 'select' || (strict && d.required && active(row)))
            error('is required.');
          continue;
        }
        if (!['lines', 'area', 'gallery'].includes(d.type) && v.includes('\n'))
          error('must fit on one line.');
        if (d.options && !d.options.includes(v)) error('has an invalid option.');
        if (d.type === 'check' && !['0', '1'].includes(v)) error('must be on or off.');
        if (d.type === 'gitLogin' && !accountPattern.test(v)) error('needs a valid username without @.');
        if (d.type === 'repo') {
          const [login, name, ...rest] = v.split('/');
          if (rest.length || !accountPattern.test(login) || !name || !repoPattern.test(name))
            error('needs a valid owner and public repository.');
        }
        if (d.type === 'link' && !safeLink(v)) error('needs a public HTTPS URL or portfolio path.');
        if (d.type === 'email' && !z.email().safeParse(v).success) error('must be a valid email.');
        if (d.type === 'phone' && !/^\+?[0-9 -]{6,22}$/.test(v)) error('needs a valid number.');
        if (d.type === 'slug' && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v))
          error('needs lowercase letters, digits and hyphens.');
        if (d.type === 'hex' && !/^#[a-f0-9]{6}$/i.test(v)) error('needs a six-digit hex colour.');
        if (d.type === 'path' && !path.test(v)) error('needs a public path on this website.');
        if (d.type === 'filename' && !/^[a-z0-9][a-z0-9 _-]*\.pdf$/i.test(v))
          error('must end in .pdf and contain no paths.');
        if (d.type === 'monthYear' && !/^(19|20)\d\d(-(?:0[1-9]|1[0-2]))?$/.test(v))
          error('needs YYYY or YYYY-MM.');
        if (d.type === 'date' && !z.iso.date().safeParse(v).success) error('needs a valid date.');
        if (d.type === 'zone')
          try {
            new Intl.DateTimeFormat('en', { timeZone: v });
          } catch {
            error('needs an IANA time zone.');
          }
        if (
          ['percent', 'scale', 'limit'].includes(d.type) &&
          (!/^\d{1,3}$/.test(v) ||
            Number(v) > (d.type === 'limit' ? 80 : d.type === 'scale' ? 260 : 100) ||
            Number(v) < (d.type === 'scale' ? 100 : 0))
        )
          error('is out of range.');
        if (d.type === 'stored' && !stored.has(v)) error('is unavailable in this library.');
        if (d.type === 'entry' && !s.story?.some((t) => t.id === v)) error('needs a timeline entry.');
        if (d.type === 'project' && !s.projects?.some((p) => p.id === v))
          error('needs an existing project.');
        if (assetTypes.includes(d.type))
          for (const id of lines(v)) {
            const m = s.media?.find((x) => x.id === id),
              kind = m && stored.get(m.file)?.kind;
            if (
              !m ||
              !kind ||
              !(
                kind === d.type ||
                (d.type === 'document' && kind !== 'video') ||
                (d.type === 'gallery' && kind === 'image')
              )
            )
              error('needs a matching uploaded file.');
            if (strict && active(row) && m && !active(m)) error('references an archived asset.');
          }
      }
      if (strict && active(row)) {
        if (
          key === 'story' &&
          row.end &&
          row.current !== '1' &&
          (row.end.length === 4 ? row.end + '-12' : row.end) < row.start
        )
          invalid('End date precedes start date.');
        if (key === 'testimonials' && row.consent !== '1')
          invalid('Record client consent before showing a testimonial.');
        if (key === 'certificates' && row.expiry && row.issued > row.expiry)
          invalid('Check certificate dates.');
        if (key === 'questions' && !lines(row.options).length) invalid('Supply choices for ' + row.title);
        if (
          key === 'blocks' &&
          ((['Image', 'Diagram'].includes(row.type) && !row.image) ||
            (row.type === 'Video' && !row.video) ||
            (row.type === 'Gallery' && !row.gallery) ||
            (row.type === 'Link' && !row.url))
        )
          invalid('Complete the ' + row.type + ' block.');
      }
    }
  }
  const phrases = lines(s.home[0].phrases);
  if (strict && (!phrases.length || phrases.length > 9 || phrases.some((t) => t.length > 25)))
    invalid('Use 1–9 notebook phrases of up to 25 characters.');
  for (const [key, col] of [
    ['projects', 'slug'],
    ['forms', 'name'],
    ['repoRules', 'name'],
    ['redirects', 'from'],
  ]) {
    const values = s[key]
      .filter(active)
      .map((p) => (key === 'repoRules' ? p[col].toLowerCase() : p[col]))
      .filter(Boolean);
    if (new Set(values).size !== values.length) invalid('Duplicate ' + col + ' in ' + groups[key].title);
  }
  if (
    strict &&
    s.redirects.some((r) => active(r) && s.projects.some((p) => active(p) && p.slug === r.from))
  )
    invalid('A redirect cannot replace an active project.');
  return s;
}
export function publish(s: Site): Site {
  const out: Site = Object.fromEntries(keys.map((k) => [k, s[k].filter(active).map((r) => ({ ...r }))]));
  for (const [key, section] of [
    ['projects', 'work'],
    ['story', 'story'],
    ['services', 'services'],
    ['certificates', 'certificates'],
    ['testimonials', 'testimonials'],
  ]) {
    if (!shown(out, section)) out[key] = [];
  }
  if (!shown(out, 'story')) out.about = [];
  for (const group of ['slides', 'tours']) {
    out[group] = out[group].filter((row) => out.projects.some((p) => p.id === row.id.split('--')[0]));
  }
  out.blocks = out.blocks.filter((b) => out.projects.some((p) => p.id === b.project));
  out.testimonials = out.testimonials.filter((t) => t.consent === '1');
  const c = out.contact[0];
  for (const k of ['email', 'phone', 'whatsapp', 'github', 'linkedin', 'instagram'])
    if (c['show' + k[0].toUpperCase() + k.slice(1)] !== '1' || !shown(out, 'contact')) c[k] = '';
  if (!c.email) out.forms = [];
  if (!shown(out, 'contact')) out.socials = [];
  if (c.showLocation !== '1') {
    out.home[0].city = '';
    out.home[0].hometown = '';
    out.card[0].location = '';
  }
  if (!c.github) out.card[0].github = '';
  if (!c.linkedin) out.card[0].linkedin = '';
  if (!out.ai[0].enabled || out.ai[0].enabled === '0') {
    out.faq = [];
    out.ai = [{ enabled: '0', model: '0', articles: '0' }];
  }
  if (!out.bioPage.length) {
    out.notes = [];
    out.honours = [];
  } else {
    out.notes = out.notes.filter((n) => !n.entry || out.story.some((r) => r.id === n.entry));
    if (out.bioPage[0].showAwards !== '1') out.honours = [];
  }
  if (!out.certificates.length) out.shelf = [];
  if (!c.github) out.gitPage = [];
  const settings = out.gitPage[0];
  if (!settings) out.repoRules = [];
  else {
    const login = settings.username.toLowerCase();
    out.repoRules = out.repoRules.filter((r) => r.name.toLowerCase().startsWith(login + '/'));
    const blocked = out.repoRules.filter((r) => r.hidden === '1').map((r) => r.name.toLowerCase());
    settings.omitted = blocked.map(repoKey).join(',');
    if (blocked.includes(login + '/san3d')) settings.noShop = '1';
    if (blocked.includes(login + '/whatsapp-automation')) settings.noBot = '1';
    out.repoRules = out.repoRules.filter((r) => r.hidden !== '1');
    const excluded = (url: string) =>
      blocked.some((name) => url?.toLowerCase().replace(/\/$/, '') === 'https://github.com/' + name);
    for (const p of out.projects) if (excluded(p.github)) p.github = '';
    for (const r of out.skills) if (excluded(r.source)) r.source = '';
    if (/^https:\/\/github\.com\/[^/]+\/?$/i.test(c.github))
      c.github = 'https://github.com/' + settings.username;
  }
  const used = usage(out);
  out.media = out.media.filter((m) => used.has(m.id)).map(({ id, file, alt }) => ({ id, file, alt }));
  return out;
}
