'use client';

import { track } from '@/lib/analytics/events';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useHire } from '../contact/EnquiryProvider';

const hintKey = 'ask:intro';
const load = () => import('./Panel');
type Panel = (typeof import('./Panel'))['Panel'];

function openCard() {
  const button = document.querySelector<HTMLButtonElement>('.portrait .ability');
  if (!button) return;
  button.scrollIntoView({ block: 'center', behavior: 'instant' });
  button.click();
}

export function Launcher({ live }: { live: boolean }) {
  const [Chat, setChat] = useState<Panel | null>(null);
  const [selection, setSelection] = useState<{ text: string; anchor: string; path: string }>();
  const [visible, setVisible] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [hint, setHint] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const seen = useRef(false);
  const returnFocus = useRef(false);
  const pendingCard = useRef(false);
  const path = usePathname();
  const reading = path.startsWith('/articles/');
  const trigger = useRef<HTMLElement | null>(null);
  const router = useRouter();
  const hire = useHire();

  function dismiss() {
    seen.current = true;
    setHint(false);
    try {
      sessionStorage.setItem(hintKey, '1');
    } catch {}
  }
  useEffect(() => {
    if (pendingCard.current && path === '/') {
      pendingCard.current = false;
      openCard();
    }
  }, [path]);
  useEffect(() => {
    if (reading || path.startsWith('/admin')) return;
    try {
      if (sessionStorage.getItem(hintKey)) return;
    } catch {}
    const timer = window.setTimeout(() => {
      if (seen.current) return;
      dismiss();
      setHint(true);
    }, 8000);
    return () => clearTimeout(timer);
  }, [reading, path]);
  useEffect(() => {
    if (visible || path.startsWith('/admin')) return;
    if (returnFocus.current) {
      returnFocus.current = false;
      (trigger.current?.isConnected ? trigger.current : button.current)?.focus({ preventScroll: true });
      trigger.current = null;
    }
    const root = dock.current!;
    if (reading) {
      root.removeAttribute('data-blocked');
      root.style.removeProperty('--lift');
      return;
    }
    const launcher = button.current!;
    // Keep the dock clear of controls as the footer or a door passes behind it.
    function fit() {
      const bounds = launcher.getBoundingClientRect();
      const bottom = innerHeight - parseFloat(getComputedStyle(root).bottom);
      let y = bottom;
      const left = hint ? root.getBoundingClientRect().left : bounds.left;
      const nearby = [
        ...document.querySelectorAll<HTMLElement>(
          'main a,main button,footer a,footer button,.handle,.journal-sign',
        ),
      ]
        .filter((el) => !el.closest('dialog,[inert],.portrait-open'))
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width && r.right > left - 6 && r.left < bounds.right + 6 && r.top < bottom + 6)
        .sort((a, b) => b.bottom - a.bottom);
      for (const r of nearby) {
        if (r.bottom > y - bounds.height - 6 && r.top < y + 6) y = r.top - 9;
      }
      const hide = y < bounds.height + 76 || bottom - y > innerHeight * 0.38;
      root.style.setProperty('--lift', hide ? '0px' : Math.round(y - bottom) + 'px');
      root.toggleAttribute('data-blocked', hide);
      if (hint && hide) setHint(false);
    }
    // Scroll is already dispatched per frame. An additional animation frame can
    // leave the dock over a sticky back-to-top link during a fast scroll.
    fit();
    window.addEventListener('scroll', fit, { passive: true });
    window.addEventListener('resize', fit);
    const observer = new ResizeObserver(fit);
    observer.observe(document.body);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit);
    };
  }, [path, visible, hint, reading]);

  async function reveal() {
    trigger.current = document.querySelector<HTMLElement>(
      '[data-ask-article]:focus,[data-profile-ask]:focus',
    );
    const quote = trigger.current?.dataset.quote;
    setSelection(
      quote
        ? { text: quote, anchor: trigger.current?.dataset.section || 'introduction', path }
        : undefined,
    );
    if (quote)
      trigger.current = document.getElementById(trigger.current?.dataset.section || 'introduction');
    dismiss();
    setFailed(false);
    if (!Chat) {
      setLoading(true);
      try {
        const panel = await load();
        setChat(() => panel.Panel);
      } catch {
        setFailed(true);
        return;
      } finally {
        setLoading(false);
      }
    }
    if (!document.querySelector('dialog[open]')) {
      setMinimized(false);
      setVisible(true);
      track({ kind: 'assistant' });
    }
  }

  function leave(reason: 'close' | 'minimize' | 'ability' | 'hire' | 'work' | 'story' | 'contact') {
    returnFocus.current = reason === 'close' || reason === 'minimize';
    setVisible(false);
    setMinimized(reason === 'minimize');
    button.current?.focus({ preventScroll: true });
    if (reason === 'hire') hire(false);
    if (reason === 'ability') {
      if (path === '/') openCard();
      else {
        pendingCard.current = true;
        router.push('/#home');
      }
    }
    if (reason === 'work' || reason === 'story' || reason === 'contact') {
      const target = document.getElementById(reason);
      if (!target) router.push('/#' + reason);
      else {
        window.history.pushState(null, '', '#' + reason);
        target.scrollIntoView({ block: 'start' });
        target.focus({ preventScroll: true });
      }
    }
  }

  if (path === '/admin' || path.startsWith('/admin/')) return null;
  return (
    <>
      <div className="ask-dock" ref={dock} data-open={visible}>
        {((hint && !reading) || failed) && (
          <div className="ask-hint">
            <button type="button" onClick={reveal}>
              {failed
                ? 'Couldn’t load. Try again.'
                : live
                  ? 'Curious about my work? Ask my AI.'
                  : 'Curious about my work? Ask here.'}
            </button>
            <button
              type="button"
              aria-label="Dismiss introduction"
              onClick={() => {
                dismiss();
                setFailed(false);
                button.current?.focus({ preventScroll: true });
              }}
            >
              ×
            </button>
          </div>
        )}
        <button
          ref={button}
          className="ask-launch"
          type="button"
          aria-label={minimized ? 'Resume Ask Sanskar AI' : 'Open Ask Sanskar AI'}
          aria-haspopup="dialog"
          aria-expanded={visible}
          aria-busy={loading}
          onClick={reveal}
          onPointerMove={(e) => {
            if (e.pointerType !== 'mouse') return;
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty('--mx', (e.clientX - r.left - r.width / 2) * 0.16 + 'px');
            e.currentTarget.style.setProperty('--my', (e.clientY - r.top - r.height / 2) * 0.16 + 'px');
          }}
          onPointerLeave={(e) => {
            e.currentTarget.style.removeProperty('--mx');
            e.currentTarget.style.removeProperty('--my');
          }}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 64 64"
            width="39"
            height="39"
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
          >
            <path stroke="#fffaf1" d="M29 20C23 14 12 17 12 25S29 31 29 40C29 48 18 51 11 44" />
            <path stroke="#e4bf8c" d="M52 20C46 14 35 17 35 25S52 31 52 40C52 48 41 51 34 44" />
          </svg>
          <i aria-hidden="true" className={minimized ? 'ask-resume' : ''} />
        </button>
      </div>
      {Chat && (
        <Chat
          key={reading ? path : 'general'}
          article={reading ? path : undefined}
          selection={selection?.path === path ? selection : undefined}
          live={live}
          visible={visible}
          leave={leave}
        />
      )}
    </>
  );
}
