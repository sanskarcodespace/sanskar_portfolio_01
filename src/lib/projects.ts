export const projects = [
  {
    slug: 'fitsnap',
    label: 'Web Apps',
    name: 'FitSnap',
    summary: 'Nutrition journal for clients and coaches.',
    highlights: [
      'Photo-assisted meal logging',
      'Calorie and nutrient tracking',
      'Coach and user dashboards',
      'PostgreSQL data storage',
      'Responsive app layouts',
    ],
    intro:
      'FitSnap helps clients log meals from photos, confirm portions and track nutrition. Coaches can review food history and set individual targets.',
    stack: ['Next.js', 'TypeScript', 'Prisma', 'PostgreSQL'],
    github: 'https://github.com/sanskarcodespace/FitSnap',
    live: 'https://fit-snap-two.vercel.app/',
  },
  {
    slug: 'halima-fitness-club',
    label: 'Client Work',
    name: 'Halima Fitness Club',
    summary: 'Online coaching website with WhatsApp enquiries.',
    highlights: [
      'Fitness programme finder',
      'WhatsApp consultation enquiries',
      'Responsive page layouts',
      'Custom domain setup',
      'Search metadata and sitemap',
    ],
    intro:
      'I built Halima Fitness Club’s website so visitors can compare ten coaching programmes and prepare a WhatsApp enquiry with their goals and preferred time.',
    stack: ['React', 'TypeScript', 'Vite'],
    github: 'https://github.com/sanskarcodespace/Halima-fitness-club-2',
  },
  {
    slug: 'sanskar-studio',
    label: 'Static Sites',
    name: 'Sanskar Studio',
    summary: 'A business website generated with Python.',
    highlights: [
      'Automated page generation',
      'Reusable page templates',
      'Service and industry pages',
      'Email and phone enquiries',
      'Responsive layouts',
    ],
    intro:
      'I built Sanskar Studio’s website with a Python generator that turns shared templates into eleven linked pages for services, industries and enquiries.',
    stack: ['Python', 'HTML', 'CSS', 'JavaScript'],
    github: 'https://github.com/sanskarcodespace/digital-agency',
  },
] as const;

export type Project = (typeof projects)[number];
