import { clock } from '@/lib/automation/calendar';
import { voice, polish, seoDefaults, inspect } from '@/lib/automation/editorial';
import type { Controls } from '@/lib/automation/planning';
import type { AdminData } from '@/lib/portfolio-admin/types';
import { meter } from '@/lib/automation/operations';
import { groqRequest } from '@/lib/ask/request';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import {
  hosted,
  allowedRequest,
  failure,
  localHost,
  owner,
  reply,
  type DB,
} from '@/lib/portfolio-admin/server';
import { articleFields, loadPortfolioAdmin } from '@/lib/portfolio-admin/data';
import { prepareIssue } from '@/lib/portfolio-admin/publish';
import { openDraft, plain, type Snapshot } from '@/lib/journal/document';
import { providerEnabled } from '@/lib/ask/access';
import {
  briefSchema,
  postsSchema,
  WorkflowError,
  type Job,
  type Run,
  type Source,
} from '@/lib/automation/model';
import { compose, outline, research } from '@/lib/automation/compose';

const settings = () => {
  const secret = hosted ? undefined : process.env.PORTFOLIO_N8N_SECRET;
  const daily = Number(process.env.PORTFOLIO_AUTOMATION_DAILY_LIMIT ?? 30);
  const port = Number(process.env.PORTFOLIO_N8N_PORT ?? 5678);
  return {
    secret: secret && /^[a-zA-Z0-9_-]{43,128}$/.test(secret) ? secret : null,
    limit: hosted ? 12 : Number.isInteger(daily) && daily > 0 && daily <= 30 ? daily : 5,
    endpoint: 'http://127.0.0.1:' + (Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : 5678),
  };
};
const timestamp = z.iso.datetime({ offset: true });
const requestSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('start'), brief: briefSchema }),
  z.strictObject({ action: z.literal('pause'), paused: z.boolean() }),
  z.strictObject({ action: z.literal('retry'), job: z.uuid(), run: z.uuid() }),
  z.strictObject({
    action: z.literal('regenerate'),
    job: z.uuid(),
    section: z.int().min(0).max(14000),
    revision: timestamp,
  }),
  z.strictObject({
    action: z.enum(['approve', 'reject', 'archive', 'social']),
    job: z.uuid(),
    revision: timestamp.nullable(),
    changed: timestamp,
    posts: postsSchema.optional(),
  }),
]);
type Input = z.infer<typeof requestSchema>;
function checked<T>({ data, error }: { data: T; error: { code?: string; message?: string } | null }) {
  if (error) {
    const known: Record<string, string> = {
      busy: 'A cloud draft is in progress. Wait for its result or scheduled retry.',
      paused: 'Automation is paused. Resume before running.',
      stale: 'This version changed or is busy. Refresh before trying again.',
      'monthly limit': 'Monthly generation limit reached. Check the calendar settings.',
      'daily limit': 'Daily run limit reached. It resets at midnight IST.',
      'retry limit': 'Retry limit reached. Archive this request or revise the article manually.',
      'use retry': 'Use Retry on the failed run.',
      'withdraw first': 'Unpublish or cancel the scheduled release in the editor first.',
    };
    throw new WorkflowError(
      error.code === '23505'
        ? 'This topic and language already have a job or a run in progress. Open the existing draft.'
        : (known[error.message ?? ''] ?? 'Automation is unavailable. Check the local migration and session.'),
    );
  }
  return data;
}
export async function GET() {
  const account = await owner();
  if (!account) return failure('Sign in again.', 401);
  const { db } = account;
  const { limit, endpoint, secret } = settings();
  const midnight = new Date(
    Math.floor((Date.now() + 19800000) / 86400000) * 86400000 - 19800000,
  ).toISOString();
  try {
    const monthStart = new Date(
      new Date(Date.parse(midnight) + 19800000).toISOString().slice(0, 7) + '-01T00:00:00+05:30',
    ).toISOString();
    const [control, jobs, runs, count, articles, plans, events, monthly, connected, cloud] =
      await Promise.all([
        db.from('automation_control').select('*').single(),
        db
          .from('automation_jobs')
          .select('id,brief,decision,article_id,notes,social,updated_at')
          .order('updated_at', { ascending: false })
          .limit(150),
        db.from('automation_runs').select('*').order('started_at', { ascending: false }).limit(300),
        db.from('automation_runs').select('id', { count: 'exact', head: true }).gte('started_at', midnight),
        db
          .from('articles')
          .select('id,title,slug,updated_at,status,chapters:content->chapters,automation_jobs!inner(id)'),
        db.from('editorial_calendar').select('*').neq('state', 'cancelled').order('due').limit(300),
        db
          .from('editorial_events')
          .select('kind,tokens,success,started_at')
          .gte('started_at', monthStart)
          .order('started_at', { ascending: false }),
        db.from('automation_runs').select('id', { count: 'exact', head: true }).gte('started_at', monthStart),
        secret
          ? fetch(endpoint + '/healthz', {
              cache: 'no-store',
              redirect: 'error',
              signal: AbortSignal.timeout(1800),
            })
              .then((r) => r.ok)
              .catch(() => false)
          : false,
        hosted ? db.rpc('cloud_status') : null,
      ]);
    if (hosted && (!cloud?.data || cloud.error)) return failure('Cloud scheduling is not configured.', 503);
    checked(count);
    checked(monthly);
    const controls = checked(control) as Controls;
    const headings = z.array(z.object({ heading: z.string() })).catch([]);
    const outlines = new Map<string, string[]>();
    const issues = (checked(articles) ?? []).map(({ id, title, slug, updated_at, status, chapters }) => {
      outlines.set(
        id,
        headings.parse(chapters).map((c) => c.heading),
      );
      return { id, title, slug, updated_at, status };
    });
    return reply({
      controls,
      plans: checked(plans),
      events: checked(events),
      month: monthly.count,
      cap: limit,
      paused: controls.paused,
      jobs: (checked(jobs) as Job[]).map((job) => ({
        ...job,
        notes: { ...job.notes, outline: outlines.get(job.article_id ?? '') ?? [] },
      })),
      runs: checked(runs),
      articles: issues,
      limit: Math.min(controls.daily_limit, limit),
      used: count.count,
      connected: hosted ? !!cloud?.data.seen : connected,
      cloud: cloud?.data ?? null,
      ai: hosted || providerEnabled(),
    });
  } catch {
    return failure('Automation unavailable. Check the database migration.', 503);
  }
}

