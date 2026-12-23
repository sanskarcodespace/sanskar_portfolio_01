export const actions = {
  resume: 'Résumé clicks',
  hire: 'Hire Me clicks',
  enquiry: 'Enquiries started',
  draft: 'Email drafts prepared',
  email: 'Open email app clicks',
  copy: 'Draft copies',
  github: 'GitHub clicks',
  linkedin: 'LinkedIn clicks',
  door: 'Project doors opened',
  ability: 'Ability Card opens',
  assistant: 'Assistant opens',
  question: 'Questions asked',
  complete: 'Article ends reached',
  bookmark: 'Bookmarks added',
  share: 'Share actions',
} as const;
export const sources = ['Direct', 'Search', 'LinkedIn', 'GitHub', 'Social', 'Other referral'] as const;
export const outcomes = ['groq', 'cached', 'guide', 'limited', 'offline', 'error', 'cancelled'] as const;
export type Signal =
  | { kind: Exclude<keyof typeof actions, 'door' | 'question'> | 'view' }
  | { kind: 'door'; project: string }
  | { kind: 'question'; first: boolean }
  | { kind: 'answer'; outcome: (typeof outcomes)[number]; related: boolean; ms: number }
  | { kind: 'engage'; seconds: number };

export function track(signal: Signal) {
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent('portfolio:measure', { detail: signal }));
}
