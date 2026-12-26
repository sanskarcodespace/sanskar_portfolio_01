import { research, outline, compose } from '../../../src/lib/automation/compose';
import { inspect, polish, seoDefaults, voice } from '../../../src/lib/automation/editorial';
import { gather } from '../../../src/lib/automation/research';
import { briefSchema, WorkflowError, type Job, type Run } from '../../../src/lib/automation/model';
import { openDraft, plain, type Snapshot } from '../../../src/lib/journal/document';
import { prepareIssue } from '../../../src/lib/portfolio-admin/publish';
import type { AdminData } from '../../../src/lib/portfolio-admin/types';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};
type Lease = {
  kind: 'draft' | 'research' | 'freshness';
  job: Job;
  run: Run;
  editorial: boolean;
  optimize: boolean;
};
const encoder = new TextEncoder();
function env(name: string) {
  const v = Deno.env.get(name);
  if (!v) throw Error('Configuration missing');
  return v;
}
const hex = (b: ArrayBuffer) =>
  Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, '0')).join('');
const response = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
async function handle(request: Request) {
  if (request.method !== 'POST' || Number(request.headers.get('content-length') || Infinity) > 300)
    return response(403);
  const signature = request.headers.get('x-portfolio-signature');
  if (!signature || !/^[0-9a-f]{64}$/.test(signature)) return response(403);
  const { id, ticket } = await request.json();
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^[0-9a-f]{64}$/.test(ticket)) return response(403);
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(env('PORTFOLIO_SIGNING_KEY')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify', 'sign'],
  );
  const bytes = Uint8Array.from(signature.match(/../g)!, (n) => parseInt(n, 16));
  if (!(await crypto.subtle.verify('HMAC', key, bytes, encoder.encode(id + ':' + ticket))))
    return response(403);
  const proof = hex(await crypto.subtle.sign('HMAC', key, encoder.encode('worker:' + id + ':' + ticket)));
  let reason = 'connection';
  async function rpc<T>(action: string, payload: object = {}): Promise<T> {
    const r = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/portfolio_worker', {
      method: 'POST',
      headers: { apikey: env('PORTFOLIO_EDGE_PUBLIC'), 'Content-Type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ task: id, ticket, proof, action, payload }),
    });
    reason = 'decode';
    if (!r.ok) {
      const code = (await r.json().catch(() => null))?.code;
      reason = 'rpc-' + r.status + (/^[0-9A-Z]{5,9}$/.test(code) ? '-' + code : '');
      throw Error('Database request declined');
    }
    const result = await r.json();
    if (!result) throw Error('Cancelled');
    return result;
  }
  let lease: Lease;
  try {
    lease = await rpc<Lease>('claim');
  } catch {
    return new Response(null, { status: 409, headers: { 'X-Worker-Failure': reason } });
  }
  let tokens: number | null = null,
    provider = false,
    retry = true,
    step = 'source research';
  try {
    let output: object = {};
    if (lease.kind === 'research') output = { topics: await gather() };
    if (lease.kind === 'draft') {
      const { job, run, editorial, optimize } = lease;
      const brief = briefSchema.parse(job.brief);
      const sources = await research(brief),
        plan = outline(brief);
      step = 'editorial library';
      const library = await rpc<
        AdminData & {
          original: Snapshot | null;
          editions: { article_id: string; slug: string; header: Snapshot }[];
        }
      >('library');
      if (!library.categories.some((c) => c.id === brief.category) || (job.article_id && !library.original)) {
        retry = false;
        throw new WorkflowError('Check the selected category and latest draft revision.');
      }
      const articles = library.articles as Snapshot[],
        draft = openDraft(library, library.original ?? undefined);
      const nodes = draft.body.content ?? [];
      const part =
        run.section < 0
          ? -1
          : nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.type === 'heading' && n.attrs?.level === 2)[
              run.section
            ]?.i;
      if (part === undefined || (part >= 0 && !plain(nodes[part]).trim())) {
        retry = false;
        throw new WorkflowError('Section changed. Reopen the draft.');
      }
      const profile = await voice(null, library, articles);
      step = 'composition';
      const result = await compose(brief, draft, plan, sources, part, job.notes, job.id, {
        profile,
        editorial,
        optimize,
        ask: async (signal, args) => {
          if (provider) throw Error('Duplicate generation');
          if ((await rpc<{ blocked: boolean }>('provider')).blocked)
            throw new WorkflowError('Groq budget busy. Retry after the rate window.');
          provider = true;
          retry = false;
          const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + env('PORTFOLIO_GROQ_KEY'),
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(args),
            signal,
            redirect: 'error',
          });
          if (r.status === 429 || r.status >= 500) retry = true;
          const count = (
            await r
              .clone()
              .json()
              .catch(() => null)
          )?.usage?.total_tokens;
          if (Number.isSafeInteger(count) && count > 0) tokens = count;
          return r;
        },
      });
      step = 'quality checks';
      if (editorial) polish(result.draft, part);
      if (part < 0) {
        if (optimize) seoDefaults(result.draft, library.articles);
        else {
          result.draft.seo_title = '';
          result.draft.seo_description = '';
        }
      }
      const report = await inspect(
        null,
        library,
        result.draft,
        job.article_id ?? job.id,
        run.id,
        sources,
        'https://portfolio.invalid',
        profile,
        articles,
        library.editions,
      );
      for (const { href, label } of report.links) {
        if (!result.notes.suggestions.some((s) => s.href === href))
          result.notes.suggestions.push({ href, label });
      }
      result.notes.quality = report.checks
        .filter((c) => c.issues.length)
        .map((c) => c.name + ' · ' + c.issues[0]);
      const { doc } = prepareIssue({
        id: job.article_id,
        expected: run.expected,
        draft: result.draft,
        intent: 'save',
        release_time: null,
      });
      output = { doc, notes: result.notes, posts: result.posts, names: result.names, tokens };
    }
    step = 'saving the result';
    // Reuse the generated result on a transient response failure. The terminal write consumes the lease.
    await rpc('finish', output).catch(() => rpc('finish', output));
    return response(204);
  } catch (e) {
    const message = e instanceof WorkflowError ? e.message : 'Cloud execution failed during ' + step + '.';
    await rpc('fail', { message, tokens, retry }).catch(() => {});
    return response(500);
  }
}
Deno.serve((req) => handle(req).catch(() => response(400)));