// Each ticket lives only while an authenticated request waits for this local workflow.
// Its callbacks cannot supply content, choose a job or access the owner's session.
const steps = ['research', 'outline', 'compose', 'save'] as const;
type Step = (typeof steps)[number];
type Task = {
  next: number;
  busy: boolean;
  expires: number;
  error?: string;
  perform: (step: Step) => Promise<void>;
};
const shared = globalThis as typeof globalThis & { portfolioTasks?: Map<string, Task> };
const pending = (shared.portfolioTasks ??= new Map<string, Task>());
export async function PUT(request: Request) {
  const h = request.headers,
    key = h.get('x-portfolio-run') ?? '';
  if (
    hosted ||
    !localHost(h.get('host')) ||
    h.has('origin') ||
    h.has('cookie') ||
    key.length !== 64 ||
    Number(h.get('content-length') || 0) !== 0 ||
    h.has('transfer-encoding')
  )
    return failure('Forbidden', 403);
  const task = pending.get(key);
  if (!task || task.expires <= Date.now() || task.error) return failure('Expired', 403);
  const step = steps[task.next];
  if (!step || step !== new URL(request.url).searchParams.get('step') || task.busy)
    return failure('Out of order', 409);
  task.busy = true;
  try {
    await task.perform(step);
    task.next++;
    return reply({ stage: step });
  } catch (e) {
    task.error = e instanceof WorkflowError ? e.message : 'Workflow step failed. Check the draft and retry.';
    return failure('Step failed', 409);
  } finally {
    task.busy = false;
  }
}

