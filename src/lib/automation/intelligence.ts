import type { Issue } from '@/lib/portfolio-admin/types';
import { intent, areaOf, terms, norm, seeds, overlaps, type Idea } from './planning';

const guides: Record<string, [string, string, string, string]> = {
  'Web development': [
    'Building a fast, accessible website',
    'on a slow connection',
    'browser compatibility',
    'a performance budget',
  ],
  AI: [
    'Building a reliable AI assistant',
    'for a small knowledge base',
    'incorrect answers',
    'a source review',
  ],
  Automation: [
    'Designing reliable automation workflows',
    'without duplicate runs',
    'retry behaviour',
    'a manual approval step',
  ],
  Freelancing: [
    'From client brief to website handover',
    'for a first client project',
    'project scope',
    'a handover checklist',
  ],
  Programming: [
    'Writing maintainable application code',
    'in an existing codebase',
    'edge cases',
    'automated tests',
  ],
  'Quantum computing': [
    'A practical introduction to quantum circuits',
    'for beginners',
    'measurement errors',
    'a circuit simulation',
  ],
};
export const kindOf = (idea: Idea) => idea.kind || (idea.live ? 'Trending' : 'Evergreen');
export const originOf = (idea: Idea) =>
  idea.source || (idea.live ? 'Hacker News' : new URL(idea.url).hostname);
export function study(keyword: string, area: string, title = keyword) {
  const k = keyword.trim().replace(/[.?!]+$/, '');
  const [pillar, context, issue, technique] = guides[area] ?? [
    k + ' explained',
    'for beginners',
    'common mistakes',
    'a worked example',
  ];
  const goal = intent(title);
  const lead =
    goal === 'Compare options'
      ? 'What trade-offs matter when comparing'
      : goal === 'Evaluate a service'
        ? 'What should a client ask about'
        : goal === 'Complete a task'
          ? 'How do you get started with'
          : 'What is';
  return {
    pillar,
    goal,
    questions: [
      lead + ' ' + k + '?',
      'How does ' + k + ' affect ' + issue + '?',
      'How can you check ' + k + ' with ' + technique + '?',
    ],
    longTail: [k + ' ' + context, k + ' troubleshooting guide', k + ' with ' + technique],
  };
}
export function relatedArticles(text: string, items: Issue[]) {
  const vocabulary = new Set(terms(text));
  return items
    .map((a) => {
      const shared = terms([a.title, a.design?.focus, a.seo_title, a.subtitle].join(' ')).filter((w) =>
        vocabulary.has(w),
      );
      const exact = a.design?.focus && norm(text).includes(norm(a.design?.focus));
      return { a, shared, strength: shared.length + (exact ? 3 : 0) };
    })
    .filter((x) => x.strength >= 2)
    .sort((a, b) => b.strength - a.strength);
}
export function evaluate(ideas: Idea[], articles: Issue[]) {
  const active = articles.filter((a) => a.status !== 'archived');
  const topics = ideas.map((i) => {
    const candidates = active.filter((a) => overlaps(i.topic, i.keyword, a.title, a.design.focus));
    const related = relatedArticles(i.topic + ' ' + i.keyword, active)[0]?.a;
    return { ...i, match: candidates[0], related, guide: study(i.keyword, i.area, i.topic) };
  });
  const conflicts = active.flatMap((a, k) =>
    active
      .slice(k + 1)
      .filter((b) => overlaps(a.title, a.design.focus || '', b.title, b.design.focus))
      .map((b) => ({
        a,
        b,
        reason:
          a.design.focus && norm(a.design.focus) === norm(b.design.focus || '')
            ? 'Same focus phrase'
            : 'Shared headline terms',
      })),
  );
  const clusters = seeds.map(({ area }) => {
    const articles = active.filter(
      (a) => areaOf([a.title, a.design.focus, a.subtitle].join(' '))?.area === area,
    );
    return { area, pillar: guides[area][0], articles, topics: topics.filter((t) => t.area === area) };
  });
  return { topics, conflicts, clusters, active };
}
