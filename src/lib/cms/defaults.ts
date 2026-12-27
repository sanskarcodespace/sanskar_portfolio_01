import { withAppearance, interactionDefaults, blank, keys, type Site, type Row } from './model';
import { projects } from '../projects';
import { chapters } from '../story';
import { profile, phrases } from '../profile';
import { studies } from '../studies';
import { categories, flows } from '../enquiry';

export function original(): Site {
  const s: Site = Object.fromEntries(keys.map((k) => [k, []]));
  function add(k: string, id: string, values: Row) {
    s[k].push({
      ...blank(k, id),
      ...(Object.hasOwn(blank(k, id), 'visible') ? { visible: '1' } : {}),
      ...values,
    });
  }
  add('home', 'home', {
    name: profile.name,
    role: profile.role,
    heading: 'Hi, I’m Sanskar.',
    intro: 'I build',
    phrases: phrases.join('\n'),
    status: 'Open to roles and freelance work',
    city: profile.city,
    hometown: 'Patna, Bihar',
    alt: 'Sanskar Sharma in a charcoal suit and tie',
    primary: 'Hire Me',
    secondary: 'See My Work',
    secondaryUrl: '#work',
    download: 'Download Resume',
  });
  add('headings', 'headings', {
    work: 'Explore the work behind each door.',
    hint: 'Hover or focus to preview · Click to enter',
    story: 'Every step that shaped me.',
    journal: 'Things I write.',
    summary:
      'I write about decisions behind my web apps, automation prototypes and quantum computing experiments.',
    contact: 'Have something in mind?',
    invite: 'Let’s build it together.',
    message:
      'Hiring for an internship or full-time role? Tell me about your team. For freelance work, describe your website or the task you’d like to automate.',
    status: 'Available for opportunities',
  });
  add('about', 'about', {
    note: 'I’m from Patna, Bihar. I study in Faridabad, Haryana, while interning at PixiePlot and working with freelance clients.',
  });
  for (const p of projects) {
    const d = studies[p.slug];
    add('projects', p.slug, {
      name: p.name,
      slug: p.slug,
      label: p.label,
      finish: p.slug,
      summary: p.summary,
      highlights: p.highlights.join('\n'),
      featured: '1',
      github: p.github,
      live: 'live' in p ? p.live : '',
      stack: p.stack.join('\n'),
      category: d.category,
      role: d.role,
      headline: d.headline,
      intro: d.intro,
      problem: d.problem,
      solution: d.solution,
      outcome: d.outcome,
      cta:
        p.slug === 'fitsnap'
          ? 'Discuss your web app'
          : p.slug === 'halima-fitness-club'
            ? 'Plan your coaching site'
            : 'Discuss your business site',
      description: p.intro,
    });
    add('tours', p.slug + '--tour', { title: d.walkthrough, note: d.note });
    for (const [key, slide] of Object.entries({
      cover: d.cover,
      phone: d.phone,
      ...Object.fromEntries(d.steps.entries()),
    })) {
      if (slide)
        add('slides', p.slug + '--' + key, {
          title: slide.label,
          alt: slide.alt,
          caption: slide.caption,
        });
    }
    d.details.forEach(([title, body], i) =>
      add('blocks', p.slug + '-' + i, { project: p.slug, type: 'Detail', title, body }),
    );
  }
  chapters.forEach((c, i) =>
    add('story', ['pixie', 'freelance', 'quantum-research', 'mriif', 'education'][i], {
      title: c.title,
      org: c.organisation,
      type: ['Internship', 'Freelance', 'Research', 'Award', 'Education'][i],
      start: ['2026-04', '2026', '2026', '2026-03', '2025'][i],
      end: i === 4 ? '2029' : '',
      expected: i === 4 ? '1' : '0',
      current: c.kind === 'current' ? '1' : '0',
      points: c.points.join('\n'),
      project: c.project || '',
    }),
  );
  add('card', 'card', {
    bio: 'As a PixiePlot intern, I build dashboards and APIs. My freelance work includes client websites and CRM automation prototypes.',
    toolkit: 'React · Next.js · TypeScript\nPostgreSQL · n8n · Webhooks',
    alt: 'Sanskar Sharma in a charcoal suit and tie',
    location: 'India',
    mode: 'Remote',
    availability: 'Open to opportunities',
    workLabel: 'View Projects',
  });
  [
    [
      'Full-stack development',
      'FitSnap',
      'React, Next.js, TypeScript, Tailwind CSS, Node.js, Express, REST APIs',
      'fitsnap',
    ],
    ['Client websites', 'Halima Fitness Club', 'React, TypeScript, Vite, Vercel', 'halima-fitness-club'],
    ['Automation', 'n8n & webhooks', 'Python, n8n, webhooks, WhatsApp API'],
    ['Database', 'PostgreSQL', 'PostgreSQL, Supabase, Prisma'],
    ['Languages', '', 'TypeScript, JavaScript, Python, SQL, C, C++, HTML, CSS'],
    ['Tools', '', 'Git, GitHub, Vercel, Postman, Figma'],
  ].forEach(([name, proof, items, project], i) =>
    add('skills', 'skill-' + i, {
      name,
      proof,
      items,
      project: project || '',
      featured: i < 4 ? '1' : '0',
    }),
  );
  add('contact', 'contact', {
    email: profile.email.slice(7),
    showEmail: '1',
    github: profile.github,
    showGithub: '1',
    linkedin: profile.linkedin,
    showLinkedin: '1',
    zone: profile.zone,
    showLocation: '1',
    availability: s.home[0].status,
  });
  const ids = new Set<string>();
  categories.forEach((name, i) => {
    add('forms', 'form-' + i, {
      name,
      kind: name,
      subject: [
        'Internship Opportunity',
        'Full-Time Opportunity',
        'Freelance Project Enquiry',
        'General Enquiry',
      ][i],
    });
    for (const q of flows[name].choices)
      if (!ids.has(q.id)) {
        ids.add(q.id);
        add('questions', q.id, { title: q.question, options: q.options.join('\n') });
      }
  });
  add('nav', 'nav', {
    home: 'Home',
    story: 'My Story',
    contact: 'Contact',
    articles: 'Articles',
    footer: 'Designed and built with Next.js.',
    work: 'Work',
    links: 'Navigation',
    connect: 'Connect',
  });
  add('resume', 'resume', { name: 'Sanskar-Sharma-Resume.pdf' });
  add('theme', 'theme', {
    ...interactionDefaults,
    loading: 'Opening up the work',
    strap: 'Web · Apps · Automation',
  });
  for (const id of ['work', 'story', 'articles', 'services', 'testimonials', 'certificates', 'contact'])
    add('sections', id, {
      visible: ['services', 'testimonials', 'certificates'].includes(id) ? '0' : '1',
    });
  add('ai', 'ai', {
    intro: 'Ask about his internship at PixiePlot, freelance work, projects or research.',
    questions:
      'Tell me about Sanskar\nShow me his projects\nWhat are his technical skills?\nTell me about his experience\nExplain his quantum research\nI want to hire him\nDownload his résumé',
    enabled: '1',
    model: '1',
    limit: '80',
    experience: '1',
    skills: '1',
    projects: '1',
    services: '1',
    certificates: '1',
    articles: '1',
  });
  add('seo', 'seo', {
    description:
      'Sanskar Sharma is a full-stack web developer in Faridabad. He interns at PixiePlot and builds client websites and automation workflows as a freelancer.',
    index: '1',
  });
  return addProfilePages(s);
}

