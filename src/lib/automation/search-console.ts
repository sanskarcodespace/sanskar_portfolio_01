import 'server-only';
import { z } from 'zod';

const metrics = z.object({
  clicks: z.number().nonnegative(),
  impressions: z.number().nonnegative(),
  ctr: z.number().min(0).max(1),
  position: z.number().nonnegative(),
  keys: z.array(z.string()),
});
const response = z.object({ rows: z.array(metrics).default([]) });
export type PerformanceRow = {
  url: string;
  query?: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  action?: string;
};
export type SearchReport = {
  startDate: string;
  endDate: string;
  articles: PerformanceRow[];
  queries: PerformanceRow[];
};
let last: { key: string; until: number; report: Promise<SearchReport> } | undefined;
export function searchReady() {
  return (
    process.env.PORTFOLIO_GSC_ENABLED === 'true' &&
    !!process.env.PORTFOLIO_GSC_READ_TOKEN?.trim() &&
    /^(?:sc-domain:[a-z0-9.-]+|https?:\/\/[a-z0-9.-]+\/[^\s?#]*)$/i.test(
      process.env.PORTFOLIO_GSC_PROPERTY || '',
    )
  );
}
export async function searchReport() {
  if (!searchReady()) throw Error('Disabled');
  const property = process.env.PORTFOLIO_GSC_PROPERTY!;
  if (last && last.key === property && Date.now() < last.until) return last.report;
  const date = (days: number) =>
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Los_Angeles' }).format(
      Date.now() - days * 86400000,
    );
  const range = { startDate: date(30), endDate: date(3) };
  const load = async (dimensions: string[]) => {
    const r = await fetch(
      'https://www.googleapis.com/webmasters/v3/sites/' +
        encodeURIComponent(property) +
        '/searchAnalytics/query',
      {
        method: 'POST',
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
        headers: {
          Authorization: 'Bearer ' + process.env.PORTFOLIO_GSC_READ_TOKEN!.trim(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...range,
          dimensions,
          type: 'web',
          dataState: 'final',
          rowLimit: 1000,
          dimensionFilterGroups: [
            { filters: [{ dimension: 'page', operator: 'includingRegex', expression: '/articles/[^/?#]+' }] },
          ],
        }),
      },
    );
    if (!r.ok) throw Error('No access');
    const rows: PerformanceRow[] = [];
    for (const { keys, ...values } of response.parse(await r.json()).rows) {
      if (
        keys.length !== dimensions.length ||
        !/^https?:\/\/[^/]+\/articles\/[^/?#]+\/?(?:[?#].*)?$/.test(keys[0])
      )
        continue;
      rows.push({ ...values, url: keys[0], query: keys[1] });
    }
    return rows;
  };
  const report = Promise.all([load(['page']), load(['page', 'query'])]).then(([articles, queries]) => {
    const clicks = articles.reduce((n, a) => n + a.clicks, 0),
      views = articles.reduce((n, a) => n + a.impressions, 0);
    for (const a of articles) {
      if (!a.impressions) continue;
      if (!a.clicks)
        a.action = 'Impressions without clicks. Compare the search queries with the title and description.';
      else if (views && a.ctr < clicks / views)
        a.action =
          'Below the combined article CTR. Check whether the snippet answers the query and compare average positions.';
      else if (a.position > 10)
        a.action = 'Review coverage of the leading query and add a relevant internal link.';
    }
    return { ...range, articles, queries };
  });
  last = { key: property, report, until: Date.now() + 15 * 60000 };
  try {
    return await report;
  } catch (e) {
    if (last?.report === report) last = undefined;
    throw e;
  }
}
