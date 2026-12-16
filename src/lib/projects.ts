export const projects = [
  {
    slug: 'fitsnap',
    label: 'Web Apps',
    name: 'FitSnap',
    summary: 'Full-stack fitness and nutrition platform.',
    highlights: [
      'Photo-assisted meal logging',
      'Calorie and nutrient tracking',
      'Coach and user dashboards',
      'PostgreSQL data storage',
      'Responsive app layouts',
    ],
    intro:
      'Log a meal from a photo, check the portions and review the day’s nutrition. Coaches can follow each client’s food history and adjust their targets.',
    stack: ['Next.js', 'TypeScript', 'Prisma', 'PostgreSQL'],
    github: 'https://github.com/sanskarcodespace/FitSnap',
    live: 'https://fit-snap-two.vercel.app/',
  },
  {
    slug: 'halima-fitness-club',
    label: 'Client Work',
    name: 'Halima Fitness Club',
    summary: 'A freelance fitness website.',
    highlights: [
      'Fitness programme finder',
      'WhatsApp consultation enquiries',
      'Responsive page layouts',
      'Custom domain setup',
      'Search metadata and sitemap',
    ],
    intro:
      'I built this site for Halima Fitness Club so visitors can compare coaching programmes, find one that fits their goals and start a consultation on WhatsApp.',
    stack: ['React', 'TypeScript', 'Vite'],
    github: 'https://github.com/sanskarcodespace/Halima-fitness-club-2',
  },
  {
    slug: 'sanskar-studio',
    label: 'Static Sites',
    name: 'Sanskar Studio',
    summary: 'A business website built with Python templates.',
    highlights: [
      'Automated page generation',
      'Reusable page templates',
      'Service and industry pages',
      'Email and phone enquiries',
      'Responsive layouts',
    ],
    intro:
      'I wrote a Python generator that turns shared layouts and service copy into static pages. Visitors can browse by industry and reach the studio by phone or email.',
    stack: ['Python', 'HTML', 'CSS', 'JavaScript'],
    github: 'https://github.com/sanskarcodespace/digital-agency',
  },
] as const;

export type Project = (typeof projects)[number];
