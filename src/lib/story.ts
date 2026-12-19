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
      'I work on an AI platform that creates personalised stories for children.',
      'I build dashboard and sign-in screens and contribute to the REST APIs they use.',
      'I test story and video generation, report bugs and refine the interface.',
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
      'I build responsive websites and handle domain setup, deployment and technical SEO.',
      'For Halima Fitness Club, I connected a coaching programme directory to a WhatsApp enquiry form.',
      'I also build prototypes for WhatsApp follow-ups and CRM automation.',
    ],
  },
  {
    year: 2026,
    date: '2026',
    title: 'Quantum Computing Research Project',
    organisation: 'Quantum-Based Medical Image Classification',
    points: [
      'I used Python and NumPy to extract spatial and spectral features from medical images.',
      'I encoded the features in Qiskit circuits and ran them on IBM Quantum hardware.',
      'I tested hybrid quantum-classical optimisation and compared classification performance.',
    ],
  },
  {
    year: 2026,
    date: 'March 2026',
    title: 'First place',
    organisation: 'Innovation in Action — Incubation Success Dialogue',
    kind: 'award',
    points: [
      'I won first place at MRIIF’s entrepreneurship event, where participants explored how to turn ideas into startups.',
    ],
  },
  {
    year: 2025,
    date: '2025 – 2029 (Expected)',
    title: 'Bachelor of Technology (B.Tech)',
    organisation: 'Computer Science and Engineering',
    points: [
      'I study at Manav Rachna International Institute of Research and Studies in Faridabad, India.',
      'I apply what I learn about data structures, object-oriented programming and databases in my internship and freelance projects.',
    ],
  },
];
