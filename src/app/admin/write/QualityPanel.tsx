'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, CircleAlert, History, Sparkles, Undo2, X } from 'lucide-react';
import type { Editor } from '@tiptap/core';
import type { Quality, Change } from '@/lib/automation/editorial';
import type { Draft, Saved } from '@/lib/journal/document';
import { plain } from '@/lib/journal/document';
import { send } from '../client';
import './quality.css';

type Props = {
  record?: Saved;
  draft: Draft;
  waiting: boolean;
  editorRef: React.RefObject<Editor | null>;
  update: (v: Partial<Draft>) => void;
  history: () => void;
  job?: string;
  seo: () => void;
};
const key = (s: Change) => [s.field, s.index, s.before, s.after].join('|');
const before = (draft: Draft, s: Change) =>
  s.field === 'body' ? draft.body.content?.[s.index]?.content?.[0]?.text?.trim() : draft[s.field];
export function QualityPanel({ record, draft, editorRef, waiting, update, history, job, seo }: Props) {
  const [report, set] = useState<{ quality: Quality; enabled: boolean; revision: string }>();
  const [choices, show] = useState<Change[]>([]),
    [rejected, skip] = useState<string[]>([]),
    [undo, stack] = useState<Change[]>([]);
  const [busy, lock] = useState(false),
    [error, fail] = useState(''),
    [note, say] = useState(''),
    [retry, again] = useState(0);
  const [which, select] = useState<number>(),
    [section, choose] = useState(0),
    [confirm, ask] = useState(false);
  const revision = record?.updated_at,
    id = record?.id;
  const abort = useRef<AbortController | null>(null);
  const q = report?.quality;
  const ready = !waiting && revision && report?.revision === revision && !busy;
  const paragraphs = q?.eligible ?? [];
  const index = paragraphs.find((x) => x.index === which)?.index ?? paragraphs[0]?.index;
  async function review(action: 'inspect' | 'improve', target?: number) {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    lock(true);
    fail('');
    try {
      const res = await fetch('/api/admin/quality', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'X-Portfolio-Admin': '1' },
        body: JSON.stringify({ id, revision, action, index: target }),
      });
      const v = await res.json();
      if (controller.signal.aborted) return;
      if (!res.ok) throw Error(v.error || 'Review failed. Please retry.');
      if (action === 'inspect') {
        set({ ...v, revision });
        return;
      }
      show((prev) =>
        [...v.changes, ...prev.filter((x) => !v.changes.some((c: Change) => key(x) === key(c)))].slice(0, 60),
      );
      say(
        (v.cached ? 'Reused the previous review. ' : '') +
          (v.changes.length ? 'Review each change before accepting.' : 'No additional safe changes found.') +
          (v.remaining ? ' Run again to review the remaining paragraphs.' : ''),
      );
    } catch (e) {
      if (!controller.signal.aborted) fail((e as Error).message);
    } finally {
      if (!controller.signal.aborted) lock(false);
    }
  }
  useEffect(() => {
    if (!waiting && id) void review('inspect');
    return () => abort.current?.abort();
  }, [waiting, id, revision, retry]);
  useEffect(() => {
    const editor = editorRef.current;
    const sync = () => {
      const pos = editor?.state.selection.$from.index(0);
      if (pos !== undefined) select(pos);
    };
    editor?.on('selectionUpdate', sync);
    sync();
    return () => {
      editor?.off('selectionUpdate', sync);
    };
  }, [editorRef, !!q]);
  function apply(s: Change, revert = false) {
    if (before(draft, s) !== s.before) return;
    if (s.field === 'body') {
      const editor = editorRef.current;
      const node = draft.body.content![s.index];
      if (node.type !== 'paragraph' || node.content?.length !== 1 || node.content[0].marks?.length || !editor)
        return;
      const body = {
        ...draft.body,
        content: draft.body.content!.map((n, i) =>
          i === s.index ? { ...n, content: [{ type: 'text', text: s.after }] } : n,
        ),
      };
      editor.commands.setContent(body, { emitUpdate: false });
      update({ body });
    } else if (s.field === 'subtitle' && draft.description === s.before)
      update({ subtitle: s.after, description: s.after });
    else update({ [s.field]: s.after });
    stack(revert ? undo.slice(1) : [{ ...s, before: s.after, after: s.before }, ...undo].slice(0, 30));
    say(revert ? 'Change undone.' : 'Accepted. Save will trigger a fresh review.');
  }
  const edits = [...choices, ...(q?.changes ?? [])].filter(
    (s, i, all) =>
      before(draft, s) === s.before &&
      !rejected.includes(key(s)) &&
      all.findIndex((x) => key(x) === key(s)) === i,
  );
  const sections =
    draft.body.content?.filter((x) => x.type === 'heading' && x.attrs?.level === 2).map(plain) || [];
  const inspected = q?.checks.filter((c) => !c.issues.length).length || 0;
  async function regenerate() {
    ask(false);
    fail('');
    lock(true);
    try {
      await send({ action: 'regenerate', job, revision, section }, '/automation');
      location.reload();
    } catch (e) {
      fail((e as Error).message);
      lock(false);
    }
  }
  return (
    <div className="quality">
      <div className="s-between">
        <span role="status">
          {!id
            ? 'Save the draft to review.'
            : waiting
              ? 'Waiting for save…'
              : busy || (!error && report?.revision !== revision)
                ? 'Checking…'
                : q
                  ? inspected + ' of 8 clear locally'
                  : 'Review unavailable'}
        </span>
        <button
          className="s-icon"
          title="Revision history"
          aria-label="Review revisions"
          disabled={!ready}
          onClick={history}
        >
          <History />
        </button>
      </div>
      {error && (
        <p role="alert">
          {error} <button onClick={() => again((i) => i + 1)}>Refresh checks</button>
        </p>
      )}
      {q && (
        <>
          <div className="quality-list">
            {q.checks.map((c) => (
              <details key={c.name}>
                <summary>
                  {c.issues.length ? (
                    <CircleAlert aria-label="Needs review" />
                  ) : (
                    <Check aria-label="Checked" />
                  )}
                  {c.name}
                  <span>{c.issues.length || 'Clear'}</span>
                </summary>
                <small>{c.rule}</small>
                {c.issues.map((s, i) => (
                  <p key={i}>{s}</p>
                ))}
              </details>
            ))}
          </div>
          <small>Editorial checks only. A clear result still needs your review.</small>
          <div className="q-call">
            <b>Your perspective</b>
            <p>{q.question}</p>
            <small>
              {q.profile ||
                'Style adapts after the first approved article. Until then, the editor follows your draft.'}
            </small>
          </div>
          <details>
            <summary>
              Search intent & references <ArrowUpRight />
            </summary>
            <p>
              {q.intent} · {q.primary}
            </p>
            <small>Related phrases · {q.secondary.join(' · ') || 'Add descriptive headings.'}</small>
            {q.tips.map((t) => (
              <p key={t}>{t}</p>
            ))}
            {q.references.map((s) => (
              <p key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.title} ↗
                </a>
                <br />
                {s.extract}
              </p>
            ))}
            <button className="s-btn" onClick={seo}>
              Open SEO
            </button>
          </details>
          {report?.enabled ? (
            <div className="q-edit">
              <button
                className="s-btn s-solid"
                disabled={!ready || index === undefined}
                onClick={() => review('improve')}
              >
                <Sparkles />
                Improve Entire Article
              </button>
              <label>
                Paragraph
                <select
                  value={index ?? ''}
                  disabled={!paragraphs.length}
                  onChange={(e) => select(Number(e.target.value))}
                >
                  {!paragraphs.length && <option>No eligible paragraphs</option>}
                  {paragraphs.map((p) => (
                    <option key={p.index} value={p.index}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="s-btn"
                disabled={!ready || index === undefined}
                onClick={() => review('improve', index)}
              >
                Improve Selected Paragraph
              </button>
              <small>
                Only eligible, changed plain paragraphs go to Groq. Personal claims, figures, formatted text
                and citations stay local.
              </small>
            </div>
          ) : (
            <small>Local checks only. Groq editing is available on generated articles when configured.</small>
          )}
          {note && <p role="status">{note}</p>}
          <div className="s-between">
            <h3>Suggestions · {edits.length}</h3>
            <button
              className="s-btn"
              disabled={!ready || !undo[0] || before(draft, undo[0]) !== undo[0].before}
              onClick={() => apply(undo[0], true)}
            >
              <Undo2 />
              Undo
            </button>
          </div>
          {edits.map((s) => (
            <article className="q-change" key={key(s)}>
              <b>{s.label}</b>
              <small>{s.reason}</small>
              <small>Before</small>
              <p>{s.before || 'Empty'}</p>
              <small>After</small>
              <p>{s.after}</p>
              <div className="s-row">
                <button className="s-btn s-solid" disabled={!ready} onClick={() => apply(s)}>
                  <Check />
                  Accept
                </button>
                <button className="s-btn" disabled={!ready} onClick={() => skip([...rejected, key(s)])}>
                  <X />
                  Reject
                </button>
              </div>
            </article>
          ))}
          {rejected.length > 0 && (
            <button className="s-btn" onClick={() => skip([])}>
              Show rejected suggestions
            </button>
          )}
          {job && record?.status === 'draft' && !!sections.length && (
            <details>
              <summary>Regenerate a section</summary>
              <select
                aria-label="Section to regenerate"
                value={section}
                onChange={(e) => {
                  choose(+e.target.value);
                  ask(false);
                }}
              >
                {sections.map((h, i) => (
                  <option key={i} value={i}>
                    {h}
                  </option>
                ))}
              </select>
              {confirm && (
                <p>
                  This replaces the section, including manual changes and media. The previous version stays in
                  revision history.
                </p>
              )}
              <button
                className="s-btn"
                disabled={!ready || !sections[section]}
                onClick={() => (confirm ? regenerate() : ask(true))}
              >
                {confirm ? 'Confirm replacement' : 'Regenerate section'}
              </button>
              {confirm && (
                <button className="s-btn" onClick={() => ask(false)}>
                  Cancel
                </button>
              )}
            </details>
          )}
        </>
      )}
    </div>
  );
}
