import 'server-only';
import { z } from 'zod';
import { timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import {
  hosted,
  allowedRequest,
  configured,
  localHost,
  owner,
  failure,
  reply,
  type DB,
} from '@/lib/portfolio-admin/server';
import { briefSchema, WorkflowError } from './model';
import { discover } from './operations';
import { istInput, nextResearch, type Controls, type Plan } from './planning';

const time = z.iso.datetime({ offset: true });
const input = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('calendar'),
    id: z.uuid().optional(),
    updated: z.string().optional(),
    brief: briefSchema,
    due: time,
    schedule: z.boolean(),
    series: z.boolean().optional(),
  }),
  z.strictObject({ action: z.literal('cancel'), id: z.uuid(), updated: time }),
  z.strictObject({ action: z.literal('research') }),
  z.strictObject({
    action: z.literal('freshness'),
    cadence: z.enum(['off', 'daily', 'weekly', 'monthly']),
    at: time.nullable(),
  }),
  z.strictObject({
    action: z.literal('drafts'),
    cadence: z.enum(['off', 'daily', 'weekly', 'monthly']),
    at: time.nullable(),
  }),
  z.strictObject({ action: z.literal('repeat'), task: z.uuid() }),
  z.strictObject({
    action: z.literal('settings'),
    daily_limit: z.int().min(1).max(30),
    monthly_limit: z.int().min(1).max(500),
    editorial: z.boolean(),
    optimize: z.boolean(),
    cadence: z.enum(['off', 'daily', 'weekly', 'monthly']),
    research_at: time.nullable(),
  }),
]);
export async function calendar(request: Request) {
  if (!allowedRequest(request)) return failure('Forbidden', 403);
  const identity = await owner();
  if (!identity) return failure('Sign in again.', 401);
  if (Number(request.headers.get('content-length') || Infinity) > 5500) return failure('Invalid body.', 413);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure('Check your brief, limits and calendar time.');
  const { db } = identity,
    p = parsed.data;
  try {
    if (p.action === 'freshness' || p.action === 'drafts' || p.action === 'repeat') {
      if (!hosted) return failure('Cloud schedules require the hosted workspace.');
      if (p.action !== 'repeat' && p.cadence !== 'off' && (!p.at || Date.parse(p.at) <= Date.now()))
        return failure('Choose a future time in IST.');
      const res = await db.rpc('cloud_action', { input: p });
      if (res.error) return failure('Check the schedule or refresh the latest run.', 409);
      return reply({ ok: true });
    }
    if (p.action === 'settings') {
      if (hosted && p.daily_limit > 12)
        return failure('The cloud allows up to 12 generation attempts a day.');
      const { action, ...values } = p;
      if (p.cadence !== 'off' && (!p.research_at || Date.parse(p.research_at) <= Date.now()))
        return failure('Choose a future research time in IST.');
      const result = await db
        .from('automation_control')
        .update({
          ...values,
          research_at: p.cadence === 'off' ? null : p.research_at,
          research_day: p.research_at ? Number(istInput(p.research_at).slice(8, 10)) : null,
        })
        .eq('singleton', true)
        .select('singleton')
        .single();
      if (result.error) throw Error();
    } else if (p.action === 'research') {
      const topics = await discover(db, false);
      const result = await db
        .from('automation_control')
        .update({ topics, researched_at: new Date().toISOString() })
        .eq('singleton', true)
        .select('singleton')
        .single();
      if (result.error) throw Error();
    } else {
      if (p.action === 'calendar' && p.schedule && Date.parse(p.due) <= Date.now())
        return failure('Schedule a future time in IST.');
      const changes: Record<string, unknown> =
        p.action === 'calendar'
          ? {
              ...(hosted ? { series: p.schedule && !!p.series } : {}),
              brief: p.brief,
              due: p.due,
              state: p.schedule ? 'scheduled' : 'planned',
              error: null,
            }
          : { state: 'cancelled' };
      if (p.id) {
        const r = await db
          .from('editorial_calendar')
          .update({ ...changes, updated_at: new Date().toISOString() })
          .eq('id', p.id)
          .eq('updated_at', p.updated || '')
          .is('job_id', null)
          .in('state', ['scheduled', 'planned', 'failed'])
          .select('id')
          .single();
        if (!r.data) return failure('This calendar entry changed. Refresh before editing.', 409);
      } else if (p.action === 'calendar') {
        const r = await db.from('editorial_calendar').insert(changes);
        if (r.error) throw Error();
      }
    }
    return reply({ ok: true });
  } catch (e) {
    return failure(
      e instanceof WorkflowError ? e.message : 'Unable to update the calendar. Retry when ready.',
      503,
    );
  }
}

// A header-authenticated n8n tick can only run the next due operation. No request data is trusted.
export async function clock(req: Request, run: (db: DB, plan: Plan, c: Controls) => Promise<void>) {
  const hook = process.env.PORTFOLIO_N8N_SECRET,
    cap = process.env.PORTFOLIO_EDITORIAL_CLOCK;
  const key = Buffer.from(req.headers.get('x-portfolio-hook') || '');
  if (
    hosted ||
    !configured() ||
    !localHost(req.headers.get('host')) ||
    req.headers.has('cookie') ||
    req.headers.has('origin') ||
    !hook ||
    hook.length < 43 ||
    !cap ||
    cap.length < 60 ||
    key.length !== Buffer.byteLength(hook) ||
    !timingSafeEqual(key, Buffer.from(hook))
  )
    return failure('Forbidden', 403);
  const db: DB = createClient(
    process.env.PORTFOLIO_SUPABASE_URL!,
    process.env.PORTFOLIO_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { 'x-portfolio-clock': cap } },
    },
  );
  const result = await db.rpc('claim_editorial_work');
  if (result.error) return failure('Clock unavailable.', 503);
  if (!result.data) return reply({ state: 'idle' });
  const c: Controls = result.data.control;
  if (result.data.research) {
    let topics;
    try {
      topics = await discover(db, true);
    } catch {}
    const next = nextResearch(c.research_at!, c.cadence, c.research_day!);
    const r = await db.rpc('editorial_receipt', {
      kind: 'research',
      ref: null,
      payload: { topics, next, lease: result.data.lease, cadence: c.cadence },
    });
    return reply({ state: topics && !r.error ? 'researched' : 'failed' });
  }
  const plan: Plan = result.data.plan;
  try {
    briefSchema.parse(plan.brief);
    await run(db, plan, c);
    return reply({ state: 'saved' });
  } catch (e) {
    await db.rpc('editorial_receipt', {
      kind: 'failed',
      ref: plan.id,
      payload: {
        error: e instanceof WorkflowError ? e.message : 'Scheduled run interrupted. Review the brief.',
      },
    });
    return reply({ state: 'failed' });
  }
}
