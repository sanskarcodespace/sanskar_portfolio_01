import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { useSite, useProfile } from '@/lib/cms/context';
import { lines, media } from '@/lib/cms/model';
import { limit, roles, type Action, type Role, type Turn } from '@/lib/ask/protocol';
import { useChat } from './useChat';
import './panel.css';

const icons = {
  minimize: 'M5 12h14',
  close: 'M6 6l12 12M6 18 18 6',
  clear: 'M4 6h16M9 6V3h6v3M6 6l1 14h10l1-14M10 10v6M14 10v6',
  copy: 'M9 9h11v12H9zM5 15H3V3h11v2',
  tick: 'm4 12 5 5L20 6',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  send: 'M12 19V5m-7 7 7-7 7 7',
  stop: 'M6 6h12v12H6z',
  down: 'M12 4v15m-6-6 6 6 6-6',
  more: 'M5 12h14M12 5v14',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
  recruiter: 'M3 7h18v13H3zM9 7V4h6v3M3 12q9 4 18 0M12 12v3',
  client: 'M3 4h18v16H3zM3 9h18M7 6.4v.2M10 6.4v.2M9 9v11',
  explorer: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M16 8l-2.7 5.3L8 16l2.7-5.3z',
};
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={name === 'stop' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
const starters = [
  'Tell me about Sanskar',
  'Show me his projects',
  'What are his technical skills?',
  'Tell me about his experience',
  'Explain his quantum research',
  'I want to hire him',
  'Download his résumé',
];
const modes: Record<Role, { name: string; questions: string[] }> = {
  recruiter: {
    name: 'I’m a recruiter',
    questions: [
      starters[3],
      'Where does he study?',
      starters[2],
      starters[1],
      starters[6],
      'How can I contact him?',
    ],
  },
  client: {
    name: 'I need a website',
    questions: [
      'I need a website. Where do I start?',
      'Which project was for a real client?',
      'What can he automate?',
      'How much does a website cost?',
      starters[5],
    ],
  },
  explorer: {
    name: 'I’m just exploring',
    questions: [
      starters[0],
      starters[1],
      starters[4],
      'What is San3D?',
      'Open My Ability Card',
      'Switch to dark mode',
    ],
  },
};
const actionLabels: Record<Action, string> = {
  work: 'View Projects',
  story: 'My Story',
  ability: 'My Ability Card',
  resume: 'Download Résumé',
  hire: 'Hire Sanskar',
  email: 'Email',
  github: 'GitHub',
  activity: 'Developer activity',
  linkedin: 'LinkedIn',
  contact: 'Contact',
  light: 'Light mode',
  dark: 'Dark mode',
  san3d: 'San3D on GitHub',
  automation: 'View prototype',
};
type Exit = 'close' | 'minimize' | 'hire' | 'ability' | 'work' | 'story' | 'contact';
type Props = {
  article?: string;
  selection?: { text: string; anchor: string };
  live: boolean;
  visible: boolean;
  leave: (reason: Exit) => void;
};

function Preview({ index, single }: { index: number; single: boolean }) {
  const site = useSite(),
    project = site.projects[index];
  if (!project) return null;
  const stem = ['journal', 'halima', 'studio'][
    ['fitsnap', 'halima-fitness-club', 'sanskar-studio'].indexOf(project.id)
  ];
  const image =
    media(site, project.thumbnail) || (stem ? '/studies/' + stem + '-small.webp' : '/icon.svg');
  const links = (
    <nav aria-label={project.name + ' links'}>
      <a href={'/projects/' + project.slug}>Case study</a>
      {project.github && (
        <a href={project.github} target="_blank" rel="noreferrer">
          GitHub ↗
        </a>
      )}
      {project.live && (
        <a href={project.live} target="_blank" rel="noreferrer">
          Live demo ↗
        </a>
      )}
    </nav>
  );
  return (
    <div className="ask-preview">
      <details className="ask-project">
        <summary>
          <img src={image} width="76" height="50" alt="" loading="lazy" />
          <span>
            <strong>{project.name}</strong>
            <small>{project.label}</small>
          </span>
          <Icon name="more" />
        </summary>
        <div>
          <p>{lines(project.highlights).slice(0, 3).join(' · ')}</p>
          <small>{lines(project.stack).join(' · ')}</small>
          {!single && links}
        </div>
      </details>
      {single && links}
    </div>
  );
}

function Copy({ text }: { text: string }) {
  const [status, set] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (status === 'Copied') {
      const t = setTimeout(() => set(''), 2000);
      return () => clearTimeout(t);
    }
    if (status === 'Select and copy') ref.current?.select();
  }, [status]);
  return (
    <>
      <button
        type="button"
        className="ask-copy"
        aria-label="Copy response"
        title="Copy response"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            set('Copied');
          } catch {
            set('Select and copy');
          }
        }}
      >
        <Icon name={status === 'Copied' ? 'tick' : 'copy'} />
        <span role="status">{status}</span>
      </button>
      {status === 'Select and copy' && (
        <textarea ref={ref} readOnly aria-label="Copy this response" value={text} />
      )}
    </>
  );
}
function source(turn: Turn) {
  if (turn.mode === 'cached') return 'Groq AI · Saved answer';
  return turn.mode === 'groq'
    ? 'Groq AI'
    : turn.mode === 'limited'
      ? 'Portfolio Guide · AI limit reached'
      : turn.mode === 'offline'
        ? 'Portfolio Guide · AI unavailable'
        : 'Portfolio Guide · No AI';
}

