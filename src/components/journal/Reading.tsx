'use client';

import { track } from '@/lib/analytics/events';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AskSelection } from './AskSelection';
import { CommandButton } from '../interactions/CommandButton';
import { ThemeCord } from '../ThemeCord';
import { articleOrigin, bookmarks, toggleBookmark, type Shelf } from './library';

type Chapter = { id: string; heading: string };
type Props = {
  slug: string;
  title: string;
  canonical: string;
  draft: boolean;
  theme: string;
  chapters: Chapter[];
  hero: ReactNode;
  ending: ReactNode;
  children: ReactNode;
};
type Position = { id: string; fraction: number };
type Menu = 'type' | 'share' | 'sections';
const icons = {
  contents: 'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
  focus: 'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
  exit: 'M4 4l16 16M20 4 4 20',
  share: 'M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2',
  save: 'M5 4q0-1 1-1h12q1 0 1 1v17l-7-5-7 5Z',
  up: 'M12 20V4m-7 7 7-7 7 7',
  back: 'M21 12H3m8-8-8 8 8 8',
};
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}
export function AskArticle() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);
  return (
    <button
      type="button"
      data-ask-article=""
      disabled={!ready}
      aria-haspopup="dialog"
      onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        document.querySelector<HTMLButtonElement>('.ask-launch')?.click();
      }}
    >
      Ask Sanskar about this article ↗
    </button>
  );
}

function Share({ draft, canonical, title }: Pick<Props, 'draft' | 'canonical' | 'title'>) {
  const [message, setMessage] = useState('');
  const [manual, setManual] = useState(false);
  const url = draft ? location.origin + location.pathname : canonical;
  const encoded = encodeURIComponent(url);
  const social = [
    ['WhatsApp', 'https://wa.me/?text=' + encodeURIComponent(title + ' ' + url)],
    ['LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + encoded],
    ['X', 'https://twitter.com/intent/tweet?url=' + encoded + '&text=' + encodeURIComponent(title)],
  ];
  const locked = draft || !url.startsWith('https://');
  return (
    <>
      <strong>{draft ? 'Local preview only' : 'Share article'}</strong>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            if (!draft) track({ kind: 'share' });
            setMessage('✓ Link copied');
          } catch {
            setManual(true);
            setMessage('Select and copy the address below.');
          }
        }}
      >
        {draft ? 'Copy local preview URL' : 'Copy article link'}
      </button>
      {manual && (
        <input aria-label="Preview URL" value={url} readOnly onFocus={(e) => e.target.select()} />
      )}
      <div role="status">{message && <span>{message}</span>}</div>
      {locked && <p>External sharing is disabled until publication.</p>}
      {social.map(([name, href]) =>
        locked ? (
          <button key={name} disabled>
            {name}
          </button>
        ) : (
          <a
            data-share=""
            onClick={() => track({ kind: 'share' })}
            href={href}
            key={name}
            target="_blank"
            rel="noreferrer"
          >
            {name} ↗
          </a>
        ),
      )}
      {typeof navigator.share === 'function' && (
        <button
          disabled={locked}
          onClick={async () => {
            try {
              await navigator.share({ title, url });
              track({ kind: 'share' });
            } catch (e) {
              if ((e as Error).name !== 'AbortError')
                setMessage('Sharing unavailable. Copy the link instead.');
            }
          }}
        >
          Share via device
        </button>
      )}
    </>
  );
}

function enlarge(opener: HTMLButtonElement, modal: HTMLDialogElement) {
  const media = opener.querySelector('img,svg')!.cloneNode(true) as HTMLElement;
  if (media instanceof HTMLImageElement) {
    media.removeAttribute('srcset');
    media.loading = 'eager';
  }
  modal.querySelector('.zoom-media')!.replaceChildren(media);
  modal.querySelector('p')!.textContent = opener.nextElementSibling?.textContent ?? '';
  opener.focus({ preventScroll: true });
  modal.showModal();
  modal.onclose = () => {
    modal.querySelector('.zoom-media')!.replaceChildren();
    opener.focus({ preventScroll: true });
  };
}

