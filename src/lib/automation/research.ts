import 'server-only';
import { SaxesParser } from 'saxes';
import { WorkflowError } from './model';
import { areaOf, norm, terms, seeds, type Idea } from './planning';

const feeds = [
  ['web.dev', 'https://web.dev/static/blog/feed.xml', 'web.dev', 0],
  ['Google Search Central', 'https://developers.google.com/search/blog/feed.xml', 'developers.google.com', 0],
  ['Hugging Face', 'https://huggingface.co/blog/feed.xml', 'huggingface.co', 1],
  ['n8n', 'https://blog.n8n.io/rss/', 'blog.n8n.io', 2],
  ['arXiv · quant-ph', 'https://rss.arxiv.org/rss/quant-ph', 'arxiv.org', 5],
] as const;
const cached = new Map<string, { until: number; ideas: Idea[] }>();
const pending = new Map<string, Promise<Idea[]>>();
export async function readPublic(url: string, limit = 600000) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(7500),
    redirect: 'error',
    cache: 'no-store',
    credentials: 'omit',
  });
  if (!r.ok || !r.body) throw Error('Source unavailable');
  const reader = r.body.getReader(),
    decoder = new TextDecoder();
  let text = '',
    size = 0;
  try {
    while (size < limit) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value.subarray(0, limit - size), { stream: true });
      size += value.byteLength;
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
  return text + decoder.decode();
}

function source(name: string, read: () => Promise<Idea[]>) {
  const hit = cached.get(name);
  if (hit && hit.until > Date.now()) return Promise.resolve(hit.ideas);
  const prev = pending.get(name);
  if (prev) return prev;
  const task = read()
    .then((ideas) => {
      cached.set(name, { until: Date.now() + 1800000, ideas });
      return ideas;
    })
    .catch(() => [] as Idea[])
    .finally(() => pending.delete(name));
  pending.set(name, task);
  return task;
}
function clean(s: string) {
  return s
    .replace(/&#(?:x([\da-f]+)|(\d+));/gi, (_, hex, num) =>
      String.fromCodePoint(Math.min(0x10ffff, hex ? parseInt(hex, 16) : Number(num))),
    )
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/[\s\u200b]+/g, ' ')
    .trim();
}
function idea(
  title: string,
  url: string,
  source: string,
  fallback?: number,
  date?: string,
  tags?: string[],
  by?: string,
): Idea[] {
  const topic = clean(title).replace(/^(show hn|ask hn):\s*/i, '');
  if (topic.length < 10 || /[<>\x00-\x1f]/.test(topic)) return [];
  const group = fallback === undefined ? areaOf(topic + ' ' + (tags || []).join(' ')) : seeds[fallback];
  if (!group) return [];
  const phrases = terms(topic).filter(
    (w) =>
      !/^(new|get|why|ask|show|can|work|when|more|into|about|using|should|does|has|will|which|where|building|introducing)$/.test(
        w,
      ),
  );
  const keyword = (tags?.length ? tags.slice(0, 2) : phrases.slice(0, 3)).join(' ').slice(0, 80);
  if (!keyword) return [];
  const published = date && Number.isFinite(Date.parse(date)) ? new Date(date).toISOString() : undefined;
  return [
    {
      topic: topic.length > 104 ? topic.slice(0, 104).replace(/\s+\S*$/, '') : topic,
      area: group.area,
      url,
      source,
      keyword,
      secondary: phrases.slice(3, 6).join(' ') || group.secondary,
      kind: fallback === undefined ? 'Trending' : 'Update',
      published,
      by,
    },
  ];
}
export function feedItems(xml: string, feed: (typeof feeds)[number]) {
  const [sourceName, , host, group] = feed;
  const rows: Idea[] = [];
  const parser = new SaxesParser();
  let inside = false,
    field = '',
    item: Record<string, string> = {};
  parser.on('doctype', () => {
    throw Error('Unexpected DTD');
  });
  parser.on('opentag', (n) => {
    if (n.name === 'item') {
      inside = true;
      item = {};
    }
    field = inside && ['title', 'pubDate', 'link'].includes(n.name) ? n.name : '';
  });
  const collect = (text: string) => {
    if (field) item[field] = (item[field] || '') + text;
  };
  parser.on('text', collect);
  parser.on('cdata', collect);
  parser.on('closetag', (n) => {
    field = '';
    if (n.name !== 'item') return;
    inside = false;
    if (!item.link || !item.title || rows.length >= 3) return;
    try {
      const u = new URL(item.link.trim());
      if (u.protocol !== 'https:' || u.hostname !== host || u.username || u.password || u.port) return;
      rows.push(...idea(item.title, u.href, sourceName, group, item.pubDate));
    } catch {}
  });
  parser.write(xml);
  if (!rows.length) parser.close();
  return rows;
}
export async function gather(): Promise<Idea[]> {
  const groups = await Promise.all([
    source('hn', async () => {
      const { hits } = JSON.parse(
        await readPublic('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=50'),
      );
      return hits
        .flatMap((h: { title: string; objectID: string; created_at: string }) =>
          h.title && /^\d+$/.test(h.objectID)
            ? idea(
                h.title,
                'https://news.ycombinator.com/item?id=' + h.objectID,
                'Hacker News',
                undefined,
                h.created_at,
              )
            : [],
        )
        .slice(0, 4);
    }),
    source('stack', async () => {
      const { items } = JSON.parse(
        await readPublic(
          'https://api.stackexchange.com/2.3/questions?order=desc&sort=hot&site=stackoverflow&pagesize=20',
        ),
      );
      return items
        .flatMap(
          (q: { title: string; question_id: number; tags: string[]; owner?: { display_name: string } }) =>
            q.title && Number.isSafeInteger(q.question_id)
              ? idea(
                  q.title,
                  'https://stackoverflow.com/questions/' + q.question_id,
                  'Stack Overflow',
                  undefined,
                  undefined,
                  q.tags,
                  clean(q.owner?.display_name || ''),
                )
              : [],
        )
        .slice(0, 4);
    }),
    ...feeds.map((feed) =>
      source(feed[0], async () =>
        feedItems(await readPublic(feed[1], feed[3] === 5 ? 1500000 : 600000), feed),
      ),
    ),
  ]);
  const unique = new Map(groups.flat().map((i) => [norm(i.topic), i]));
  if (!unique.size)
    throw new WorkflowError('Sources are unavailable. Previous research retained. Retry later.');
  return [...unique.values()];
}
