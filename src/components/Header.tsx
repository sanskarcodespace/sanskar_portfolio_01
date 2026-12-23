'use client';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { navigation, profile } from '@/lib/profile';
import { focusNavigation, useReadingPosition } from './useReadingPosition';
import { HireButton } from './contact/EnquiryProvider';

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
      <b key={time}>{time}</b>
      <i aria-hidden="true">•</i>
      <span className="date">{date}</span>
    </time>
  );
}
export function Header({ project, journal }: { project?: string; journal?: boolean } = {}) {
  const links = journal
    ? [...navigation.slice(0, -1), { label: 'Articles', href: '#articles' }, ...navigation.slice(-1)]
    : navigation;
  useReadingPosition(project);
  function destination(href: string) {
    if (href === '#articles') return '/#articles';
    if (!project || !href.startsWith('#')) return href;
    return href.startsWith('#door-') ? '/projects/' + href.slice(6) : '/' + href;
  }
  const NavLink = project ? Link : 'a';
  const menu = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  function current(href: string) {
    if (project === 'articles' && href === '#articles') return 'page';
    if (project && href === '#door-' + project) return 'page';
    if (activeSection === href) return 'location';
    return undefined;
  }
  useEffect(() => {
    const articles = document.getElementById('articles');
    const story = document.getElementById('story');
    const contact = document.getElementById('contact');
    const gallery = document.getElementById('work');
    const currentDoor = () => {
      const link = gallery?.querySelector<HTMLAnchorElement>('.door-bay[data-open="true"] .door-link');
      return link ? '#door-' + link.pathname.split('/').pop() : '';
    };
    const read = () => {
      setScrolled(window.scrollY > 24);
      if (story && contact) {
        setActiveSection(
          contact.getBoundingClientRect().top <= innerHeight * 0.35 ||
          Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight
            ? '#contact'
            : articles && articles.getBoundingClientRect().top <= innerHeight * 0.35
              ? '#articles'
              : story.getBoundingClientRect().top <= innerHeight * 0.35
              ? '#story'
              : gallery && gallery.getBoundingClientRect().top <= innerHeight * 0.35
                ? currentDoor()
                : '#home',
        );
      }
    };
    const changes = new MutationObserver(read);
    gallery?.querySelectorAll('.door-bay').forEach((door) => {
      changes.observe(door, { attributeFilter: ['data-open'] });
    });
    read();
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    return () => {
      changes.disconnect();
      window.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
    };
  }, []);
  const close = () => menu.current?.close();
  useEffect(() => {
    if (!open) return;
    const media = matchMedia('(min-width: 1101px)');
    function expand() {
      if (!media.matches || !menu.current?.open) return;
      close();
      focusNavigation();
    }
    media.addEventListener('change', expand);
    return () => media.removeEventListener('change', expand);
  }, [open]);
  return (
    <header className={'masthead fixed inset-x-0 top-0 ' + (scrolled ? 'stuck' : '')} data-arrive>
      <div className="frame nav-layout flex items-center justify-between">
        <nav aria-label="Primary" className="wide-nav">
          {links.map((n) => (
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
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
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
            {links.map((n, i) => (
              <NavLink
                key={n.label}
                style={{ '--order': i } as CSSProperties}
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
            <HireButton className="menu-hire" beforeOpen={close}>
              Hire me →
            </HireButton>
          </div>
        </div>
      </dialog>
    </header>
  );
}
