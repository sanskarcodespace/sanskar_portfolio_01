'use client';

import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { first, flows, validate, makeDraft, type Category, type Answers } from '@/lib/enquiry';
import { profile } from '@/lib/profile';
import { focusNavigation, showAnchoredDialog } from '../useReadingPosition';

function Review({ draft, edit }: { draft: ReturnType<typeof makeDraft>; edit: () => void }) {
  const [notice, setNotice] = useState('');
  const message = useRef<HTMLPreElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft.body);
      setNotice('Message copied. Paste it into your email app to send it.');
    } catch {
      if (!message.current) return;
      const range = document.createRange();
      range.selectNodeContents(message.current);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      message.current.focus();
      setNotice('Clipboard access is unavailable. Copy the selected message manually.');
    }
  }
  return (
    <>
      <div className="draft-address">
        <p className="draft-compact">Press Send in your email app to finish.</p>
        <p>
          To <a href={profile.email}>{profile.email.slice(7)}</a>
        </p>
        <p>
          Subject <strong>{draft.subject}</strong>
        </p>
      </div>
      <div className="draft-tools">
        <button type="button" onClick={edit}>
          Edit answers
        </button>
        <button type="button" onClick={copy}>
          Copy Message
        </button>
      </div>
      <p role="status" className="draft-notice">
        {notice}
      </p>
      <pre ref={message} tabIndex={0}>
        {draft.body}
      </pre>
    </>
  );
}

