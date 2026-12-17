'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { navigation, profile } from '@/lib/profile';

const timeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: profile.zone,
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: profile.zone,
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
function Clock() {
  const [instant, setInstant] = useState<Date | null>(null);
  useEffect(() => {
    let timer: number;
    const tick = () => {
      const now = new Date();
      setInstant(now);
      timer = window.setTimeout(tick, 60010 - (now.getTime() % 60000));
    };
    tick();
    return () => window.clearTimeout(timer);
  }, []);
  const time = instant ? timeFormat.format(instant).replace(/\s/g, '').toLowerCase() : '—';
  const date = instant ? dateFormat.format(instant).replace(/ (\d{4})$/, ', $1') : '';
  return (
    <time
      dateTime={instant?.toISOString()}
      title={date + ' · Indian Standard Time'}
      className="clock chip flex items-center"
    >
      <span>Local time</span>
      <b>{time}</b>
      <i aria-hidden="true">•</i>
      <span className="date">{date}</span>
    </time>
  );
}
export function Header({ project }: { project?: string } = {}) {
  function destination(href: string) {
    if (!project || !href.startsWith('#')) return href;
    return href.startsWith('#door-') ? '/projects/' + href.slice(6) : '/' + href;
  }
  const NavLink = project ? Link : 'a';
  const menu = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [inStory, setInStory] = useState(false);
  function current(href: string) {
    if (project && href === '#door-' + project) return 'page';
    if (inStory && href === '#story') return 'location';
    return undefined;
  }
  useEffect(() => {
    const story = document.getElementById('story');
    const read = () => {
      setScrolled(window.scrollY > 24);
      if (story) setInStory(story.getBoundingClientRect().top <= innerHeight * 0.35);
    };
    read();
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    return () => {
      window.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
    };
  }, []);
  const close = () => menu.current?.close();
  useEffect(() => {
    if (!open) return;
    const media = matchMedia('(min-width: 1101px)');
    media.addEventListener('change', close);
    return () => media.removeEventListener('change', close);
  }, [open]);
  return (
    <header className={'masthead fixed inset-x-0 top-0 ' + (scrolled ? 'stuck' : '')} data-arrive>
      <div className="frame nav-layout flex items-center justify-between">
        <nav aria-label="Primary" className="wide-nav">
          {navigation.map((n) => (
            <NavLink href={destination(n.href)} key={n.label} aria-current={current(n.href)}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <button
          className="menu-trigger chip items-center"
          aria-label="Menu"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            menu.current?.showModal();
            setOpen(true);
          }}
        >
          <svg width="15" height="14" viewBox="0 0 16 14" aria-hidden="true">
            <path d="M2 3h12M2 7h12M2 11h12" stroke="currentColor" strokeWidth="1.3" />
          </svg>
          <span>Menu</span>
        </button>
        <Clock />
      </div>
      <dialog className="menu" aria-label="Menu" ref={menu} onClose={() => setOpen(false)}>
        <div className="menu-wrap">
          <div className="flex justify-between items-center">
            <strong>Sanskar</strong>
            <button className="chip" onClick={close}>
              × &nbsp; Close
            </button>
          </div>
          <nav aria-label="Mobile">
            {navigation.map((n, i) => (
              <NavLink
                key={n.label}
                href={destination(n.href)}
                aria-current={current(n.href)}
                onClick={close}
              >
                <small>0{i + 1}</small>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="menu-tail flex justify-between items-center">
            <a href={profile.resume} download>
              Download Resume
            </a>
            <a href={profile.email}>Hire me →</a>
          </div>
        </div>
      </dialog>
    </header>
  );
}
