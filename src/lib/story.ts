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
      'I work on an AI storytelling app for children.',
      'I build sign-in screens, dashboards and the REST API features behind them.',
      'I test story and video generation, report bugs and refine the interface.',
    ],
  },
  {
    year: 2026,
    date: '2026 – Present',
    title: 'Freelance Web Developer & Automation Builder',
    organisation: 'Independent',
    kind: 'current',
    project: 'halima-fitness-club',
    points: [
      'I build client websites and handle hosting, domain setup and technical SEO.',
      'I built and deployed Halima Fitness Club’s coaching site with a WhatsApp enquiry form.',
      'I also prototype workflows that capture enquiries, draft WhatsApp follow-ups and update CRM records.',
    ],
  },
  {
    year: 2026,
    date: '2026',
    title: 'Quantum Computing Research Project',
    organisation: 'Quantum-Based Medical Image Classification',
    points: [
      'I used Python and NumPy to extract spatial and spectral features from medical images.',
      'I built a six-qubit classifier in Qiskit and ran it on IBM Quantum hardware.',
      'On a small test set, the model classified 24 of 30 images correctly (80% accuracy, AUROC 0.8044).',
    ],
  },
  {
    year: 2026,
    date: 'March 2026',
    title: 'First place at MRIIF',
    organisation: 'Innovation in Action — Incubation Success Dialogue',
    kind: 'award',
    points: [
      'The entrepreneurship event focused on turning early ideas into startups.',
    ],
  },
  {
    year: 2025,
    date: '2025 – 2029 (Expected)',
    title: 'Bachelor of Technology (B.Tech)',
    organisation: 'Computer Science and Engineering',
    points: [
      'I study at Manav Rachna International Institute of Research and Studies in Faridabad, India.',
      'My coursework includes data structures, object-oriented programming and databases.',
    ],
  },
];
