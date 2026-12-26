import type { Brief } from './model';
import { projects } from '@/lib/projects';

export type Controls = {
  daily_limit: number;
  monthly_limit: number;
  editorial: boolean;
  optimize: boolean;
  cadence: 'off' | 'daily' | 'weekly' | 'monthly';
  research_at: string | null;
  research_day: number | null;
  researched_at: string | null;
  heartbeat: string | null;
  topics: Idea[];
  paused: boolean;
};
export type Plan = {
  series?:boolean;
  id: string;
  brief: Brief;
  due: string;
  updated_at: string;
  state: 'planned' | 'scheduled' | 'running' | 'complete' | 'failed' | 'cancelled';
  job_id: string | null;
  error: string | null;
};
export type Usage = {
  kind: 'research' | 'generation' | 'improvement';
  started_at: string;
  tokens: number | null;
  success: boolean | null;
};
export type Idea = {
  area: string;
  topic: string;
  keyword: string;
  secondary: string;
  url: string;
  live?: boolean;
  source?: string;
  kind?: 'Trending' | 'Update' | 'Evergreen';
  published?: string;
  by?: string;
};
export const seeds: Idea[] = [
  [
    'Web development',
    'When to revalidate a cached HTTP response',
    'HTTP caching',
    'Cache-Control',
    'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching',
  ],
  [
    'AI',
    'How to test an AI assistant when its sources disagree',
    'AI evaluation',
    'source attribution',
    'https://www.nist.gov/itl/ai-risk-management-framework',
  ],
  [
    'Automation',
    'Building a review queue for an n8n workflow',
    'n8n workflow',
    'manual review',
    'https://docs.n8n.io/workflows/',
  ],
  [
    'Freelancing',
    'What to agree on before a freelance website handover',
    'website handover',
    'client acceptance criteria',
    'https://www.w3.org/WAI/planning/',
  ],
  [
    'Programming',
    'When TypeScript narrowing is safer than a type assertion',
    'TypeScript narrowing',
    'type guards',
    'https://www.typescriptlang.org/docs/handbook/2/narrowing.html',
  ],
  [
    'Quantum computing',
    'How to read the results of a quantum circuit',
    'quantum computing',
    'qubit measurement',
    'https://www.ibm.com/think/topics/quantum-computing',
  ],
].map(([area, topic, keyword, secondary, url]) => ({ area, topic, keyword, secondary, url }));
export const areas = [
  /web\b|browser|next\.?js|css|html|javascript|http|react\b|accessib|सुलभ/i,
  /\b(?:ai|llm|gpt|claude|agents?|inference|models?|groq)\b|machine learning|artificial intelligence|एआई/i,
  /automation|automate|n8n|workflow|webhook|ऑटोमेशन/i,
  /freelanc|client work|client project|agency|handover|फ्रीलांस/i,
  /typescript|python|rust\b|programming|code\b|compiler|database|function|postgres|कोड/i,
  /quantum|qubit|क्वांटम/i,
];
export function areaOf(text: string) {
  const found = [5, 2, 3, 1, 0, 4].find((i) => areas[i].test(text));
  return found === undefined ? undefined : seeds[found];
}
export const norm = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
export const terms = (s: string) => [
  ...new Set(
    norm(s)
      .split(' ')
      .filter(
        (x) =>
          (x.length > 2 || x === 'ai') &&
          !/^(the|and|how|for|use|what|can|with|this|that|your|from|are|एक|और|लिए|क्या|कैसे|है|हैं|जब|का|की|hai|kya)$/.test(
            x,
          ),
      ),
  ),
];
export function intent(text: string) {
  if (/\b(vs|versus|compare|comparison|better|choose|best|safer)\b|तुलना|बेहतर/i.test(text))
    return 'Compare options';
  if (/\b(hire|pricing|cost|quote|budget|service)\b|कीमत/i.test(text)) return 'Evaluate a service';
  if (/\b(how|fix|build|building|implement|test|setup|tutorial|kaise)\b|कैसे/i.test(text))
    return 'Complete a task';
  return 'Understand a concept';
}
export function overlaps(title: string, keyword: string, other: string, focus?: string) {
  const a = terms(title + ' ' + keyword),
    b = terms(other + ' ' + (focus || ''));
  return (
    norm(title) === norm(other) ||
    !!(norm(keyword) && norm(keyword) === norm(focus || '')) ||
    a.filter((w) => b.includes(w)).length >= Math.max(2, Math.ceil(Math.min(a.length, b.length) * 0.6))
  );
}
export function linksFor(text: string) {
  const match = [
    /fitsnap|food|nutrition|meal|photo|image|fitness app/i,
    /halima|gym|coach|whatsapp|freelanc|handover/i,
    /studio|agency|static site|python|templating/i,
  ];
  return projects
    .filter((p, i) => match[i]?.test(text))
    .map((p) => ({ label: p.name, href: '/projects/' + p.slug }));
}
export const istInput = (d: string | number) =>
  new Date(new Date(d).getTime() + 19800000).toISOString().slice(0, 16);
export function nextResearch(at: string, cadence: Controls['cadence'], day: number, now = Date.now()) {
  if (cadence === 'off') return null;
  const d = new Date(Date.parse(at) + 19800000);
  do {
    if (cadence === 'monthly') {
      d.setUTCMonth(d.getUTCMonth() + 2, 0);
      d.setUTCDate(Math.min(day, d.getUTCDate()));
    } else d.setUTCDate(d.getUTCDate() + (cadence === 'daily' ? 1 : 7));
  } while (d.getTime() - 19800000 <= now);
  return new Date(d.getTime() - 19800000).toISOString();
}