// Expand pre-profile snapshots on read. The next deliberate save uses the normal revision system.
export function withGitHub(s: Site): Site {
  if (s.gitPage?.length) return s;
  const username =
    s.contact[0].github?.match(
      /^https:\/\/github\.com\/([a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38})\/?$/i,
    )?.[1] || 'sanskarcodespace';
  return {
    ...s,
    gitPage: [
      {
        ...blank('gitPage', 'github-settings'),
        username,
        title: 'GitHub activity.',
        interval: '8',
        visible: '1',
        about: '1',
        assistant: '1',
        description: 'Public development activity, languages and repositories on GitHub.',
      },
    ],
    repoRules: [],
  };
}
export function addProfilePages(input: Site): Site {
  const s = withGitHub(withAppearance(input));
  if (s.bioPage?.length) return s;
  const row = (group: string, id: string, fields: Row) => ({
    ...blank(group, id),
    visible: '1',
    ...fields,
  });
  const project = (id: string) => (s.projects.some((p) => p.id === id) ? id : '');
  const story = (id: string) => s.story.some((t) => t.id === id);
  const bioPage = [
    row('bioPage', 'biography', {
      title: 'Hi, I’m Sanskar.',
      opening: 'I build web apps and automate the work that happens after someone clicks a button.',
      annotation: 'A little about me',
      project: project('fitsnap'),
      showSkills: '1',
      showAwards: '1',
      skillsTitle: 'My workbench.',
      philosophy: project('fitsnap')
        ? 'Give people a chance to check what the software got right. In FitSnap, a photo starts a food log. The person eating the meal confirms what goes in it.'
        : '',
      goals:
        'I’m open to development roles and freelance projects involving web applications and automation.',
      description:
        'Meet Sanskar Sharma and explore his work in web development, automation and quantum computing.',
    }),
  ];
  const notes = [
    [
      'education',
      'At university',
      'From Patna to Faridabad',
      'I’m studying Computer Science and Engineering at Manav Rachna International Institute of Research and Studies. My B.Tech coursework covers data structures, object-oriented programming and databases.',
    ],
    [
      'pixie',
      'At PixiePlot',
      'Behind a children’s story',
      'My work on an AI storytelling app spans sign-in screens, dashboards and REST APIs. I also test story and video generation, report bugs and refine the interface.',
    ],
    [
      'freelance',
      'Independent work',
      'After the first click',
      'For Halima Fitness Club, I connected a coaching enquiry form to WhatsApp. I also prototype workflows that capture enquiries, draft follow-ups and update CRM records.',
    ],
    [
      'quantum-research',
      'An experiment',
      'Six qubits, one question',
      'Could features extracted from medical images help a quantum classifier tell them apart? I used Python and NumPy for the features, then ran a six-qubit Qiskit classifier on IBM Quantum hardware. The test set was small, just 30 images.',
    ],
  ]
    .filter(([id]) => story(id))
    .map(([entry, label, title, body]) =>
      row('notes', 'essay-' + entry, {
        entry,
        label,
        title,
        body,
        project: entry === 'freelance' ? project('halima-fitness-club') : '',
      }),
    );
  const categories = [
    'Frontend',
    'Frontend',
    'Automation',
    'Databases',
    'Programming',
    'Developer tools',
  ];
  const evidence = [
    'FitSnap lets clients check a meal before sharing the log with a coach.',
    'I built the coaching site and its WhatsApp enquiry flow.',
    'I prototype enquiry capture, WhatsApp follow-ups and CRM updates.',
    'FitSnap stores confirmed meals and individual nutrition targets.',
    '',
    '',
  ];
  const skills: Row[] = s.skills.map((r) => {
    const i = categories.findIndex((_, i) => r.id === 'skill-' + i);
    return { category: categories[i] || r.name, description: evidence[i] || '', source: '', ...r };
  });
  const extras = [
    [
      'backend',
      'Backend',
      'Node.js, Express, REST APIs',
      'I work on the REST API features behind sign-in and dashboards.',
      'pixie',
    ],
    [
      'ai',
      'AI',
      'Gemini, Sharp',
      'In FitSnap, Sharp processes the photo and Gemini can suggest foods. The user checks the result.',
      '',
    ],
    [
      'cloud',
      'Cloud',
      'Vercel',
      'I deployed the Halima Fitness Club website and handled domain setup.',
      'freelance',
    ],
    [
      'quantum',
      'Quantum',
      'Qiskit, NumPy, IBM Quantum',
      'I extracted features with NumPy and ran a six-qubit classifier on IBM Quantum hardware.',
      'quantum-research',
    ],
  ];
  for (const [id, name, items, description, entry] of extras) {
    if (
      (entry && !story(entry)) ||
      (id === 'ai' && !project('fitsnap')) ||
      (id === 'cloud' && !project('halima-fitness-club'))
    )
      continue;
    const key = 'workbench-' + id;
    if (!skills.some((r) => r.id === key))
      skills.push({
        ...row('skills', key, {
          name,
          items,
          project: project(id === 'ai' ? 'fitsnap' : id === 'cloud' ? 'halima-fitness-club' : ''),
        }),
        category: name,
        description,
        source: '',
      });
  }
  return {
    ...s,
    bioPage,
    notes,
    skills,
    honours: [],
    certificates: s.certificates.map((c) => ({ category: '', project: '', download: '0', ...c })),
    shelf: [
      {
        ...blank('shelf', 'documents'),
        title: 'Certificates.',
        description: 'Credentials and supporting documents shared by Sanskar Sharma.',
      },
    ],
  };
}
