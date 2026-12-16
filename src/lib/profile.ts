export const phrases = ['Full-stack apps', 'Client websites', 'AI workflows'] as const;
export const profile = {
  name: 'Sanskar Sharma',
  role: 'Full-stack Developer',
  github: 'https://github.com/sanskarcodespace',
  linkedin: 'https://www.linkedin.com/in/sanskarsharma/',
  email: 'mailto:sanskarsharma0310@gmail.com',
  resume: '/Sanskar-Sharma-Resume.pdf',
  city: 'Faridabad, India',
  zone: 'Asia/Kolkata',
};
export const work = [
  { label: 'Web Apps', name: 'FitSnap', href: 'https://fit-snap-two.vercel.app/' },
  {
    label: 'Client Work',
    name: 'Halima Fitness Club',
    href: profile.github + '/Halima-fitness-club-2',
  },
  { label: 'Static Sites', name: 'Sanskar Studio', href: profile.github + '/digital-agency' },
];
export const navigation = [
  { label: 'Home', href: '#home' },
  ...work,
  { label: 'My Story', href: profile.linkedin },
  { label: 'Contact', href: profile.email },
];
export const timing = {
  reading: 2.65,
  turn: 1.24,
  enter: 0.84,
  handoff: 0.58,
  spring: { stiffness: 230, damping: 15 },
};
