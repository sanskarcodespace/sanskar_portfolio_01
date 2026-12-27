'use client';

import { useLayoutEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { Signal, sources } from '@/lib/analytics/events';
import './analytics.css';

const choice = 'ss:measurement';
const tab = 'ss:visit';
const daily = 'ss:day';
const day = () => Math.floor((Date.now() + 19800000) / 86400000);
function blocked() {
  return (
    navigator.doNotTrack === '1' ||
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl
  );
}
function source(): (typeof sources)[number] {
  if (!document.referrer) return 'Direct';
  try {
    const origin = new URL(document.referrer);
    if (origin.origin === location.origin) return 'Direct';
    const host = origin.hostname;
    if (/(^|\.)(google\.[a-z.]+|bing.com|duckduckgo.com|yahoo.com)$/.test(host)) return 'Search';
    if (/(^|\.)(linkedin.com|lnkd.in)$/.test(host)) return 'LinkedIn';
    if (/(^|\.)github.com$/.test(host)) return 'GitHub';
    if (/(^|\.)(x.com|t.co|twitter.com|instagram.com|facebook.com|reddit.com|whatsapp.com)$/.test(host))
      return 'Social';
  } catch {}
  return 'Other referral';
}
function identity() {
  const now = Date.now();
  let [date, visitor] = (localStorage.getItem(daily) || '').split(':');
  if (date !== String(day()) || !visitor) {
    visitor = crypto.randomUUID();
    localStorage.setItem(daily, day() + ':' + visitor);
  }
  let [last, session, entry] = (sessionStorage.getItem(tab) || '').split(':');
  if (
    !session ||
    now - Number(last) >= 1800000 ||
    Math.floor((Number(last) + 19800000) / 86400000) !== day()
  ) {
    session = crypto.randomUUID();
    entry = source();
  }
  sessionStorage.setItem(tab, [now, session, entry].join(':'));
  return { session, visitor, source: entry };
}

function observe(page: string) {
  let elapsed = 0,
    last = performance.now(),
    activeUntil = document.hidden ? 0 : last + 60000,
    completed = false,
    viewed = false;
  function send(event: Signal) {
    try {
      if (blocked() || sessionStorage.getItem(choice) !== 'yes') return;
      if (event.kind === 'complete') {
        if (completed) return;
        completed = true;
      }
      void fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        referrerPolicy: 'no-referrer',
        body: JSON.stringify({ consent: true, id: crypto.randomUUID(), page, event, ...identity() }),
      }).catch(() => {});
    } catch {
      /* Storage can be disabled. */
    }
  }
  function sample() {
    const now = performance.now();
    elapsed += Math.max(0, Math.min(activeUntil, now) - last);
    last = now;
  }
  function flush() {
    sample();
    const seconds = Math.floor(elapsed / 1000);
    if (seconds > 0) {
      send({ kind: 'engage', seconds: Math.min(seconds, 60) });
      elapsed -= seconds * 1000;
    }
  }
  function wake() {
    if (document.hidden) return;
    if (performance.now() > activeUntil) sample();
    activeUntil = performance.now() + 60000;
  }
  function view() {
    if (!viewed && !document.hidden) {
      viewed = true;
      send({ kind: 'view' });
    }
  }
  function visibility() {
    if (document.hidden) {
      flush();
      activeUntil = 0;
    } else {
      wake();
      view();
    }
  }
  function restored(e: PageTransitionEvent) {
    if (e.persisted) {
      viewed = false;
      completed = false;
      wake();
      view();
    }
  }
  function dispatch(e: Event) {
    send((e as CustomEvent<Signal>).detail);
  }
  function click(e: MouseEvent) {
    const a = e.target instanceof Element && e.target.closest('a[href]');
    if (!(a instanceof HTMLAnchorElement) || a.closest('[data-share]')) return;
    if (
      a.origin === location.origin &&
      (a.pathname === '/api/resume' ||
        a.pathname === '/Sanskar-Sharma-Resume.pdf' ||
        (a.pathname.startsWith('/api/site-file/') &&
          a.hasAttribute('download') &&
          a.pathname.endsWith('.pdf')))
    )
      send({ kind: 'resume' });
    else if (/(^|\.)github\.com$/.test(a.hostname)) send({ kind: 'github' });
    else if (/(^|\.)linkedin\.com$/.test(a.hostname)) send({ kind: 'linkedin' });
  }
  // Defer the first view so React's development setup/cleanup cycle cannot double count it.
  const initial = setTimeout(view, 0);
  const timer = setInterval(flush, 30000);
  const signals = new AbortController();
  const options = { signal: signals.signal, passive: true };
  for (const name of ['pointerdown', 'keydown', 'scroll', 'touchstart'])
    window.addEventListener(name, wake, options);
  window.addEventListener('pagehide', flush, options);
  window.addEventListener('pageshow', restored, options);
  window.addEventListener('portfolio:measure', dispatch, options);
  document.addEventListener('visibilitychange', visibility, options);
  document.addEventListener('click', click, { ...options, capture: true });
  return () => {
    clearTimeout(initial);
    clearInterval(timer);
    signals.abort();
    flush();
  };
}

export function Analytics({ mode }: { mode: 'test' | 'live' }) {
  const page = usePathname();
  const [state, set] = useState<'ask' | 'yes' | 'no' | null>(null);
  const eligible =
    page === '/' ||
    page === '/articles' ||
    page === '/github' ||
    page === '/about' ||
    page === '/certificates' ||
    /^\/(projects|articles)\/[^/]+$/.test(page);
  useLayoutEffect(() => {
    if (!eligible || blocked() || !document.querySelector('main#main, main#case, .publication')) {
      set(null);
      return;
    }
    try {
      const saved = sessionStorage.getItem(choice);
      const test = mode === 'test' && new URLSearchParams(location.search).get('analytics') === 'test';
      set(
        saved === 'yes'
          ? 'yes'
          : mode === 'test' && !test
            ? null
            : saved === 'no' && !test
              ? 'no'
              : 'ask',
      );
    } catch {
      set(null);
    }
  }, [page, eligible, mode]);
  useLayoutEffect(() => {
    if (eligible && state === 'yes' && document.querySelector('main#main, main#case, .publication'))
      return observe(page);
  }, [state, eligible, page]);
  function change(next: 'yes' | 'no') {
    try {
      sessionStorage.setItem(choice, next);
      if (next === 'no') {
        sessionStorage.removeItem(tab);
        localStorage.removeItem(daily);
      }
      set(next);
    } catch {
      set(null);
    }
  }
  if (!eligible || !state || state === 'no') return null;
  if (state === 'yes')
    return (
      <button className="ss-opt-out" onClick={() => change('no')}>
        {mode === 'test' ? 'Test traffic' : 'Analytics'} · Stop
      </button>
    );
  return (
    <aside className="ss-opt" aria-label="Optional analytics">
      <strong>{mode === 'test' ? 'Local analytics test' : 'Allow optional analytics?'}</strong>
      <p>
        Count pages, active time and actions in this tab using a daily browser ID. No chat text, form
        entries or IP addresses are saved. Stop anytime.
      </p>
      <div>
        <button onClick={() => change('no')}>Decline</button>
        <button onClick={() => change('yes')}>{mode === 'test' ? 'Start test' : 'Allow'}</button>
      </div>
    </aside>
  );
}
