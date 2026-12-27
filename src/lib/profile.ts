import { projects } from './projects';

export const phrases = ['Full-stack apps', 'Client websites', 'AI workflows'] as const;
export const profile = {
  name: 'Sanskar Sharma',
  role: 'Full-stack Web Developer',
  github: 'https://github.com/sanskarcodespace',
  linkedin: 'https://www.linkedin.com/in/sanskarsharma/',
  email: 'mailto:sanskarsharma0310@gmail.com',
  // Use the PDF's SHA-256 prefix to bypass cached copies after a replacement.
  resume: '/Sanskar-Sharma-Resume.pdf?v=7c746af90e31',
  city: 'Faridabad, India',
  zone: 'Asia/Kolkata',
};
export const navigation = [
  { label: 'Home', href: '#home' },
  ...projects.map(({ label, slug }) => ({ label, href: '#door-' + slug })),
  { label: 'My Story', href: '#story' },
  { label: 'Contact', href: '#contact' },
];
export const timing = {
  reading: 2.65,
  turn: 1.24,
  enter: 0.84,
  handoff: 0.72,
  spring: { stiffness: 230, damping: 15 },
};

export function personFor(origin: string) {
  return {
    '@type': 'Person',
    '@id': origin + '/#sanskar',
    name: profile.name,
    jobTitle: profile.role,
    url: origin + '/',
    image: origin + '/hero-suit.webp',
    sameAs: [profile.github, profile.linkedin],
  };
}
