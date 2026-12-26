import { z } from 'zod';
const line = (limit: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(limit)
    .regex(/^[^<>\x00-\x1f]+$/);
export const briefSchema = z.strictObject({
  topic: line(104),
  keyword: line(80),
  audience: line(100),
  category: z.uuid(),
  language: z.enum(['English', 'Hindi', 'Hinglish']),
  tone: z.enum(['Practical', 'Conversational', 'Analytical', 'Professional']),
  length: z.enum(['Short', 'Standard', 'Long']),
  social: z.boolean(),
  engine: z.enum(['template', 'groq']),
});
export const postsSchema = z.strictObject({
  linkedin: z.string().max(3000),
  instagram: z.string().max(2200),
  summary: z.string().max(600),
});
export type Brief = z.infer<typeof briefSchema>;
export type Posts = z.infer<typeof postsSchema>;
export type Source = { title: string; url: string; extract: string };
export type Review = {
  sources: Source[];
  flags: string[];
  suggestions: { label: string; href: string }[];
  outline: string[];
  quality?: string[];
};
export type Job = {
  id: string;
  brief: Brief;
  article_id: string | null;
  decision: 'review' | 'approved' | 'rejected' | 'archived';
  notes: Partial<Review>;
  social: Partial<Posts>;
  updated_at: string;
};
export type Run = {
  id: string;
  job_id: string;
  stage: string;
  started_at: string;
  finished_at: string | null;
  attempt: number;
  section: number;
  error: string | null;
  expected: string | null;
};
type Cadence = import('./planning').Controls['cadence'];
export type CloudStatus = {
  armed: boolean;
  seen: string | null;
  checked: string | null;
  last: string | null;
  next: string | null;
  reminders: { id: string; title: string; since: string }[];
  drafts: Cadence;
  drafts_at: string | null;
  freshness: Cadence;
  freshness_at: string | null;
  calls: number;
  requests: number;
  today: number;
  tokens: number;
  pending: boolean;
  history: {
    id: string;
    kind: string;
    state: string;
    scheduled: string;
    started: string | null;
    finished: string | null;
    attempts: number;
    due: string;
    last_error: string | null;
    run: string | null;
    calls: { at: string; error: string | null; tokens: number | null }[] | null;
  }[];
};
export type Dashboard = {
  cloud: CloudStatus | null;
  paused: boolean;
  limit: number;
  used: number;
  connected: boolean;
  ai: boolean;
  controls: import('./planning').Controls;
  plans: import('./planning').Plan[];
  events: import('./planning').Usage[];
  month: number;
  cap: number;
  jobs: Job[];
  runs: Run[];
  articles: { id: string; title: string; slug: string; updated_at: string; status: string }[];
};
export class WorkflowError extends Error {}
export const emptyPosts: Posts = { linkedin: '', instagram: '', summary: '' };
