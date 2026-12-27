import type { Entry } from '@/lib/commands';
const clean = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
    .trim();
export function index(items: Entry[]) {
  return items.map((item) => ({
    item,
    name: clean(item.title),
    info: clean(item.group + ' ' + item.hint + ' ' + item.terms),
  }));
}
function score(part: string, name: string, info: string) {
  if (name === part) return 120;
  if (name.startsWith(part)) return 90;
  if (name.includes(' ' + part)) return 78;
  if (name.includes(part)) return 66;
  if (info.includes(part)) return 50;
  if (part.length < 2) return 0;
  let i = 0,
    first = -1;
  for (let j = 0; j < name.length; j++) {
    if (name[j] === part[i]) {
      if (!i) first = j;
      if (++i === part.length) return Math.max(10, 45 - (j - first - part.length) - first * 0.5);
    }
  }
  // Accept one misspelling or a swapped pair in a name.
  if (part.length >= 4)
    for (const word of name.split(' ')) {
      if (Math.abs(part.length - word.length) > 1) continue;
      const [a, b] = part.length >= word.length ? [part, word] : [word, part];
      let k = 0;
      while (k < b.length && a[k] === b[k]) k++;
      if (
        a.slice(k + 1) === b.slice(k + Number(a.length === b.length)) ||
        (a[k] === b[k + 1] && a[k + 1] === b[k] && a.slice(k + 2) === b.slice(k + 2))
      )
        return 32;
    }
  return 0;
}
export function matches(items: ReturnType<typeof index>, q: string) {
  const query = clean(q),
    parts = query.split(/\s+/);
  if (!query) return [];
  return items
    .map(({ item, name, info }) => {
      const scores = parts.map((p) => score(p, name, info));
      return {
        item,
        rank: scores.includes(0)
          ? 0
          : scores.reduce((a, b) => a + b, 0) + (name === query ? 200 : name.startsWith(query) ? 52 : 0),
      };
    })
    .filter((x) => x.rank)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 48)
    .map((x) => x.item);
}

const frequencyKey = 'portfolio:command-counts',
  historyKey = 'portfolio:recent';
export type Memory = { recent: string[]; counts: Record<string, number> };
export function loadMemory(): Memory {
  try {
    const recent = JSON.parse(sessionStorage.getItem(historyKey) || '[]'),
      counts = JSON.parse(localStorage.getItem(frequencyKey) || '{}');
    if (Array.isArray(recent) && counts && typeof counts === 'object')
      return { recent: recent.slice(0, 4), counts };
  } catch {}
  return { recent: [], counts: {} };
}
export function record(item: Entry, query: string) {
  try {
    const m = loadMemory();
    // Record selected destinations only, never raw queries, email or chat content.
    if (query.trim())
      sessionStorage.setItem(
        historyKey,
        JSON.stringify([item.id, ...m.recent.filter((id) => id !== item.id)].slice(0, 4)),
      );
    if (item.group === 'Quick action') {
      m.counts[item.id] = (Number(m.counts[item.id]) || 0) + 1;
      localStorage.setItem(frequencyKey, JSON.stringify(m.counts));
    }
  } catch {}
}
export function forget() {
  try {
    sessionStorage.removeItem(historyKey);
    localStorage.removeItem(frequencyKey);
  } catch {}
}
export function ordered(items: Entry[], m: Memory) {
  const frequent = items
    .filter((x) => x.group === 'Quick action' && m.counts[x.id] >= 2)
    .sort((a, b) => m.counts[b.id] - m.counts[a.id])
    .slice(0, 3);
  const recent = m.recent.flatMap((id) => items.filter((x) => x.id === id && !frequent.includes(x)));
  return [
    ...recent.map((x) => ({ ...x, group: 'Recent searches' })),
    ...frequent.map((x) => ({ ...x, group: 'Frequently used' })),
    ...items.filter((x) => !recent.includes(x) && !frequent.includes(x)),
  ];
}
