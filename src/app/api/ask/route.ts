import { allowModel, allowRequest, providerEnabled } from '@/lib/ask/access';
import { articleIntent, articleReply, unavailable } from '@/lib/ask/articles';
import { stillPublic } from '@/lib/ask/editions';
import { release } from '@/lib/cms/server';
import { githubReply } from '@/lib/github/assistant';
import { portfolioGuide } from '@/lib/cms/assistant';
import { groq } from '@/lib/ask/provider';
import {
  clean,
  validAnchor,
  validSlug,
  historyLimit,
  limit,
  roles,
  sensitive,
  type Mode,
  type Role,
} from '@/lib/ask/protocol';

export const runtime = 'nodejs';
export const maxDuration = 25;

const headers = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex',
  'X-Content-Type-Options': 'nosniff',
};
function reject(status: number) {
  return new Response(null, {
    status,
    headers: status === 429 ? { ...headers, 'Retry-After': '60' } : headers,
  });
}

async function read(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return;
  let body = '',
    size = 0;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    if ((size += part.value.byteLength) > 8192) {
      await reader.cancel();
      throw new RangeError();
    }
    body += decoder.decode(part.value, { stream: true });
  }
  const input = JSON.parse(body + decoder.decode());
  if (
    !input ||
    typeof input !== 'object' ||
    Object.keys(input).some(
      (key) =>
        ![
          'questions',
          'role',
          'localOnly',
          'article',
          'section',
          'passage',
          'previous',
          'preview',
        ].includes(key),
    )
  )
    return;
  if (input.localOnly !== undefined && input.localOnly !== true) return;
  const { questions, role = null, article, section, passage, previous, preview } = input;
  if (
    (article !== undefined && !validSlug(article)) ||
    (section !== undefined && !validAnchor(section)) ||
    (previous !== undefined && !validSlug(previous)) ||
    (preview !== undefined && (preview !== true || input.localOnly !== true)) ||
    (passage !== undefined &&
      (!article ||
        typeof passage !== 'string' ||
        !clean(passage) ||
        passage.length > 300 ||
        sensitive(passage)))
  )
    return;
  if (role !== null && !roles.includes(role)) return;
  if (!Array.isArray(questions) || !questions.length || questions.length > historyLimit + 1) return;
  if (
    !questions.every(
      (q) =>
        typeof q === 'string' &&
        q.length <= limit &&
        clean(q).length > 0 &&
        clean(q).length <= limit &&
        !sensitive(q),
    )
  )
    return;
  return {
    localOnly: input.localOnly === true,
    questions: questions.map(clean) as string[],
    role: role as Role | null,
    article: article as string | undefined,
    section: section as string | undefined,
    previous: previous as string | undefined,
    preview: preview === true,
    passage: passage ? clean(passage) : undefined,
  };
}

export async function POST(request: Request) {
  const { headers: h } = request;
  const origin = h.get('origin');
  if (!origin || (h.get('sec-fetch-site') && h.get('sec-fetch-site') !== 'same-origin'))
    return reject(403);
  try {
    const site = new URL(origin);
    if (site.host !== h.get('host') || !['http:', 'https:'].includes(site.protocol)) return reject(403);
  } catch {
    return reject(403);
  }
  if (h.get('content-type')?.split(';')[0].trim() !== 'application/json') return reject(415);
  if (Number(h.get('content-length')) > 8192) return reject(413);
  if (!allowRequest(request)) return reject(429);
  const input = await read(request).catch((e) =>
    e instanceof RangeError ? ('oversize' as const) : null,
  );
  if (input === 'oversize') return reject(413);
  if (!input) return reject(400);
  const { questions, role } = input;
  const releaseData = await release().catch(() => null);
  if (!releaseData) return reject(503);
  const { site } = releaseData;
  const ai = site.ai[0];
  if (ai.enabled !== '1') return reject(404);
  const allowAI = ai.model === '1' && providerEnabled();
  const portfolio = portfolioGuide(site, questions, role);
  const { topic } = portfolio;
  const journal =
    ai.articles !== '1'
      ? articleIntent(questions.at(-1)!, input)
        ? unavailable(portfolio.local.lang)
        : null
      : await articleReply(input, portfolio.local.lang, topic === 'unknown' && !portfolio.fixed).catch(
          () => (articleIntent(questions.at(-1)!, input) ? unavailable(portfolio.local.lang) : null),
        );
  if (!journal) await githubReply(site, questions.at(-1)!, portfolio);
  const { local, answer } = journal || portfolio;
  if (journal)
    local.projects =
      ai.projects === '1'
        ? local.projects
            .map((n) =>
              site.projects.findIndex(
                (p) => p.id === ['fitsnap', 'halima-fitness-club', 'sanskar-studio'][n],
              ),
            )
            .filter((n) => n >= 0)
        : [];
  const fixed = journal ? !journal.evidence : portfolio.fixed;
  const ids = local.sources?.map((s) => s.edition) || [];
  const cancelled = new AbortController();
  const signal = AbortSignal.any([request.signal, cancelled.signal]);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    cancel() {
      cancelled.abort();
    },
    async start(controller) {
      function send(event: object) {
        if (!signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
      }
      async function words(text: string) {
        for (const chunk of text.match(/\s*(?:\S+\s*){1,3}/gu) ?? []) {
          if (signal.aborted) return;
          send({ text: chunk });
          await new Promise((resolve) => setTimeout(resolve, 22));
        }
      }
      let mode: Mode = 'guide';
      try {
        let generated = '';
        if (journal?.cached && !input.localOnly && allowAI) {
          mode = 'cached';
          generated = journal.cached;
        } else if (!input.localOnly && allowAI && !fixed) {
          const timer = AbortSignal.any([signal, AbortSignal.timeout(14500)]);
          try {
            if (await allowModel(timer, Number(ai.limit || 0))) {
              let started = false;
              for await (const sentence of groq(
                questions,
                role,
                local,
                topic,
                timer,
                journal?.evidence,
                'reference' in portfolio ? portfolio.reference : undefined,
                ai.tone,
              )) {
                if (journal) {
                  generated += (generated ? ' ' : '') + sentence;
                  continue;
                }
                if (signal.aborted) return;
                if (!started) send({ mode: 'groq' });
                await words((started ? ' ' : '') + sentence);
                started = true;
              }
              mode = 'groq';
            } else mode = 'limited';
          } catch (e) {
            mode = e instanceof Error && e.message === 'quota' ? 'limited' : 'offline';
          }
        }
        if (signal.aborted) return;
        if (journal && ids.length && !(await stillPublic(ids).catch(() => false))) {
          const missing = unavailable(local.lang);
          send({ mode: 'guide' });
          await words(missing.answer);
          send({ done: missing.local });
          return;
        }
        if (journal && (mode === 'groq' || mode === 'cached')) {
          if (mode === 'groq') journal.remember?.(generated);
          send({ mode });
          await words(generated);
        } else if (mode !== 'groq') {
          send({ mode });
          await words(answer);
        }
        send({ done: local });
      } finally {
        if (!cancelled.signal.aborted) controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      ...headers,
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'X-Accel-Buffering': 'no',
    },
  });
}