function useProgress(slug: string) {
  const [active, setActive] = useState('introduction');
  const [resume, setResume] = useState<Position | null>(null);
  const key = 'journal:position:' + slug;
  const pending = useRef(false);
  const mark = useRef<Position | null>(null);
  const progress = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLElement>(null);

  useEffect(() => {
    const body = document.getElementById('essay')!;
    const sections = [...body.querySelectorAll<HTMLElement>('section')];
    const header = head.current!,
      bar = progress.current!;
    let raf = 0,
      timer = 0;
    if (!location.hash && scrollY < header.offsetHeight) {
      try {
        const last = JSON.parse(localStorage.getItem(key) ?? 'null');
        if (last && sections.some((s) => s.id === last.id) && last.fraction >= -1 && last.fraction <= 1) {
          pending.current = true;
          setResume(last);
        }
      } catch {}
    }
    const save = () => {
      if (pending.current) return;
      try {
        if (mark.current) localStorage.setItem(key, JSON.stringify(mark.current));
        else localStorage.removeItem(key);
      } catch {}
    };
    let reachedEnd = false;
    function measure() {
      raf = 0;
      const h = header.getBoundingClientRect().bottom;
      const box = body.getBoundingClientRect();
      const progress = Math.max(
        0,
        Math.min(1, (h - box.top) / Math.max(1, box.height - innerHeight + h)),
      );
      const current =
        sections.filter((s) => s.getBoundingClientRect().top <= h + innerHeight * 0.18).pop() ??
        sections[0];
      const rect = current.getBoundingClientRect();
      setActive(current.id);
      if (!reachedEnd && progress >= 0.999 && box.height > 0) {
        track({ kind: 'complete' });
        reachedEnd = true;
      }
      bar.style.transform = 'scaleX(' + progress + ')';
      bar.setAttribute('aria-valuenow', String(Math.round(100 * progress)));
      header.toggleAttribute('data-read', scrollY > innerHeight * 0.6);
      if (progress > 0.02 && pending.current) {
        pending.current = false;
        setResume(null);
      }
      mark.current =
        progress > 0.02 && progress < 0.999
          ? { id: current.id, fraction: (h - rect.top) / rect.height }
          : null;
      clearTimeout(timer);
      timer = window.setTimeout(save, 300);
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    [body, header, ...sections].forEach((s) => observer.observe(s));
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('pagehide', save);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('pagehide', save);
    };
  }, [key]);

  function decide(continueReading: boolean) {
    const section = continueReading && resume ? document.getElementById(resume.id) : null;
    pending.current = false;
    setResume(null);
    if (section && resume) {
      const rect = section.getBoundingClientRect();
      section.focus({ preventScroll: true });
      window.scrollTo({
        top: scrollY + rect.top + resume.fraction * rect.height - head.current!.offsetHeight,
        behavior: 'instant',
      });
    } else {
      mark.current = null;
      try {
        localStorage.removeItem(key);
      } catch {}
      document.getElementById('publication-title')?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    }
  }
  return { active, resume, decide, head, progress };
}

