import { profile } from './profile';

export const categories = [
  'Internship opportunity',
  'Full-time opportunity',
  'Freelance project',
  'General enquiry',
] as const;
export type Category = (typeof categories)[number];

const subjects: Record<Category, string> = {
  'Internship opportunity': 'Internship Opportunity',
  'Full-time opportunity': 'Full-Time Opportunity',
  'Freelance project': 'Freelance Project Enquiry',
  'General enquiry': 'General Enquiry',
};

export type Choice = {
  id: string;
  question: string;
  label: string;
  options: readonly string[];
  multiple?: boolean;
  hint?: string;
};

export const first: Choice = {
  id: 'category',
  label: 'Enquiry',
  question: 'What brings you here?',
  options: categories,
};

const hiring: Choice[] = [
  {
    id: 'role',
    label: 'Role',
    question: 'Which role are you hiring for?',
    options: [
      'Full Stack Developer',
      'Frontend Developer',
      'Backend Developer',
      'AI and Automation Developer',
      'Other',
    ],
  },
  {
    id: 'arrangement',
    label: 'Working arrangement',
    question: 'Where would I work?',
    options: ['Remote', 'On-site', 'Hybrid', 'Flexible'],
  },
  {
    id: 'start',
    label: 'Start date',
    question: 'When would you like me to start?',
    options: ['Immediately', 'Within a month', 'Within three months', 'Flexible'],
  },
];

const freelance: Choice[] = [
  {
    id: 'services',
    label: 'Scope',
    question: 'What would you like me to build?',
    multiple: true,
    hint: 'Choose all that apply.',
    options: [
      'Business website',
      'Full-stack web application',
      'Landing page',
      'WhatsApp automation',
      'CRM integration',
      'AI integration',
      'Backend and API development',
      'Something else',
    ],
  },
  {
    id: 'budget',
    label: 'Estimated budget',
    question: 'What is your estimated budget?',
    hint: 'An estimate is fine. We’ll agree on pricing once we’ve discussed the scope.',
    options: [
      'Under ₹5,000',
      '₹5,000 – ₹15,000',
      '₹15,000 – ₹30,000',
      '₹30,000 – ₹50,000',
      '₹50,000+',
      'Let’s discuss',
    ],
  },
  {
    id: 'timeline',
    label: 'Project start',
    question: 'When would you like to start?',
    options: ['As soon as possible', 'Within a month', 'Within three months', 'Just exploring'],
  },
  {
    id: 'client',
    label: 'Client type',
    question: 'Who is this project for?',
    options: ['Established business', 'Startup', 'Agency', 'Personal project', 'Other'],
  },
];

export type Field = {
  id: string;
  label: string;
  optional?: boolean;
  type?: 'email' | 'tel' | 'url' | 'textarea';
  placeholder?: string;
};

const name: Field = { id: 'name', label: 'Name', placeholder: 'Your name' };
const email: Field = { id: 'email', label: 'Email', type: 'email', placeholder: 'you@example.com' };
const company: Field = { id: 'company', label: 'Company name' };
const jobFields: Field[] = [
  { ...name, label: 'Your name' },
  company,
  { ...email, label: 'Work email', placeholder: 'you@company.com' },
  {
    id: 'job',
    label: 'Job description or job link',
    type: 'textarea',
    placeholder: 'Share the role details or paste the listing.',
  },
  { id: 'location', label: 'Location', optional: true },
  { id: 'extra', label: 'Additional message', type: 'textarea', optional: true },
];
const freelanceFields: Field[] = [
  name,
  email,
  { id: 'phone', label: 'Phone number', type: 'tel', optional: true },
  { id: 'business', label: 'Business name', optional: true },
  {
    id: 'website',
    label: 'Existing website',
    type: 'url',
    optional: true,
    placeholder: 'example.com',
  },
  {
    id: 'requirements',
    label: 'Project requirements',
    type: 'textarea',
    placeholder: 'What should the project do, and who will use it?',
  },
];
const generalFields: Field[] = [
  name,
  email,
  { id: 'subject', label: 'Subject' },
  { id: 'message', label: 'Message', type: 'textarea' },
];

const recruitment = { choices: hiring, fields: jobFields, title: 'Tell me about the opportunity.' };
export const flows = {
  'Internship opportunity': recruitment,
  'Full-time opportunity': recruitment,
  'Freelance project': {
    choices: freelance,
    fields: freelanceFields,
    title: 'How can I reach you?',
  },
  'General enquiry': {
    choices: [] as Choice[],
    fields: generalFields,
    title: 'What would you like to ask?',
  },
};

export type Answers = Record<string, string>;
export function validate(field: Field, value: string) {
  const text = value.trim();
  if (!text) return field.optional ? '' : field.label + ' is required.';
  if (
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value) ||
    (field.type !== 'textarea' && /[\r\n\t]/.test(value))
  )
    return 'Remove control characters from this field.';
  if (
    field.type === 'email' &&
    (text.length > 254 ||
      !/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/.test(text) ||
      text.startsWith('.') ||
      text.includes('..') ||
      text.includes('.@') ||
      text
        .split('@')[1]
        .split('.')
        .some((part) => !/^[\p{L}\p{N}-]+$/u.test(part) || /^-|-$/.test(part)))
  )
    return 'Enter an email address like name@example.com.';
  if (
    field.type === 'tel' &&
    (!/^\+?[\d\s().-]+$/.test(text) || !/^\d{7,15}$/.test(text.replace(/\D/g, '')))
  )
    return 'Enter a phone number with 7 to 15 digits.';
  if (field.type === 'url') {
    try {
      const site = new URL(text.includes('://') ? text : 'https://' + text);
      if (
        /[\s\\]/.test(text) ||
        site.username ||
        site.password ||
        !['http:', 'https:'].includes(site.protocol) ||
        !site.hostname.includes('.') ||
        site.hostname.endsWith('.')
      )
        throw new Error();
    } catch {
      return 'Enter a website like example.com.';
    }
  }
  return '';
}

// Only the current branch contributes to the draft, even after a visitor changes direction.
export function makeDraft(
  category: Category,
  answers: Answers,
  services: string[],
  custom?: { recipient: string; subject: string; intro: string; name: string },
) {
  const flow = flows[category];
  const subject = custom?.subject || subjects[category];
  const rows = flow.choices.map((choice) => [
    choice.label,
    choice.multiple ? services.join(', ') : answers[choice.id],
  ]);
  const fields = flow.fields.map((f) => [f.label, answers[f.id]?.trim()]).filter(([, value]) => value);
  const intro =
    category === 'General enquiry'
      ? 'I have a question for you.'
      : category === 'Freelance project'
        ? 'I’d like to discuss a freelance project.'
        : 'I’d like to discuss ' +
          (category === 'Internship opportunity' ? 'an internship' : 'a full-time opportunity') +
          ' at ' +
          answers.company.trim() +
          '.';
  const lines = (pairs: string[][]) => pairs.map(([label, value]) => label + ': ' + value).join('\n');
  const body = [
    'Hi ' + (custom?.name || 'Sanskar') + ',',
    custom?.intro || intro,
    lines(rows),
    lines(fields),
    'Best,\n' + answers.name.trim(),
  ]
    .filter(Boolean)
    .join('\n\n')
    .toWellFormed();
  const href =
    (custom?.recipient || profile.email) +
    '?subject=' +
    encodeURIComponent(subject) +
    '&body=' +
    encodeURIComponent(body.replace(/\r\n?|\n/g, '\r\n'));
  return { subject, body, href };
}