type Context = {
  slug: string;
  draft: boolean;
  title: string;
  prompts: string[];
  chapters: { id: string; heading: string }[];
};
export function Panel({ live: configured, visible, leave, article, selection }: Props) {
  const site = useSite(),
    profile = useProfile(),
    ai = site.ai[0];
  const gitProfile =
    profile.github.toLowerCase().replace(/\/$/, '') === 'https://github.com/sanskarcodespace'
      ? profile.github.replace(/\/$/, '')
      : '';
  const destinations = {
    resume: profile.resume,
    email: profile.email,
    github: profile.github,
    activity: site.gitPage[0]?.assistant === '1' ? '/github' : '',
    linkedin: profile.linkedin,
    san3d: gitProfile && !site.gitPage[0]?.noShop ? gitProfile + '/San3D' : '',
    automation: gitProfile && !site.gitPage[0]?.noBot ? gitProfile + '/whatsapp-automation' : '',
  };
  const context: Context | null = article
    ? JSON.parse(
        document.querySelector<HTMLElement>('[data-article-guide]')?.dataset.articleGuide ?? 'null',
      )
    : null;
  const live = configured && !context?.draft;
  const {
    chat,
    verified,
    busy,
    draft,
    setDraft,
    error,
    send,
    role,
    clear,
    forgetArticles,
    stop,
    follow,
  } = useChat(context?.slug, !!context?.draft);
  const [quote, setQuote] = useState<Props['selection']>();
  useEffect(() => {
    if (!selection) return;
    setQuote(selection);
    setDraft('Explain the selected passage in simple language.');
  }, [selection, setDraft]);
  const modal = useRef<HTMLDialogElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const drag = useRef<{ id: number; start: number } | null>(null);
  const closing = useRef(false);
  const [confirm, setConfirm] = useState(false);
  const [away, setAway] = useState(false);
  const [announcement, announce] = useState('');
  const latest = chat.turns.at(-1);
  const activeAI = live && verified;
  const activeId = context && document.querySelector<HTMLElement>('.publication')?.dataset.section;
  const activeSection = context?.chapters.find((c) => c.id === activeId);
  const heading =
    activeSection?.id !== 'introduction' ? activeSection?.heading : context?.chapters[1]?.heading;
  const questions = context
    ? context.draft
      ? context.prompts
      : [
          ...new Set([
            'Summarise this article',
            'Explain in simple language',
            'Explain in Hindi',
            'Show key takeaways',
            ...(heading ? ['Explain “' + heading.slice(0, 100) + '”'] : []),
            'Explore related projects',
            'Recommend related articles',
            ...context.prompts.filter((q) => q.length <= limit).slice(0, 2),
          ]),
        ]
    : chat.role
      ? modes[chat.role].questions
      : lines(ai.questions);
  function bottom() {
    const box = feed.current!;
    box.scrollTop = box.scrollHeight;
    follow.current = true;
    setAway(false);
  }
  useLayoutEffect(() => {
    if (!visible) return;
    const dialog = modal.current!;
    const vv = window.visualViewport;
    function fit() {
      dialog.style.setProperty('--vh', (vv?.height ?? innerHeight) + 'px');
      dialog.style.setProperty('--offset', (vv?.offsetTop ?? 0) + 'px');
      if (follow.current && feed.current?.querySelector('.ask-turn')) bottom();
    }
    closing.current = false;
    dialog.removeAttribute('data-exit');
    dialog.showModal();
    fit();
    if (!matchMedia('(pointer: coarse)').matches) input.current?.focus({ preventScroll: true });
    else dialog.querySelector('button')?.focus({ preventScroll: true });
    vv?.addEventListener('resize', fit);
    vv?.addEventListener('scroll', fit);
    const back = () => {
      stop();
      dialog.close();
      leave('close');
    };
    window.addEventListener('popstate', back);
    return () => {
      vv?.removeEventListener('resize', fit);
      vv?.removeEventListener('scroll', fit);
      window.removeEventListener('popstate', back);
      dialog.close();
    };
    // The modal stays mounted while minimized. Only visibility opens a new session of focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  useLayoutEffect(() => {
    if (!visible) return;
    if (!chat.turns.length) {
      feed.current!.scrollTop = 0;
      setAway(false);
    } else if (follow.current) bottom();
    else setAway(true);
  }, [chat.turns, busy, visible, error]);
  useLayoutEffect(() => {
    if (input.current) {
      input.current.style.height = 'auto';
      input.current.style.height = Math.min(input.current.scrollHeight, 90) + 'px';
    }
  }, [draft, visible]);
  useEffect(() => {
    if (!busy && latest && visible) announce(latest.stopped ? 'Response stopped' : latest.answer);
  }, [latest, busy, visible]);
  async function exit(reason: Exit) {
    const dialog = modal.current!;
    if (closing.current) return;
    closing.current = true;
    if (reason !== 'minimize') {
      if (context) {
        clear();
        setQuote(undefined);
      } else if (chat.turns.some((t) => t.sources)) forgetArticles();
      else stop();
    }
    setConfirm(false);
    dialog.setAttribute('data-exit', '');
    await Promise.allSettled(
      dialog
        .getAnimations()
        .filter((a) => a.effect instanceof KeyframeEffect && a.effect.target === dialog)
        .map((a) => a.finished),
    );
    if (!dialog.open) return;
    dialog.close();
    leave(reason);
  }
  function action(a: Action) {
    if (a === 'light' || a === 'dark') {
      if ((document.documentElement.dataset.theme === 'dark') !== (a === 'dark'))
        document.querySelector<HTMLButtonElement>('button.handle')?.click();
      announce(actionLabels[a] + ' selected');
      return;
    }
    if (a === 'hire' || a === 'ability' || a === 'work' || a === 'story' || a === 'contact') void exit(a);
  }
  function swipe(e: PointerEvent) {
    if (drag.current?.id !== e.pointerId) return;
    const dist = e.clientY - drag.current.start;
    if (e.type === 'pointermove') {
      modal.current?.style.setProperty('--drag', Math.max(0, dist) + 'px');
      return;
    }
    drag.current = null;
    modal.current?.style.removeProperty('--drag');
    if (e.type === 'pointerup' && dist > Math.min(95, innerHeight * 0.16)) void exit('minimize');
  }
  function submit(value: string) {
    setConfirm(false);
    if (!matchMedia('(pointer:coarse)').matches) input.current?.focus({ preventScroll: true });
    void send(value, quote);
    setQuote(undefined);
  }
  return (
    <dialog
      ref={modal}
      aria-labelledby="ask-title"
      className="ask-window"
      onCancel={(e) => {
        e.preventDefault();
        if (confirm) setConfirm(false);
        else void exit('close');
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            void exit('minimize');
        }
      }}
    >
      <header
        className="ask-head"
        data-active={activeAI}
        data-thinking={busy}
        onPointerDown={(e) => {
          if (e.pointerType !== 'touch' || (e.target as Element).closest('button')) return;
          drag.current = { id: e.pointerId, start: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={swipe}
        onPointerUp={swipe}
        onPointerCancel={swipe}
      >
        <div className="ask-photo">
          <img
            src={media(site, profile.photo) || '/hero-suit-400.webp'}
            alt=""
            width="400"
            height="516"
            draggable="false"
          />
        </div>
        <div>
          <h2 id="ask-title">Ask Sanskar AI</h2>
          <span className="ask-status" role="status">
            {activeAI ? 'AI-powered assistant' : 'Portfolio Guide'}
          </span>
        </div>
        <button
          type="button"
          aria-label="Minimise chat"
          title="Minimise"
          onClick={() => exit('minimize')}
        >
          <Icon name="minimize" />
        </button>
        <button
          type="button"
          aria-label="Clear conversation"
          title="Clear conversation"
          aria-expanded={confirm}
          onClick={() => setConfirm(!confirm)}
        >
          <Icon name="clear" />
        </button>
        <button type="button" aria-label="Close chat" title="Close" onClick={() => exit('close')}>
          <Icon name="close" />
        </button>
      </header>
      {confirm && (
        <div className="ask-confirm">
          <span>Clear this conversation?</span>
          <button type="button" onClick={() => setConfirm(false)}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              clear();
              setQuote(undefined);
              setConfirm(false);
              announce('Conversation cleared');
              input.current?.focus();
            }}
          >
            Clear
          </button>
        </div>
      )}
      <div
        className="ask-feed"
        tabIndex={0}
        ref={feed}
        aria-label="Conversation"
        role="region"
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 28;
          setAway(!!latest && !follow.current);
        }}
      >
        <div className="ask-welcome">
          <p>
            {activeAI ? "Hey, I'm Sanskar's AI assistant 👋" : 'Hey, I’m Sanskar’s portfolio guide 👋'}
          </p>
          {context ? (
            <>
              <p>
                You’re reading “{context.title}”.{' '}
                {context.draft
                  ? 'This draft stays local. I can answer from the public portfolio.'
                  : 'I can explain the article and point you to the relevant sections.'}
              </p>
              <p>Choose a question to edit, then send it when you’re ready.</p>
            </>
          ) : (
            <>
              <p>{ai.intro}</p>
              <p>What would you like to know?</p>
            </>
          )}
        </div>
        {!context && (
          <div className="ask-modes" role="group" aria-label="Choose an optional perspective">
            {roles.map((r) => (
              <button
                type="button"
                key={r}
                aria-pressed={chat.role === r}
                disabled={busy}
                onClick={() => role(chat.role === r ? null : r)}
              >
                <Icon name={r} />
                {modes[r].name}
              </button>
            ))}
          </div>
        )}
        {!chat.turns.length && (
          <div className="ask-starters">
            {questions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  if (!context && !latest?.sources) return submit(q);
                  setDraft(q);
                  input.current?.focus();
                }}
              >
                {q}
                <Icon name="arrow" />
              </button>
            ))}
          </div>
        )}
        {chat.turns.map((turn, i) => {
          const writing = busy && i === chat.turns.length - 1;
          return (
            <article key={i + '-' + turn.question} className="ask-turn">
              <p className="ask-question" dir="auto">
                {turn.question}
              </p>
              {writing && !turn.answer ? (
                <div role="status" aria-label="Preparing a response" className="ask-thinking">
                  <i />
                  <i />
                  <i />
                </div>
              ) : (
                <>
                  <div className="ask-source">{source(turn)}</div>
                  <p
                    className="ask-answer"
                    dir="auto"
                    lang={turn.lang === 'hi' ? 'hi' : turn.lang === 'mix' ? 'hi-Latn' : 'en'}
                  >
                    {turn.answer}
                  </p>
                </>
              )}
              {turn.stopped && <small>Response stopped</small>}
              {!writing && (
                <>
                  {!!turn.sources?.length && (
                    <nav className="ask-citations" aria-label="Article sources">
                      {turn.sources.map((s) => (
                        <a
                          key={s.slug + '#' + s.anchor}
                          href={'/articles/' + s.slug + '#' + s.anchor}
                          onClick={async (e) => {
                            if (
                              s.slug !== context?.slug ||
                              e.metaKey ||
                              e.ctrlKey ||
                              e.shiftKey ||
                              e.altKey
                            )
                              return;
                            const section = document.querySelector<HTMLElement>(
                              '#essay section[id="' + s.anchor + '"]',
                            );
                            if (!section) return;
                            e.preventDefault();
                            await exit('close');
                            window.history.pushState(null, '', '#' + s.anchor);
                            section.scrollIntoView({ block: 'start' });
                            section.focus({ preventScroll: true });
                          }}
                        >
                          <span>
                            {s.title} · {s.heading}
                          </span>
                          <Icon name="arrow" />
                        </a>
                      ))}
                    </nav>
                  )}
                  {turn.projects.map((n) => (
                    <Preview key={n} index={n} single={turn.projects.length === 1} />
                  ))}
                  <div className="ask-actions">
                    {turn.actions
                      .filter((a) =>
                        a in destinations
                          ? !!destinations[a as keyof typeof destinations]
                          : (a !== 'hire' || site.forms.length > 0) &&
                            (a !== 'work' || site.projects.length > 0) &&
                            (a !== 'story' || site.story.length > 0),
                      )
                      .map((a) =>
                        a in destinations ? (
                          <a
                            key={a}
                            href={destinations[a as keyof typeof destinations]}
                            download={a === 'resume' ? profile.filename : undefined}
                            target={
                              a === 'activity' || a === 'resume' || a === 'email' ? undefined : '_blank'
                            }
                            rel="noreferrer"
                          >
                            {actionLabels[a]}
                          </a>
                        ) : (
                          <button key={a} type="button" onClick={() => action(a)}>
                            {actionLabels[a]}
                          </button>
                        ),
                      )}
                  </div>
                  {turn.answer && <Copy text={turn.answer} />}
                </>
              )}
            </article>
          );
        })}
        {!busy && !!latest?.suggestions.length && (
          <div className="ask-follow">
            {!!latest.sources?.length && (
              <button type="button" onClick={() => input.current?.focus()}>
                Ask a follow-up question
                <Icon name="arrow" />
              </button>
            )}
            {latest.suggestions.map((q) => (
              <button
                type="button"
                key={q}
                onClick={() => {
                  if (!context && !latest?.sources) return submit(q);
                  setDraft(q);
                  input.current?.focus();
                }}
              >
                {q}
                <Icon name="arrow" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="ask-foot">
        {away && (
          <button
            type="button"
            className="ask-latest"
            onClick={bottom}
            aria-label="Scroll to latest message"
          >
            <Icon name="down" />
          </button>
        )}
        {quote && (
          <div className="ask-quote">
            <span>“{quote.text}”</span>
            <button
              type="button"
              aria-label="Remove selected passage"
              onClick={() => {
                setQuote(undefined);
                if (draft === 'Explain the selected passage in simple language.') setDraft('');
              }}
            >
              <Icon name="close" />
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) submit(draft);
          }}
        >
          <textarea
            ref={input}
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={limit}
            aria-label={
              context && !context.draft ? 'Ask about this article' : 'Ask a question about Sanskar'
            }
            aria-describedby="ask-note"
            placeholder={context && !context.draft ? 'Ask about this article…' : 'Ask about Sanskar…'}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!busy) submit(draft);
              }
            }}
          />
          {busy ? (
            <button
              key="stop"
              type="button"
              aria-label="Stop generating"
              title="Stop generating"
              onClick={stop}
            >
              <Icon name="stop" />
            </button>
          ) : (
            <button
              key="send"
              type="submit"
              aria-label="Send question"
              title="Send"
              disabled={!draft.trim()}
            >
              <Icon name="send" />
            </button>
          )}
        </form>
        <div id="ask-note">
          <Icon name="lock" />
          <span>
            {live
              ? context
                ? 'Groq may process your question and public excerpts. Avoid private details.'
                : 'Groq AI may process recent questions. Avoid private details.'
              : 'No AI processing. Avoid private details.'}{' '}
            <span>
              {context || latest?.sources ? 'Article replies clear on close.' : 'Saved in this tab only.'}
            </span>
          </span>
        </div>
      </div>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </dialog>
  );
}