export function Reading({
  slug,
  title,
  canonical,
  draft,
  theme,
  chapters,
  hero,
  children,
  ending,
}: Props) {
  const [menu, setMenu] = useState<Menu | null>(null);
  const [size, setSize] = useState('default');
  const [focus, setFocus] = useState(false);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState('');
  const [origin, setOrigin] = useState<Shelf>();
  const modal = useRef<HTMLDialogElement>(null);
  const { active, resume, decide, head, progress } = useProgress(slug);

  useLayoutEffect(() => {
    setOrigin(articleOrigin());
    setSize(document.documentElement.dataset.readSize || 'default');
    const sync = () => setSaved(bookmarks().includes(slug));
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', sync);
    const reveal = new IntersectionObserver((entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          entry.target.setAttribute('data-placed', '');
          reveal.unobserve(entry.target);
        }
    });
    document
      .querySelectorAll('[data-reveal],.publication .journal-sign')
      .forEach((el) => reveal.observe(el));
    return () => {
      reveal.disconnect();
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', sync);
    };
  }, [slug]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 3200);
    return () => clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      if (menu) {
        setMenu(null);
        head.current?.querySelector<HTMLButtonElement>('[aria-expanded=true]')?.focus();
      } else if (focus) {
        setFocus(false);
        head.current?.querySelector<HTMLButtonElement>('.focus-toggle')?.focus();
      }
    }
    function away(e: Event) {
      if (!(e.target as Element).closest('.tools')) setMenu(null);
    }
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
    };
  }, [menu, focus, head]);
  function toggle(value: Menu) {
    setMenu(menu === value ? null : value);
  }
  function contents() {
    return (
      <nav className="index-links" aria-label="In this article">
        <strong>In this article</strong>
        {chapters.map(({ id, heading }, i) => (
          <a
            href={'#' + id}
            key={id}
            aria-current={active === id ? 'location' : undefined}
            onClick={() => setMenu(null)}
          >
            <span>{String(i).padStart(2, '0')}</span>
            {heading}
          </a>
        ))}
      </nav>
    );
  }
  return (
    <div className="publication" data-theme-cover={theme} data-focus={focus} data-section={active}>
      {!draft && !focus && <AskSelection />}
      <a className="skip" href="#essay">
        Skip to article
      </a>
      <header ref={head} className="reading-bar">
        <div className="tools">
          <a
            className="to-journal"
            href={origin?.path ?? '/articles'}
            aria-label="Back to Journal"
            onClick={(e) => {
              if (origin && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                try {
                  sessionStorage.setItem('journal:back', JSON.stringify(origin));
                } catch {}
              }
            }}
          >
            <Icon name="back" />
            <span>Back to Journal</span>
          </a>
          <CommandButton />
          <button
            className="compact-toc"
            aria-label="Table of contents"
            title="Table of contents"
            aria-expanded={menu === 'sections'}
            onClick={() => toggle('sections')}
          >
            <Icon name="contents" />
          </button>
          {menu === 'sections' && <div className="tool-popup mobile-index">{contents()}</div>}
          <button
            className="size-toggle"
            aria-label="Text size"
            title="Text size"
            aria-expanded={menu === 'type'}
            onClick={() => toggle('type')}
          >
            Aa
          </button>
          {menu === 'type' && (
            <div className="tool-popup">
              <strong>Text size</strong>
              {['small', 'default', 'large'].map((s) => (
                <button
                  key={s}
                  aria-pressed={s === size}
                  onClick={() => {
                    const chapter = document.getElementById(active)!;
                    const prior = chapter.getBoundingClientRect();
                    setSize(s);
                    document.documentElement.dataset.readSize = s;
                    try {
                      localStorage.setItem('journal:size', s);
                    } catch {
                      setNotice('Text size applies to this visit only.');
                    }
                    if (prior.top < head.current!.offsetHeight && prior.bottom > 0) {
                      const after = chapter.getBoundingClientRect();
                      window.scrollBy({
                        top: after.top - (prior.top * after.height) / prior.height,
                        behavior: 'instant',
                      });
                    }
                  }}
                >
                  {s[0].toUpperCase() + s.slice(1)} {size === s && '✓'}
                </button>
              ))}
            </div>
          )}
          <button
            className="focus-toggle"
            aria-label={focus ? 'Exit focus mode' : 'Focus mode'}
            aria-pressed={focus}
            title={focus ? 'Exit focus mode' : 'Focus mode'}
            onClick={() => {
              setMenu(null);
              setFocus(!focus);
            }}
          >
            <Icon name={focus ? 'exit' : 'focus'} />
            {focus && 'Exit focus'}
          </button>
          <button
            className="save-toggle"
            title="Save in this browser on this device"
            aria-label={saved ? 'Remove bookmark' : 'Save article on this device'}
            aria-pressed={saved}
            onClick={() => {
              setMenu(null);
              try {
                const added = toggleBookmark(slug);
                if (added) track({ kind: 'bookmark' });
                setSaved(added);
                setNotice(added ? 'Saved in this browser on this device.' : 'Bookmark removed.');
              } catch {
                setNotice('Storage is unavailable in this browser.');
              }
            }}
          >
            <Icon name="save" />
          </button>
          <button
            className="share-toggle"
            aria-label="Share article"
            title="Share article"
            aria-expanded={menu === 'share'}
            onClick={() => toggle('share')}
          >
            <Icon name="share" />
          </button>
          {menu === 'share' && (
            <div className="tool-popup">
              <Share title={title} canonical={canonical} draft={draft} />
            </div>
          )}
          <button
            className="top-toggle"
            aria-label="Back to top"
            title="Back to top"
            onClick={() => {
              setMenu(null);
              history.replaceState(history.state, '', location.pathname + location.search);
              document.getElementById('publication-title')?.focus({ preventScroll: true });
              window.scrollTo({ top: 0 });
            }}
          >
            <Icon name="up" />
          </button>
          <div role="status" className="reader-notice">
            {notice}
          </div>
        </div>
        <div
          ref={progress}
          className="read-progress"
          role="progressbar"
          aria-label="Reading progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
        />
      </header>
      <aside aria-label="Appearance">
        <ThemeCord />
      </aside>
      <main>
        <article>
          {hero}
          {resume && (
            <aside className="resume-strip">
              <strong>Continue where you left off?</strong>
              <button onClick={() => decide(true)}>Continue →</button>
              <button onClick={() => decide(false)}>Start Again</button>
            </aside>
          )}
          <div className="reading-layout">
            <aside className="side-index">{contents()}</aside>
            <div
              className="text-column"
              onClick={(e) => {
                const button = (e.target as Element).closest<HTMLButtonElement>('.plate');
                if (button) enlarge(button, modal.current!);
              }}
            >
              {children}
            </div>
          </div>
        </article>
        {ending}
      </main>
      <dialog
        className="zoom-plate"
        ref={modal}
        aria-label="Enlarged illustration"
        aria-describedby="zoom-caption"
        onClick={(e) => {
          if (e.target === e.currentTarget) modal.current?.close();
        }}
      >
        <button aria-label="Close image" onClick={() => modal.current?.close()}>
          <Icon name="exit" />
        </button>
        <div className="zoom-media" />
        <p id="zoom-caption" />
      </dialog>
    </div>
  );
}