async function execute(
  db: DB,
  request: Request,
  input: Extract<Input, { action: 'start' | 'retry' | 'regenerate' }>,
  scheduled?: { id: string; controls: Controls },
) {
  const { limit, secret, endpoint } = settings();
  if (!secret) throw new WorkflowError('Configure the local n8n webhook credential.');
  if (input.action === 'start' && input.brief.engine === 'groq' && !providerEnabled())
    throw new WorkflowError('Groq is not configured.');
  const controls =
    scheduled?.controls ?? (checked(await db.from('automation_control').select('*').single()) as Controls);
  const { job, run } = checked(
    scheduled
      ? await db.rpc('begin_scheduled_draft', { plan: scheduled.id, daily: limit })
      : await db.rpc('automation_begin', {
          payload: input.action === 'start' ? input.brief : null,
          job: input.action === 'start' ? null : input.job,
          retry: input.action === 'retry' ? input.run : null,
          part: input.action === 'regenerate' ? input.section : -1,
          revision: input.action === 'regenerate' ? input.revision : null,
          daily: limit,
        }),
  ) as { job: Job; run: Run };
  const ticket = randomBytes(32).toString('hex');
  const brief = job.brief;
  let sources: Source[] = [],
    plan: string[] = [],
    output: Awaited<ReturnType<typeof compose>> | undefined;
  const update = async (next_step: string, problem: string | null = null) =>
    checked(await db.rpc('automation_step', { run_id: run.id, next_step, problem }));
  const task: Task = {
    next: 0,
    busy: false,
    expires: Date.now() + 115000,
    async perform(step) {
      await update(step);
      if (step === 'research') sources = await research(brief);
      if (step === 'outline') plan = outline(brief);
      if (step === 'compose') {
        const data: AdminData = scheduled
          ? checked(await db.rpc('editorial_library', { run_id: run.id }))
          : await loadPortfolioAdmin(db);
        const library = scheduled ? (data.articles as Snapshot[]) : undefined;
        if (!data.categories.some((c) => !c.archived_at && c.id === brief.category))
          throw new WorkflowError('The selected category is no longer active.');
        let original: Snapshot | undefined;
        if (job.article_id) {
          original =
            checked(
              await db
                .from('articles')
                .select(articleFields + ',content,links')
                .eq('id', job.article_id)
                .eq('updated_at', run.expected)
                .single<Snapshot>(),
            ) ?? undefined;
          if (!original || original.status !== 'draft')
            throw new WorkflowError('Refresh the article before regenerating.');
        }
        const draft = openDraft(data, original);
        let part = -1;
        if (run.section >= 0) {
          const blocks = draft.body.content ?? [];
          const headings = blocks
            .map((node, i) => ({ node, i }))
            .filter((x) => x.node.type === 'heading' && x.node.attrs?.level === 2);
          const target = headings[run.section];
          if (!target || !plain(target.node).trim())
            throw new WorkflowError('This heading changed. Edit this section in the writer.');
          part = target.i;
        }
        const profile = await voice(db, data, library);
        const create = (ask: typeof groqRequest) =>
          compose(brief, draft, plan, sources, part, job.notes, job.id, {
            profile,
            editorial: controls.editorial,
            optimize: controls.optimize,
            ask,
          });
        output =
          brief.engine === 'groq'
            ? await meter(db, !!scheduled, 'generation', create)
            : await create(groqRequest);
        if (controls.editorial) polish(output.draft, part);
        if (part === -1) {
          if (controls.optimize) seoDefaults(output.draft, data.articles);
          else {
            output.draft.seo_title = '';
            output.draft.seo_description = '';
          }
        }
        const report = await inspect(
          db,
          data,
          output.draft,
          job.article_id ?? job.id,
          run.id,
          sources,
          new URL(request.url).origin,
          profile,
          library,
        );
        output.notes.quality = report.checks
          .filter((c) => c.issues.length)
          .map((c) => c.name + ' · ' + c.issues[0]);
      }
    },
  };
  pending.set(ticket, task);
  try {
    if (brief.engine === 'groq' && !providerEnabled())
      throw new WorkflowError('Groq is unavailable. Check your server key.');
    const response = await fetch(endpoint + '/webhook/portfolio-draft-v1', {
      method: 'POST',
      headers: { 'X-Portfolio-Hook': secret, 'Content-Type': 'application/json' },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(110000),
      body: JSON.stringify({ ticket, preview: request.headers.get('host')?.endsWith(':3027') }),
    });
    if (!response.ok || task.next !== steps.length || !output)
      throw new WorkflowError(
        'n8n did not complete the workflow. Check its activation and header credential.',
      );
    const { draft, notes, posts, names } = output;
    const { doc, tags } = prepareIssue({
      id: job.article_id,
      expected: run.expected,
      intent: 'save',
      release_time: null,
      draft,
    });
    checked(
      await db.rpc('automation_finish', {
        run_id: run.id,
        doc,
        existing_tags: tags,
        tag_names: names,
        report: notes,
        posts,
      }),
    );
  } catch (e) {
    const message =
      task.error ??
      (e instanceof WorkflowError
        ? e.message
        : task.next === steps.length
          ? 'The draft did not pass validation. Review the brief.'
          : 'n8n did not respond. Check the local worker and retry.');
    await update('failed', message).catch(() => {});
    throw new WorkflowError(message);
  } finally {
    pending.delete(ticket);
  }
}

export async function PATCH(request: Request) {
  return clock(request, (db, p, c) =>
    execute(db, request, { action: 'start', brief: p.brief }, { id: p.id, controls: c }),
  );
}
export async function POST(request: Request) {
  if (!allowedRequest(request)) return failure('Request rejected.', 403);
  const user = await owner();
  if (!user) return failure('Sign in again.', 401);
  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    Number(request.headers.get('content-length') || Infinity) > 26000
  )
    return failure('Invalid request size.', 413);
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure('Check required fields, characters and lengths.');
  const input = parsed.data,
    db = user.db;
  try {
    if (input.action === 'pause')
      checked(
        await db
          .from('automation_control')
          .update({ paused: input.paused })
          .eq('singleton', true)
          .select('paused')
          .single(),
      );
    else if (input.action === 'start' || input.action === 'retry' || input.action === 'regenerate') {
      if (hosted) checked(await db.rpc('cloud_action', { input }));
      else await execute(db, request, input);
    } else {
      if (input.action === 'social' && !input.posts) return failure('Enter the social drafts.');
      checked(
        await db.rpc('automation_review', {
          job: input.job,
          revision: input.revision,
          action: input.action,
          changed: input.changed,
          posts: input.posts ?? null,
        }),
      );
    }
    return reply({ ok: true });
  } catch (e) {
    return e instanceof WorkflowError
      ? failure(e.message, 409)
      : failure('Could not complete this request.', 503);
  }
}
