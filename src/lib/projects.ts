export const projects = [
  {
    slug: 'fitsnap',
    label: 'Web Apps',
    name: 'FitSnap',
    summary: 'Nutrition journal for clients and coaches.',
    highlights: [
      'Photo-assisted meal logging',
      'Calorie and nutrient tracking',
      'Coach and client dashboards',
      'Portion confirmation',
      'Food search and label entry',
    ],
    intro:
      'FitSnap suggests foods from a photo. Clients confirm portions before saving a meal, and coaches review the journal and set nutrition targets.',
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
      'Ten coaching programmes',
      'Custom domain setup',
      'Sitemap and Search Console',
    ],
    intro:
      'I built and deployed Halima Fitness Club’s coaching website. Visitors could compare ten programmes and prepare a WhatsApp enquiry for the coach.',
    stack: ['React', 'TypeScript', 'Vite', 'Vercel'],
    github: 'https://github.com/sanskarcodespace/Halima-fitness-club-2',
  },
  {
    slug: 'sanskar-studio',
    label: 'Static Sites',
    name: 'Sanskar Studio',
    summary: 'Eleven linked pages generated with Python.',
    highlights: [
      'Automated page generation',
      'Reusable page templates',
      'Service and industry pages',
      'Email and phone enquiries',
      'Prefilled enquiry topics',
    ],
    intro:
      'I wrote a Python generator for Sanskar Studio’s website. Shared templates kept service details consistent across eleven static pages.',
    stack: ['Python', 'HTML', 'CSS', 'JavaScript'],
    github: 'https://github.com/sanskarcodespace/digital-agency',
  },
] as const;

export type Project = (typeof projects)[number];
