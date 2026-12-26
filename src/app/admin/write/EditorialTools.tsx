'use client';
import { useState } from 'react';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import type { Quality, Change } from '@/lib/automation/editorial';
import type { Match } from '@/lib/automation/evidence';

const guidance: Record<string, string> = {
  Readability:
    'Read the longest passage aloud. Put the decision first and the explanation in the next sentence.',
  'Grammar and clarity': 'Name who performs the action and replace vague pronouns with the subject.',
  'SEO completeness':
    'Compare the search snippet with the first paragraph and confirm that both answer the same question.',
  'Original contribution':
    'Document a choice you made and the alternative you considered. Use the questionnaire below.',
  'Source support': 'Compare each claim with a primary source, then cite it next to the relevant sentence.',
  'Internal linking': 'Link a real example where the reader needs it. Check the suggested reading below.',
  'Content structure': 'Read the headings alone. Add a missing step or group supporting details under an H3.',
  'Writing consistency': 'Choose one name for each technical concept and remove repeated transitions.',
};
export const actionFor = (name: string) => guidance[name];
export type Preview = {
  confirmation: string;
  passages: { label: string; index: number; before: string }[];
  remaining: number;
  cachedChanges: Change[];
  target?: number;
};
export type Verification = { sources: number; comparisons: Match[] };
export function ShareReview({
  preview,
  cancel,
  submit,
}: {
  preview: Preview;
  cancel: () => void;
  submit: (indices: number[]) => void;
}) {
  const [selected, change] = useState(preview.passages.map((p) => p.index));
  const [consent, allow] = useState(false);
  return (
    <section className="q-confirm">
      <b>
        <ShieldCheck />
        Review what leaves this Mac
      </b>
      <small>
        Only checked text, language, tone and any aggregate writing style go to Groq for this request. Uncheck
        anything private. Cancel to stay local.
      </small>
      {preview.passages.map((p) => (
        <label key={p.index}>
          <input
            type="checkbox"
            checked={selected.includes(p.index)}
            onChange={(e) => {
              allow(false);
              change(e.target.checked ? [...selected, p.index] : selected.filter((i) => i !== p.index));
            }}
          />
          <span>
            <b>{p.label}</b>
            <br />
            {p.before}
          </span>
        </label>
      ))}
      {!!preview.remaining && (
        <small>{preview.remaining} more paragraphs can be reviewed in another batch.</small>
      )}
      <label>
        <input type="checkbox" checked={consent} onChange={(e) => allow(e.target.checked)} />I allow Groq to
        process the selected passages once.
      </label>
      <button
        className="s-btn s-solid"
        disabled={!consent || !selected.length}
        onClick={() => submit(selected)}
      >
        Send {selected.length} to Groq
      </button>
      <button className="s-btn" onClick={cancel}>
        Cancel sharing
      </button>
    </section>
  );
}
export function Perspective({
  q,
  insert,
  ready,
}: {
  q: Quality;
  insert: (lines: string[]) => void;
  ready: boolean;
}) {
  const [notes, set] = useState(['', '', '']);
  const [step, select] = useState(0);
  const hindi = /[\u0900-\u097f]/.test(q.question);
  const prompts = [
    q.question,
    hindi
      ? 'आपने कौन सा दूसरा विकल्प छोड़ा और क्यों?'
      : 'Which alternative did you rule out, and what constraint mattered?',
    hindi
      ? 'आप क्या साबित कर सकते हैं? क्या अभी स्पष्ट नहीं है?'
      : 'What evidence can you share, and what remains uncertain?',
  ];
  const lines = notes.map((n) => n.trim()).filter(Boolean);
  return (
    <details className="q-call">
      <summary>Your experience · {lines.length} / 3</summary>
      <p>{prompts[step]}</p>
      <textarea
        aria-label="Your answer"
        placeholder="Write in your own words"
        rows={4}
        maxLength={900}
        value={notes[step]}
        onChange={(e) => set(notes.map((v, i) => (i === step ? e.target.value : v)))}
      />
      <div className="s-between">
        <button className="s-btn" disabled={!step} onClick={() => select(step - 1)}>
          Back
        </button>
        <small>{step + 1} / 3</small>
        <button className="s-btn" disabled={step === 2} onClick={() => select(step + 1)}>
          Next <ChevronRight />
        </button>
      </div>
      <small>
        Answers stay in this panel until you add them. Closing the panel discards unused notes. Added notes
        become part of the article.
      </small>
      {lines.length > 0 && (
        <div>
          {lines.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
          <button
            className="s-btn"
            disabled={!ready}
            onClick={() => {
              insert(lines);
              set(['', '', '']);
              select(0);
            }}
          >
            Append as author note
          </button>
        </div>
      )}
    </details>
  );
}
export function Evidence({
  q,
  result,
  compare,
  ready,
}: {
  q: Quality;
  result?: Verification;
  compare: () => void;
  ready: boolean;
}) {
  return (
    <details>
      <summary>Claim review · {q.claims.length}</summary>
      <small>
        Compare up to 20 claims locally. This fetches selected public documentation without sending your
        article or search terms. Related text still needs review.
      </small>
      {q.claims.length > 0 && (
        <button className="s-btn" disabled={!ready} onClick={compare}>
          Compare with sources
        </button>
      )}
      {result && <p>{result.sources} reference documents available.</p>}
      {q.claims.map((c, i) => {
        const m = result?.comparisons[i];
        return (
          <article className="q-evidence" key={i}>
            <small>{c.where}</small>
            <p>{c.text}</p>
            <b>
              {m?.status ||
                (c.personal
                  ? 'Confirm personally'
                  : c.citations.length
                    ? 'Citation in section'
                    : 'Needs a source')}
            </b>
            {m && <p>{m.guidance}</p>}
            {m?.source && (
              <details>
                <summary>{m.cited ? 'Cited passage' : 'Possible reference'}</summary>
                <a target="_blank" rel="noreferrer" href={m.source.url}>
                  {m.source.title} ↗
                </a>
                <p>{m.source.extract}</p>
              </details>
            )}
          </article>
        );
      })}
    </details>
  );
}
