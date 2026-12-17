import type { Project } from './projects';

type Chapter = {
  year: number;
  date: string;
  title: string;
  organisation: string;
  points: string[];
  kind?: 'current' | 'award';
  project?: Project['slug'];
};

export const chapters: Chapter[] = [
  {
    year: 2026,
    date: 'April 2026 – Present',
    title: 'Product Development Intern',
    organisation: 'PixiePlot Private Limited',
    kind: 'current',
    points: [
      'I help build an AI platform for personalised children’s stories.',
      'I develop dashboard and sign-in interfaces and contribute to the REST APIs behind them.',
      'I test story and video generation, flag bugs and refine the interface.',
    ],
  },
  {
    year: 2026,
    date: '2026 – Present',
    title: 'Freelance Web Developer & Automation Builder',
    organisation: 'Independent client work and prototypes',
    kind: 'current',
    project: 'halima-fitness-club',
    points: [
      'I build responsive sites for businesses and handle technical SEO, deployment and domain setup.',
      'I delivered Halima Fitness Club’s site with WhatsApp enquiries.',
      'I also prototype WhatsApp follow-ups and CRM workflows using APIs.',
    ],
  },
  {
    year: 2026,
    date: '2026',
    title: 'Quantum Computing Research Project',
    organisation: 'Quantum-Based Medical Image Classification',
    points: [
      'I used Python and NumPy to extract spatial and spectral features from medical images for this academic project.',
      'I encoded the features in Qiskit circuits and ran them on IBM Quantum hardware.',
      'I tested hybrid quantum-classical optimisation and compared classification performance.',
    ],
  },
  {
    year: 2026,
    date: 'March 2026',
    title: 'First Position',
    organisation: 'Innovation in Action — Incubation Success Dialogue',
    kind: 'award',
    points: [
      'I took first place at MRIIF’s innovation and entrepreneurship event on turning practical ideas into startups.',
    ],
  },
  {
    year: 2025,
    date: '2025 – 2029 (Expected)',
    title: 'Bachelor of Technology',
    organisation: 'Computer Science and Engineering',
    points: [
      'I study at Manav Rachna International Institute of Research and Studies in Faridabad, India.',
      'I apply data structures, object-oriented programming and database design in my software projects, internship and freelance work.',
    ],
  },
];
