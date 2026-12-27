export type Row = Record<string, string>;
export type Site = Record<string, Row[]>;
export type Field = { type: string; label: string; options?: string[]; max?: number; required?: boolean };
type Group = {
  screen: string;
  title: string;
  fields: Record<string, Field>;
  single?: boolean;
  fixed?: boolean;
};
const f = (label: string, type = 'text', max = 180, required = false): Field => ({
  label,
  type,
  max,
  required,
});
const choose = (label: string, options: string): Field => ({
  label,
  type: 'select',
  options: options.split('|'),
});
const yes = (title: string) => f(title, 'check');
const text = (title: string) => f(title, 'area', 5000);
const link = (name: string) => f(name, 'link', 500);
const asset = (label: string, type = 'image') => f(label, type);
const required = (label: string, max = 110) => f(label, 'text', max, true);
const seo = {
  seoTitle: f('SEO title'),
  description: text('Meta description'),
  social: asset('Social image'),
  canonical: f('Canonical path', 'path'),
};
const position = {
  x: f('Horizontal focus %', 'percent'),
  y: f('Vertical focus %', 'percent'),
  zoom: f('Scale %', 'scale'),
};
const visibility = { visible: yes('Visible') };
const project = f('Related project', 'project');
export const groups: Record<string, Group> = {};
function group(
  screen: string,
  key: string,
  title: string,
  fields: Group['fields'],
  single = false,
  fixed = false,
) {
  groups[key] = { screen, title, fields, single, fixed };
}
group(
  'homepage',
  'home',
  'Introduction',
  {
    name: required('Name', 36),
    role: required('Professional designation', 40),
    heading: required('Hero heading', 48),
    intro: required('Introduction', 48),
    phrases: f('Notebook phrases · one per line', 'lines', 240, true),
    status: f('Availability', 'text', 64),
    city: f('Current location'),
    hometown: f('Hometown'),
    photo: asset('Hero portrait'),
    alt: f('Portrait description'),
    ...position,
    primary: required('Primary button', 24),
    primaryUrl: link('Primary destination · blank opens Hire Me'),
    secondary: required('Secondary button', 24),
    secondaryUrl: link('Secondary destination'),
    download: required('Résumé button', 26),
  },
  true,
);
group(
  'homepage',
  'headings',
  'Section copy',
  {
    work: required('Projects heading'),
    hint: f('Project hint'),
    story: required('Story heading'),
    journal: f('Journal heading'),
    summary: text('Journal introduction'),
    contact: required('Contact heading'),
    invite: f('Contact invitation'),
    message: text('Contact description'),
    status: f('Contact availability'),
  },
  true,
);
group(
  'about',
  'about',
  'Personal profile',
  {
    bio: text('About me · optional paragraph above the timeline'),
    note: text('Timeline sign-off'),
    ...visibility,
  },
  true,
);
group(
  'about',
  'bioPage',
  'About page',
  {
    ...visibility,
    title: required('Introduction heading', 70),
    opening: text('Introduction'),
    photo: asset('Portrait · defaults to homepage'),
    alt: f('Portrait description'),
    ...position,
    annotation: f('Handwritten note', 'text', 50),
    inset: asset('Second photograph'),
    insetAlt: f('Second photograph description'),
    project,
    philosophy: text('Working principle'),
    goals: text('Next steps'),
    skillsTitle: f('Skills heading', 'text', 60),
    showSkills: yes('Show skills workspace'),
    showAwards: yes('Show achievements'),
    ...seo,
  },
  true,
);
group('about', 'notes', 'Story chapters', {
  title: required('Heading', 80),
  label: f('Margin note', 'text', 44),
  body: text('Chapter text'),
  entry: f('Linked timeline entry', 'entry'),
  image: asset('Photograph'),
  project,
  ...visibility,
});
group(
  'github',
  'gitPage',
  'Developer activity',
  {
    username: f('GitHub username', 'gitLogin', 39, true),
    title: required('Page heading', 66),
    interval: choose('Refresh interval · hours', '6|8|12|24'),
    ...visibility,
    about: yes('Show activity on About Me'),
    assistant: yes('Share public statistics with Ask Sanskar'),
    ...seo,
  },
  true,
);
group('github', 'repoRules', 'Repository order and presentation', {
  name: f('Public repository', 'repo', 140, true),
  featured: yes('Featured'),
  hidden: yes('Hide from activity and repository results'),
  description: text('Custom description'),
  thumbnail: asset('Custom thumbnail'),
  project,
  live: link('Live website override'),
});
group('projects', 'projects', 'Projects & doors', {
  name: required('Project name', 75),
  slug: f('URL slug', 'slug', 72, true),
  label: required('Door category', 24),
  finish: choose('Door finish', 'fitsnap|halima-fitness-club|sanskar-studio'),
  summary: text('Door description'),
  highlights: f('Highlights · one per line', 'lines', 500),
  featured: yes('Show as an interactive door'),
  ...visibility,
  github: link('Repository'),
  live: link('Live website · blank hides button'),
  stack: f('Technologies · one per line', 'lines', 600),
  thumbnail: asset('Thumbnail'),
  category: f('Project category'),
  role: f('Your role'),
  headline: f('Case study heading'),
  intro: text('Introduction'),
  problem: text('Challenge'),
  solution: text('Solution'),
  responsibilities: text('Responsibilities'),
  outcome: text('Results'),
  cta: f('Enquiry label'),
  ...seo,
});
group('projects', 'blocks', 'Case study blocks', {
  project: { ...project, required: true },
  type: choose('Block type', 'Text|Heading|Image|Gallery|Video|Code|Diagram|Features|Link|Detail'),
  title: f('Heading or label'),
  body: text('Text, code, caption or one feature per line'),
  image: asset('Image or diagram'),
  gallery: f('Gallery images', 'gallery', 1800),
  video: asset('Video', 'video'),
  url: link('Link'),
  ...visibility,
});
group(
  'projects',
  'tours',
  'Interactive walkthroughs',
  {
    title: required('Walkthrough heading'),
    note: text('Walkthrough note'),
  },
  false,
  true,
);
group(
  'projects',
  'slides',
  'Walkthrough screenshots',
  {
    title: required('Screen label', 70),
    caption: text('Screenshot caption'),
    alt: required('Image description', 500),
    image: asset('Replacement screenshot'),
  },
  false,
  true,
);
group('experience', 'story', 'My Story', {
  title: required('Title'),
  org: f('Organisation'),
  type: choose('Entry type', 'Internship|Employment|Freelance|Education|Research|Award|Milestone'),
  start: f('Start · YYYY or YYYY-MM', 'monthYear', 7, true),
  end: f('End · YYYY or YYYY-MM', 'monthYear'),
  current: yes('Currently working'),
  expected: yes('Expected end date'),
  location: f('Location'),
  description: text('Description'),
  points: text('Responsibilities · one per line'),
  tools: f('Technologies'),
  logo: asset('Organisation logo'),
  url: link('Supporting link'),
  certificate: asset('Certificate', 'document'),
  project,
  ...visibility,
});
group(
  'skills',
  'card',
  'Ability card',
  {
    bio: text('Card description'),
    toolkit: f('Toolkit · one row per line', 'lines', 300),
    photo: asset('Ability card photograph'),
    alt: f('Photograph description'),
    ...position,
    location: f('Location'),
    mode: f('Work mode'),
    availability: f('Availability'),
    workLabel: f('Projects link label'),
    workLink: link('Projects destination'),
    github: link('GitHub override'),
    linkedin: link('LinkedIn override'),
  },
  true,
);
group('skills', 'skills', 'Skills & evidence', {
  name: required('Category', 48),
  proof: f('Evidence', 'text', 55),
  items: text('Technologies · one per line or comma separated'),
  category: f('Workspace filter', 'text', 38),
  description: text('Practical experience'),
  source: link('Supporting link'),
  project,
  icon: asset('Icon'),
  featured: yes('Show on card · first four'),
  ...visibility,
});
group(
  'certificates',
  'shelf',
  'Document archive',
  {
    title: required('Gallery heading', 60),
    intro: text('Gallery introduction'),
    ...seo,
  },
  true,
);
group('certificates', 'honours', 'Additional achievements', {
  title: required('Achievement'),
  issuer: f('Organisation'),
  issued: f('Date', 'date'),
  description: text('Description'),
  url: link('Supporting link'),
  image: asset('Photograph'),
  project,
  ...visibility,
});
group('certificates', 'certificates', 'Certificates', {
  category: f('Filter category', 'text', 48),
  project,
  download: yes('Offer PDF download'),
  title: required('Title'),
  issuer: f('Issuing organisation'),
  issued: f('Issue date', 'date'),
  expiry: f('Expiry date', 'date'),
  credential: f('Credential ID'),
  url: link('Verification URL'),
  file: asset('Image or PDF', 'document'),
  description: text('Description'),
  skills: f('Relevant skills'),
  featured: yes('Featured'),
  ...visibility,
});
group('services', 'services', 'Services', {
  name: required('Service'),
  description: text('Description'),
  features: text('Features · one per line'),
  price: f('Price or custom quote'),
  duration: f('Delivery time'),
  image: asset('Cover image'),
  cta: f('Enquiry button'),
  ...visibility,
});
group('testimonials', 'testimonials', 'Client testimonials', {
  name: required('Client name'),
  role: f('Designation'),
  org: f('Organisation'),
  image: asset('Photograph'),
  quote: text('Testimonial'),
  project,
  consent: yes('Client has approved publication'),
  ...visibility,
});
group(
  'contact',
  'contact',
  'Contact details',
  {
    email: f('Professional email', 'email'),
    showEmail: yes('Public email & email drafts'),
    phone: f('Phone', 'phone'),
    showPhone: yes('Publish phone number'),
    whatsapp: f('WhatsApp', 'phone'),
    showWhatsapp: yes('Publish WhatsApp number'),
    github: link('GitHub'),
    showGithub: yes('Show GitHub'),
    linkedin: link('LinkedIn'),
    showLinkedin: yes('Show LinkedIn'),
    instagram: link('Instagram'),
    showInstagram: yes('Show Instagram'),
    zone: f('Time zone', 'zone', 80, true),
    showLocation: yes('Show location'),
    availability: f('Footer availability'),
  },
  true,
);
group('contact', 'socials', 'More profiles', {
  name: required('Label'),
  url: link('Profile URL'),
  ...visibility,
});
group('contact', 'forms', 'Guided enquiries', {
  name: required('Category label'),
  kind: choose(
    'Question set',
    'Internship opportunity|Full-time opportunity|Freelance project|General enquiry',
  ),
  subject: required('Email subject'),
  intro: text('Opening sentence · blank uses standard template'),
  recipient: f('Public email destination · optional', 'email'),
  ...visibility,
});
group(
  'contact',
  'questions',
  'Form questions',
  { title: required('Question'), options: text('Choices · one per line') },
  false,
  true,
);
group(
  'navigation',
  'nav',
  'Navigation & footer',
  {
    home: required('Home label', 24),
    story: required('Story label', 24),
    contact: required('Contact label', 24),
    articles: required('Journal label', 24),
    footer: f('Footer credit'),
    layout: choose('Footer layout', 'Original|Compact'),
    work: f('Work column'),
    connect: f('Social column'),
    links: f('Navigation column'),
  },
  true,
);
group('navigation', 'links', 'Additional navigation links', {
  name: required('Label', 30),
  url: link('Destination'),
  ...visibility,
});
group(
  'resume',
  'resume',
  'Active résumé',
  {
    file: asset('Select PDF · blank uses approved original', 'pdf'),
    name: f('Download filename', 'filename', 96, true),
  },
  true,
);
group(
  'appearance',
  'theme',
  'Appearance',
  {
    preset: choose('Palette', 'Original|Forest|Ink|Clay'),
    accent: f('Light accent · #RRGGBB', 'hex'),
    night: f('Dark accent · #RRGGBB', 'hex'),
    theme: choose('Default theme', 'Light|Dark|System'),
    motion: choose('Animation intensity', 'Original|Gentle|Reduced'),
    reduced: choose('Reduced motion', 'Follow device|Always reduce'),
    transitions: choose('Page transitions', 'Soft slide|Fade|Off'),
    cursor: yes('Contextual desktop cursor'),
    magnetic: yes('Magnetic buttons'),
    commands: yes('Command palette and search shortcut'),
    loading: f('Loading text'),
    strap: f('Loading tagline'),
    favicon: asset('Favicon'),
    art: asset('Default social artwork'),
  },
  true,
);
group('appearance', 'sections', 'Section order', { ...visibility }, false, true);
group(
  'knowledge',
  'ai',
  'Ask Sanskar',
  {
    intro: text('Assistant introduction'),
    questions: text('Suggested questions · one per line'),
    facts: text('Approved public facts'),
    tone: choose('Response tone', 'Concise|Conversational|Technical'),
    language: choose('Language', 'Automatic|English|Hindi|Hinglish'),
    fallback: text('Fallback response'),
    enabled: yes('Enable assistant'),
    model: yes('Allow Groq'),
    limit: f('AI calls per day · max 80', 'limit'),
    experience: yes('Use visible experience'),
    skills: yes('Use visible skills'),
    projects: yes('Use visible projects'),
    services: yes('Use visible services'),
    certificates: yes('Use approved achievements'),
    articles: yes('Use published articles'),
  },
  true,
);
group('knowledge', 'faq', 'Public answers', {
  question: required('Question'),
  answer: text('Answer'),
  ...visibility,
});
group(
  'seo-settings',
  'seo',
  'Website metadata',
  {
    ...seo,
    author: f('Author'),
    jobTitle: f('Structured job title'),
    index: yes('Allow indexing only when hosting also permits it'),
    journalTitle: f('Journal SEO title'),
    journalDesc: text('Journal meta description'),
  },
  true,
);
group('seo-settings', 'redirects', 'Project redirects', {
  from: f('Previous project slug', 'slug', 72, true),
  project: { ...project, required: true },
  ...visibility,
});
group('media', 'media', 'Website library', {
  name: required('Asset name', 160),
  alt: f('Alternative text'),
  folder: f('Collection'),
  file: f('Stored file', 'stored'),
});
export const keys = Object.keys(groups);
export const lines = (v = '') =>
  v
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
export const active = (r: Row) => r.archived !== '1' && r.visible !== '0';
export const interactionDefaults = {
  commands: '1',
  magnetic: '1',
  cursor: '1',
  transitions: 'Soft slide',
  reduced: 'Follow device',
};
export function withAppearance(s: Site): Site {
  return { ...s, theme: [{ ...interactionDefaults, ...s.theme[0] }] };
}
export function blank(key: string, id: string): Row {
  const r: Row = { id, archived: '0' };
  for (const [k, d] of Object.entries(groups[key].fields))
    r[k] =
      d.options?.[0] ??
      (d.type === 'percent' ? '50' : d.type === 'scale' ? '100' : d.type === 'check' ? '0' : '');
  return r;
}
export type Stored = {
  id: string;
  kind: 'image' | 'pdf' | 'video';
  bytes: number;
  name: string;
  width?: number;
  height?: number;
  created_at: string;
};
export const assetTypes = ['document', 'gallery', 'image', 'video', 'pdf'];
export function usage(site: Site) {
  const map = new Map<string, Set<string>>();
  for (const key of keys)
    for (const row of site[key])
      for (const [k, d] of Object.entries(groups[key].fields)) {
        if (!assetTypes.includes(d.type)) continue;
        for (const id of lines(row[k])) {
          if (!map.has(id)) map.set(id, new Set());
          map.get(id)!.add(groups[key].title + ' · ' + (row.name || row.title || d.label));
        }
      }
  return map;
}
export const originalResume = '/Sanskar-Sharma-Resume.pdf?v=7c746af90e31';
export function media(site: Site, id: string) {
  const row = site.media.find((m) => m.id === id);
  return row ? '/api/site-file/' + row.file : '';
}
export function identity(s: Site): Row {
  const h = s.home[0],
    c = s.contact[0],
    r = s.resume[0];
  return {
    ...h,
    zone: c.zone,
    email: c.email ? 'mailto:' + c.email : '',
    github: c.github,
    linkedin: c.linkedin,
    resume:
      media(s, r.file) ||
      (r.name === 'Sanskar-Sharma-Resume.pdf'
        ? originalResume
        : '/api/resume?v=7c746af90e31&name=' + encodeURIComponent(r.name)),
    filename: r.name,
  };
}
export function repositoryActivity(site: Site, p: Row | Pick<Row, 'id' | 'github'>) {
  const login = site.gitPage[0]?.username.toLowerCase();
  if (!login) return '';
  const rule = site.repoRules.find((r) => r.project === p.id);
  const path = rule?.name || p.github.replace(/^https:\/\/github\.com\//i, '').replace(/\/$/, '');
  if (
    !path.toLowerCase().startsWith(login + '/') ||
    !/^[-\w.]+$/.test(path.split('/').slice(1).join('/'))
  )
    return '';
  return '/github#repo-' + path.split('/')[1].toLowerCase();
}
export function profileLinks(site: Site) {
  const page = site.bioPage[0];
  const links = [];
  if (page) {
    links.push({ href: '/about', label: 'About Me' });
    if (page.showSkills === '1' && site.skills.length)
      links.push({ href: '/about#skills', label: 'Skills' });
    if (page.showAwards === '1' && (site.honours.length || site.story.some((r) => r.type === 'Award')))
      links.push({ href: '/about#achievements', label: 'Achievements' });
  }
  if (site.gitPage.length) links.push({ href: '/github', label: 'GitHub activity' });
  if (site.certificates.length) links.push({ href: '/certificates', label: 'Certificates' });
  return links;
}
export const shown = (s: Site, id: string) => s.sections.some((row) => row.id === id && active(row));
export function portfolio(s: Site) {
  return s.projects.map((p) => ({
    ...p,
    slug: p.slug,
    label: p.label,
    name: p.name,
    github: p.github,
    live: p.live,
    summary: p.summary,
    finish: p.finish,
    stack: lines(p.stack),
    intro: p.intro,
    highlights: lines(p.highlights),
    id: p.id,
    featured: p.featured,
  }));
}
export type Work = ReturnType<typeof portfolio>[number];
export function dateLabel(v: string) {
  if (!v.includes('-')) return v;
  const [year, month] = v.split('-');
  return (
    new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(
      new Date(Date.UTC(+year, +month - 1)),
    ) +
    ' ' +
    year
  );
}
export function timeline(s: Site) {
  return s.story.map((r) => ({
    ...r,
    type: r.type,
    title: r.title,
    year: Number(r.start.slice(0, 4)),
    date:
      dateLabel(r.start) +
      (r.current === '1'
        ? ' – Present'
        : r.end
          ? ' – ' + dateLabel(r.end) + (r.expected === '1' ? ' (Expected)' : '')
          : ''),
    organisation: r.org,
    kind: r.current === '1' ? 'current' : r.type === 'Award' ? 'award' : '',
    points: [r.description, ...lines(r.points), r.tools].filter(Boolean),
    project: s.projects.find((p) => p.id === r.project)?.slug,
    id: r.id,
    logo: r.logo,
    url: r.url,
    location: r.location,
    certificate: r.certificate,
  }));
}
