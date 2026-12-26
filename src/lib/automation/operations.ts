import 'server-only';
import { groqRequest } from '@/lib/ask/request';
import type { DB } from '@/lib/portfolio-admin/server';
import { WorkflowError } from './model';
import { areaOf, terms, type Idea } from './planning';

export async function meter<T>(
  db: DB,
  worker: boolean,
  kind: 'generation' | 'improvement' | 'research',
  run: (ask: typeof groqRequest) => Promise<T>,
) {
  const ticket = await db.rpc('take_editorial_turn', { activity: kind });
  if (ticket.error || !ticket.data)
    throw new WorkflowError('Automation paused or request limit reached. Review usage before retrying.');
  let success = false,
    tokens: number | null = null;
  try {
    const result = await run(async (signal, args) => {
      const response = await groqRequest(signal, args);
      const used = (
        await response
          .clone()
          .json()
          .catch(() => null)
      )?.usage?.total_tokens;
      if (Number.isSafeInteger(used) && used >= 0) tokens = used;
      return response;
    });
    success = true;
    return result;
  } finally {
    const payload = { success, tokens };
    if (worker) await db.rpc('editorial_receipt', { kind: 'event', ref: ticket.data, payload });
    else await db.from('editorial_events').update(payload).eq('id', ticket.data);
  }
}
export async function discover(db: DB, worker: boolean) {
  return meter(db, worker, 'research', async () => {
    const url = 'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=50';
    const raw = await fetch(url, { signal: AbortSignal.timeout(9000), redirect: 'error', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    if (!Array.isArray(raw?.hits))
      throw new WorkflowError('Front page unavailable. Previous research retained. Retry when online.');
    const ideas: Idea[] = [];
    for (const hit of raw.hits) {
      const title = String(hit.title || '').trim(),
        area = areaOf(title);
      if (!area || !title || title.length > 93 || /[<>\x00-\x1f]/.test(title) || !/^\d+$/.test(hit.objectID))
        continue;
      const keyword = terms(title)
        .filter((t) => !['show', 'ask', 'why', 'new'].includes(t))
        .slice(0, 3)
        .join(' ');
      if (!keyword) continue;
      ideas.push({
        area: area.area,
        topic: 'A look at ' + title,
        keyword,
        secondary: area.secondary,
        url: 'https://news.ycombinator.com/item?id=' + hit.objectID,
        live: true,
      });
    }
    return ideas.slice(0, 8);
  });
}
