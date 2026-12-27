export const roles = ['recruiter', 'client', 'explorer'] as const;
export type Role = (typeof roles)[number];
export const actions = [
  'work',
  'story',
  'hire',
  'resume',
  'ability',
  'contact',
  'dark',
  'light',
  'linkedin',
  'github',
  'activity',
  'email',
  'san3d',
  'automation',
] as const;
export type Action = (typeof actions)[number];
export const validSlug = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
export const validAnchor = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z][a-z0-9-]{0,100}$/.test(value);
export type Source = { slug: string; anchor: string; title: string; heading: string; edition: string };
export type Plan = {
  sources?: Source[];
  unavailable?: boolean;
  actions: Action[];
  projects: number[];
  suggestions: string[];
  lang: 'en' | 'hi' | 'mix';
};
export type Mode = 'guide' | 'groq' | 'cached' | 'limited' | 'offline';
export type Turn = Plan & { question: string; answer: string; mode: Mode; stopped?: boolean };
export const limit = 450;
export const historyLimit = 4;
export function clean(input: string) {
  return input
    .normalize('NFKC')
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
}

// Reject personal contact details before persistence or forwarding.
export function sensitive(input: string) {
  const normalized = clean(input).replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 2406));
  return /@|(?:\p{Nd}[\s().+\-/]*){7}|(?:gsk_|sk-|AIza|ghp_|Bearer\s+)\S+|(?:my|mera|मेरे|मेरा)\s+(?:password|address|passcode|aadhar|aadhaar|पता)\b/iu.test(
    normalized,
  );
}

export function isPlan(value: unknown): value is Plan {
  const plan = value as Plan;
  return (
    !!plan &&
    ['en', 'hi', 'mix'].includes(plan.lang) &&
    (plan.sources === undefined ||
      (Array.isArray(plan.sources) &&
        plan.sources.length <= 3 &&
        plan.sources.every(
          (s) =>
            s &&
            validSlug(s.slug) &&
            validAnchor(s.anchor) &&
            typeof s.title === 'string' &&
            typeof s.heading === 'string' &&
            typeof s.edition === 'string',
        ))) &&
    Array.isArray(plan.actions) &&
    plan.actions.length <= 4 &&
    plan.actions.every((a) => actions.includes(a)) &&
    Array.isArray(plan.projects) &&
    plan.projects.length <= 3 &&
    plan.projects.every((n) => Number.isSafeInteger(n) && n >= 0 && n < 240) &&
    Array.isArray(plan.suggestions) &&
    plan.suggestions.length <= 4 &&
    plan.suggestions.every((s) => typeof s === 'string' && s.length <= 120 && !sensitive(s))
  );
}

export function isTurn(value: unknown): value is Turn {
  const turn = value as Turn;
  return (
    isPlan(turn) &&
    typeof turn.question === 'string' &&
    turn.question.length <= limit &&
    typeof turn.answer === 'string' &&
    turn.answer.length <= 1600 &&
    !sensitive(turn.question) &&
    !sensitive(turn.answer) &&
    ['guide', 'groq', 'cached', 'limited', 'offline'].includes(turn.mode)
  );
}