export function Enquiry({ project, dismiss }: { project: boolean; dismiss: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLFormElement>(null);
  const previousHeight = useRef(0);
  const [category, setCategory] = useState<Category | null>(project ? 'Freelance project' : null);
  const [index, setIndex] = useState(project ? 1 : 0);
  const [backwards, setBackwards] = useState(false);
  const [answers, setAnswers] = useState<Answers>({});
  const [services, setServices] = useState<string[]>([]);
  const [errors, setErrors] = useState<Answers>({});
  const [closing, setClosing] = useState(false);
  const flow = category ? flows[category] : null;
  const last = flow ? flow.choices.length + 1 : 1;
  const choice = index === 0 ? first : flow?.choices[index - 1];
  const review = index > last && category ? makeDraft(category, answers, services) : null;
  const question = review ? 'Review your enquiry' : (choice?.question ?? flow?.title);
  const selected = index === 0 ? category : choice ? answers[choice.id] : null;
  const total = last + 1;

  useLayoutEffect(() => {
    const dialog = modal.current!;
    const viewport = window.visualViewport;
    if (!dialog.open) opener.current = document.activeElement as HTMLElement | null;
    function fit() {
      if (!viewport) return;
      dialog.dataset.compact = String(viewport.height < 560);
      dialog.style.setProperty('--visible-height', viewport.height + 'px');
      dialog.style.setProperty('--visible-top', viewport.offsetTop + 'px');
      const control = document.activeElement;
      if (
        control instanceof HTMLElement &&
        page.current?.contains(control) &&
        control.matches('input,textarea')
      ) {
        control.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    }
    function leave() {
      // Leave scroll and focus restoration to the destination on history navigation.
      opener.current = null;
      dialog.close();
    }
    showAnchoredDialog(dialog, opener.current);
    fit();
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    window.addEventListener('popstate', leave);
    return () => {
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
      window.removeEventListener('popstate', leave);
    };
  }, []);

  useLayoutEffect(() => {
    const content = page.current!;
    const panel = sheet.current!;
    const from = previousHeight.current;
    const to = panel.offsetHeight;
    const motion =
      from && from !== to && !matchMedia('(prefers-reduced-motion: reduce)').matches
        ? panel.animate([{ height: from + 'px' }, { height: to + 'px' }], {
            duration: 360,
            easing: 'cubic-bezier(.16,1,.3,1)',
          })
        : null;
    content.scrollTop = 0;
    content.querySelector<HTMLElement>('#enquiry-question')?.focus({ preventScroll: true });
    if (!motion) return;
    // A keyboard or orientation change can invalidate both measured heights.
    const cancel = () => motion.cancel();
    window.addEventListener('resize', cancel);
    window.visualViewport?.addEventListener('resize', cancel);
    return () => {
      window.removeEventListener('resize', cancel);
      window.visualViewport?.removeEventListener('resize', cancel);
      cancel();
    };
  }, [index]);

  function close() {
    if (closing) return;
    setClosing(true);
    const dialog = modal.current!;
    function finish() {
      if (!dialog.open) return;
      dialog.close();
      const previous = opener.current;
      if (!previous?.isConnected) return;
      if (previous.matches('.menu-trigger') && !previous.getClientRects().length) focusNavigation();
      else previous.focus({ preventScroll: true });
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) finish();
    else {
      // React applies the exit class on commit. Wait for its animations,
      // including an interrupted entrance, instead of cutting off the tail.
      requestAnimationFrame(() => {
        const exits = [...dialog.getAnimations(), ...(sheet.current?.getAnimations() ?? [])];
        void Promise.allSettled(exits.map((animation) => animation.finished)).then(finish);
      });
    }
  }
  function go(to: number) {
    previousHeight.current = sheet.current!.offsetHeight;
    setBackwards(to < index);
    setErrors({});
    setIndex(to);
  }
  function change(id: string, value: string) {
    setAnswers((current) => ({ ...current, [id]: value }));
    if (errors[id]) setErrors((current) => ({ ...current, [id]: '' }));
  }
  function pick(value: string) {
    if (!choice) return;
    if (index === 0) setCategory(value as Category);
    else if (choice.multiple)
      setServices((current) =>
        current.includes(value) ? current.filter((s) => s !== value) : [...current, value],
      );
    else change(choice.id, value);
    setErrors({});
  }
  function advance(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (review || closing) return;
    const next: Answers = {};
    if (choice) {
      if (choice.multiple ? !services.length : !selected)
        next[choice.id] = choice.multiple
          ? 'Choose at least one service.'
          : 'Choose an option to continue.';
    } else if (flow) {
      for (const field of flow.fields) {
        const error = validate(field, answers[field.id] ?? '');
        if (error) next[field.id] = error;
      }
    }
    const invalid = Object.keys(next)[0];
    if (invalid) {
      setErrors(next);
      const field = page.current?.querySelector<HTMLElement>('[name="' + invalid + '"]');
      requestAnimationFrame(() => {
        field?.focus({ preventScroll: true });
        field?.scrollIntoView({ block: 'center', behavior: 'instant' });
      });
    } else go(index + 1);
  }

  return (
    <dialog
      ref={modal}
      className="enquiry"
      data-closing={closing}
      aria-labelledby="enquiry-question"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClose={dismiss}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <form
        ref={sheet}
        className="enquiry-sheet"
        spellCheck={false}
        method="dialog"
        onSubmit={advance}
        noValidate
        autoComplete="off"
      >
        <div className="enquiry-head">
          <div className="enquiry-kicker">Hire Me</div>
          <button
            type="button"
            className="enquiry-close"
            aria-label="Close enquiry"
            onClick={close}
          >
            ×
          </button>
          <p className="enquiry-title">
            {review ? 'Your email draft' : index === 0 ? 'Let’s work together.' : category}
          </p>
          <p className="enquiry-note">
            {review
              ? 'Press Send in your email app to finish. If it doesn’t open, copy the message and email me directly.'
              : index === 0
                ? 'Answer a few questions, then review your draft.'
                : 'You’ll review the draft before opening your email app.'}
          </p>
          <div className="enquiry-meter">
            <span>{review ? 'Review' : !category ? 'Step 01' : index + 1 + ' of ' + total}</span>
            <i>
              <span
                style={{
                  transform:
                    'scaleX(' + (review ? 1 : !category ? 1 / 6 : (index + 1) / total) + ')',
                }}
              />
            </i>
          </div>
        </div>
        <div className="enquiry-scroll" ref={page}>
          <div key={index} className="enquiry-step" data-back={backwards}>
            <h2 id="enquiry-question" tabIndex={-1}>
              {question}
            </h2>
            {review ? (
              <Review draft={review} edit={() => go(0)} />
            ) : choice ? (
              <fieldset
                aria-labelledby="enquiry-question"
                aria-describedby={choice.hint ? 'choice-hint' : undefined}
              >
                {choice.hint && <p id="choice-hint">{choice.hint}</p>}
                {errors[choice.id] && (
                  <p className="enquiry-error" id="choice-error" role="alert">
                    {errors[choice.id]}
                  </p>
                )}
                {choice.options.map((option, i) => (
                  <label className="enquiry-option" key={option}>
                    <input
                      type={choice.multiple ? 'checkbox' : 'radio'}
                      name={choice.id}
                      value={option}
                      checked={choice.multiple ? services.includes(option) : selected === option}
                      aria-invalid={!!errors[choice.id]}
                      aria-describedby={errors[choice.id] ? 'choice-error' : undefined}
                      onChange={() => pick(option)}
                    />
                    <span>{option}</span>
                    {index === 0 && <small aria-hidden="true">0{i + 1}</small>}
                  </label>
                ))}
              </fieldset>
            ) : (
              <div className="enquiry-fields">
                {flow?.fields.map((field) => {
                  const attrs = {
                    id: 'enquiry-' + field.id,
                    name: field.id,
                    placeholder: field.placeholder,
                    required: !field.optional,
                    'aria-invalid': !!errors[field.id],
                    'aria-describedby': errors[field.id] ? 'error-' + field.id : undefined,
                    value: answers[field.id] ?? '',
                    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                      change(field.id, e.target.value),
                  };
                  return (
                    <div key={field.id}>
                      <label htmlFor={attrs.id}>
                        {field.label}
                        {field.optional && <span> (optional)</span>}
                      </label>
                      {field.type === 'textarea' ? (
                        <textarea {...attrs} rows={3} />
                      ) : (
                        <input {...attrs} type={field.type ?? 'text'} />
                      )}
                      {errors[field.id] && (
                        <p role="alert" id={'error-' + field.id} className="enquiry-error">
                          {errors[field.id]}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <div className="enquiry-actions">
          {index > 0 ? (
            <button type="button" className="pill secondary" onClick={() => go(index - 1)}>
              Back
            </button>
          ) : (
            <span>Nothing is sent here.</span>
          )}
          {review ? (
            <a className="pill primary" href={review.href}>
              Open email app{' '}
              <span className="disc" aria-hidden="true">
                ↗
              </span>
            </a>
          ) : (
            <button className="pill primary" type="submit">
              {index === last ? 'Review' : 'Next'}{' '}
              <span className="disc" aria-hidden="true">
                ↗
              </span>
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
