import { createHmac } from 'node:crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { actions, sources, outcomes } from '@/lib/analytics/events';
import { stream } from '@/lib/analytics/server';
import { cookieName, database, privateHeaders } from '@/lib/portfolio-admin/server';
import { release } from '@/lib/cms/server';

const projectSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validPage = (p: string) =>
  p === '/' ||
  p === '/articles' ||
  p === '/github' ||
  p === '/about' ||
  p === '/certificates' ||
  (p.startsWith('/projects/') && projectSlug.test(p.slice(10))) ||
  /^\/articles\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p);
const basic = Object.keys(actions).filter((k) => k !== 'door' && k !== 'question');
const schema = z.strictObject({
  consent: z.literal(true),
  id: z.uuidv4().toLowerCase(),
  visitor: z.uuidv4().toLowerCase(),
  session: z.uuidv4().toLowerCase(),
  page: z.string().max(160).refine(validPage),
  source: z.enum(sources),
  event: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.enum(['view', ...basic]) }),
    z.strictObject({ kind: z.literal('door'), project: z.string().max(72).regex(projectSlug) }),
    z.strictObject({ kind: z.literal('engage'), seconds: z.int().min(1).max(60) }),
    z.strictObject({ kind: z.literal('question'), first: z.boolean() }),
    z.strictObject({
      kind: z.literal('answer'),
      outcome: z.enum(outcomes),
      ms: z.int().min(0).max(60000),
      related: z.boolean(),
    }),
  ]),
});
const limits = new Map<string, number>();
let minute = -1,
  requests = 0;
function allow(visitor?: string) {
  const now = Math.floor(Date.now() / 60000);
  if (minute !== now) {
    minute = now;
    requests = 0;
    limits.clear();
  }
  if (!visitor) return ++requests <= 1200;
  const count = (limits.get(visitor) || 0) + 1;
  limits.set(visitor, count);
  return count <= 80;
}
function deviceInfo(agent: string) {
  const browser = /Edg(?:e|iOS|A)?\//i.test(agent)
    ? 'Edge'
    : /OPR\//i.test(agent)
      ? 'Opera'
      : /Firefox|FxiOS/i.test(agent)
        ? 'Firefox'
        : /Chrome|CriOS/i.test(agent)
          ? 'Chrome'
          : /Safari/i.test(agent)
            ? 'Safari'
            : 'Other';
  const device = /iPad|Tablet|Android(?!.*Mobile)/i.test(agent)
    ? 'Tablet'
    : /iPhone|Mobile|Android/i.test(agent)
      ? 'Mobile'
      : 'Desktop';
  return { browser, device };
}
const reply = (status: number) => new Response(null, { status, headers: privateHeaders });
export async function POST(req: NextRequest) {
  const h = req.headers,
    host = h.get('host'),
    channel = stream(host),
    ua = h.get('user-agent');
  if (!channel) return reply(404);
  if (
    h.get('origin') !== (channel === 'test' ? 'http://' : 'https://') + host ||
    h.get('sec-fetch-site') !== 'same-origin' ||
    req.cookies.has(cookieName) ||
    h.get('dnt') === '1' ||
    h.get('sec-gpc') === '1' ||
    !ua ||
    /bot|crawler|spider|slurp|headless|lighthouse|preview|curl|wget|python|facebookexternalhit|monitoring/i.test(
      ua,
    )
  )
    return reply(403);
  if (
    h.get('content-type') !== 'application/json' ||
    !/^\d{1,4}$/.test(h.get('content-length') || '') ||
    Number(h.get('content-length')) > 1024
  )
    return reply(413);
  if (!allow()) return reply(429);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply(400);
  const { id, visitor, session, page, event, source } = parsed.data;
  if (event.kind === 'door' || page.startsWith('/projects/')) {
    const { site } = await release();
    if (
      event.kind === 'door' &&
      (!('project' in event) || !site.projects.some((p) => p.slug === event.project))
    )
      return reply(400);
    if (page.startsWith('/projects/') && !site.projects.some((p) => p.slug === page.slice(10)))
      return reply(400);
  }
  const { kind, ...data } = event;
  if (
    (['complete', 'bookmark', 'share'].includes(kind) && !page.startsWith('/articles/')) ||
    (kind === 'door' && page !== '/')
  )
    return reply(400);
  const token = process.env.PORTFOLIO_ANALYTICS_TOKEN!;
  const digest = (s: string) => createHmac('sha256', token).update(s).digest('hex');
  const v = digest(visitor);
  if (!allow(v)) return reply(429);
  const code = channel === 'live' && process.env.VERCEL === '1' ? h.get('x-vercel-ip-country') : null;
  const country = code && /^[A-Z]{2}$/.test(code) ? code : undefined;
  try {
    const { error } = await database().rpc('collect_portfolio_event', {
      token,
      channel,
      receipt_id: digest(id),
      visitor_id: v,
      session_id: digest(session),
      page_path: page,
      event_kind: kind,
      dimensions: { ...data, source, country, ...deviceInfo(ua) },
    });
    return reply(error ? 503 : 204);
  } catch {
    return reply(503);
  }
}
