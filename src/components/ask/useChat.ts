import { useSite } from '@/lib/cms/context';
import { track } from '@/lib/analytics/events';
import { useEffect, useRef, useState } from 'react';
import {
  clean,
  historyLimit,
  isPlan,
  isTurn,
  limit,
  roles,
  sensitive,
  type Mode,
  type Plan,
  type Role,
  type Turn,
} from '@/lib/ask/protocol';

const baseKey = 'ask:sanskar:v1';
type Chat = { role: Role | null; turns: Turn[] };
const blank: Chat = { role: null, turns: [] };
function restore(key: string): Chat {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (
      data &&
      (data.role === null || roles.includes(data.role)) &&
      Array.isArray(data.turns) &&
      data.turns.length <= 12 &&
      data.turns.every(isTurn)
    )
      return data;
  } catch {}
  return blank;
}

export function useChat(article?: string, preview = false) {
  // Draft chats must never enter the provider-backed conversation history.
  const key = baseKey + ':' + (useSite().ai[0].version || 'preview') + ':' + (article || '');
  const [chat, setChat] = useState<Chat>(() => (article ? blank : restore(key)));
  const [busy, setBusy] = useState(false);
  // Never infer availability from a configured key or a saved conversation.
  // A completed stream is the only positive signal, and expires without use.
  const [verifiedAt, setVerifiedAt] = useState(0);
  useEffect(() => {
    if (!verifiedAt) return;
    const timer = window.setTimeout(() => setVerifiedAt(0), 5 * 60_000);
    return () => window.clearTimeout(timer);
  }, [verifiedAt]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const active = useRef<AbortController | null>(null);
  const follow = useRef(true);

  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  useEffect(() => {
    if (busy) return;
    try {
      const turns = chat.turns.filter((t) => !t.sources && !t.stopped);
      if (!article && (turns.length || chat.role))
        sessionStorage.setItem(key, JSON.stringify({ role: chat.role, turns }));
      else sessionStorage.removeItem(key);
    } catch {}
  }, [chat, busy, key, article]);

  function stop() {
    if (!active.current) return;
    active.current.abort();
    active.current = null;
    setBusy(false);
    setChat((c) => ({
      ...c,
      turns: c.turns.map((t, i) => (i === c.turns.length - 1 ? { ...t, stopped: true } : t)),
    }));
  }
  function forgetArticles() {
    stop();
    setChat((c) => ({ ...c, turns: c.turns.filter((t) => !t.sources && !t.stopped) }));
    setDraft('');
    setError('');
  }
  function clear() {
    stop();
    setChat(blank);
    setDraft('');
    setError('');
    follow.current = true;
  }
  function role(value: Role | null) {
    setChat((c) => ({ ...c, role: value }));
  }

  async function send(raw: string, selection?: { text: string; anchor: string }) {
    if (active.current) return;
    const question = clean(raw);
    if (!question || question.length > limit) {
      setError('Enter a question of up to ' + limit + ' characters.');
      return;
    }
    if (sensitive(question)) {
      setError(
        'Please remove phone numbers, email addresses and private details. Use Hire Me for contact information.',
      );
      return;
    }
    const request = new AbortController();
    active.current = request;
    const previous = chat.turns;
    const last = previous.filter((t) => !t.stopped).at(-1);
    const citation = last?.sources?.[0];
    const contextual = !!article || !!citation;
    const start = performance.now();
    if (!preview) track({ kind: 'question', first: previous.length === 0 });
    function report(outcome: Mode | 'error' | 'cancelled', related = contextual) {
      if (!preview)
        track({
          kind: 'answer',
          outcome,
          related,
          ms: Math.min(60000, Math.round(performance.now() - start)),
        });
    }
    const questions = previous
      .filter((t) => !t.stopped && (contextual || !t.sources))
      .slice(contextual ? -1 : -historyLimit)
      .map((t) => t.question)
      .concat(question);
    const turn: Turn = {
      question,
      answer: '',
      lang: 'en',
      mode: 'guide',
      projects: [],
      actions: [],
      suggestions: [],
    };
    setBusy(true);
    setDraft('');
    setError('');
    follow.current = true;
    let retained = previous;
    function update() {
      if (active.current === request) setChat({ ...chat, turns: [...retained.slice(-11), { ...turn }] });
    }
    update();
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions,
          role: chat.role,
          localOnly: preview || undefined,
          preview: preview || undefined,
          article,
          previous: !article ? citation?.slug : undefined,
          section:
            selection?.anchor ||
            (citation?.slug === article ? citation?.anchor : undefined) ||
            (article
              ? document.querySelector<HTMLElement>('.publication')?.dataset.section
              : citation?.anchor),
          passage: selection?.text,
        }),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(24000)]),
      });
      if (!response.ok || !response.body) throw new Error(String(response.status));
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let tail = '',
        finished = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = (tail + value).split('\n');
        tail = lines.pop()!;
        for (const line of lines) {
          const data = JSON.parse(line);
          if (data.mode && ['guide', 'limited', 'offline', 'groq', 'cached'].includes(data.mode)) {
            turn.mode = data.mode as Mode;
            if (turn.mode === 'offline' || turn.mode === 'limited') setVerifiedAt(0);
            turn.answer = '';
          } else if (typeof data.text === 'string') turn.answer += data.text;
          else if (isPlan(data.done)) {
            const { projects, actions, suggestions, lang, sources }: Plan = data.done;
            if (sources)
              retained = previous.filter(
                (t) =>
                  !t.sources?.length ||
                  (!data.done.unavailable &&
                    !t.sources.some((old) =>
                      sources.some((s) => s.slug === old.slug && old.edition !== s.edition),
                    )),
              );
            Object.assign(turn, { projects, actions, suggestions, lang, sources });
            finished = true;
          }
        }
        update();
      }
      if (!finished || !isTurn(turn)) throw new Error('interrupted');
      report(turn.mode, contextual || !!turn.sources?.length);
      if (active.current === request && turn.mode === 'groq' && turn.answer.trim())
        setVerifiedAt(Date.now());
    } catch (e) {
      report(request.signal.aborted ? 'cancelled' : 'error');
      if (active.current === request) {
        setVerifiedAt(0);
        const status = e instanceof Error ? e.message : '';
        setError(
          status === '429'
            ? 'Too many questions. Please wait a minute and try again.'
            : status === '400'
              ? 'Check your question and remove private information.'
              : 'Connection interrupted. Please try again.',
        );
        setDraft(question);
        setChat(chat);
      }
    } finally {
      if (active.current === request) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  return {
    chat,
    verified: verifiedAt > 0,
    busy,
    draft,
    setDraft,
    error,
    send,
    clear,
    forgetArticles,
    role,
    stop,
    follow,
  };
}
