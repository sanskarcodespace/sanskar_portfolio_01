'use client';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSite, useProfile } from '@/lib/cms/context';
import { shown, profileLinks } from '@/lib/cms/model';
import { focusNavigation, useReadingPosition } from './useReadingPosition';
import { CommandButton } from './interactions/CommandButton';
import { HireButton } from './contact/EnquiryProvider';

function Clock() {
  const profile = useProfile();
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
      title={date + ' · ' + (profile.zone === 'Asia/Kolkata' ? 'Indian Standard Time' : profile.zone)}
      className="clock chip flex items-center"
    >
      <span>Local time</span>
      <b key={time}>{time}</b>
      <i aria-hidden="true">•</i>
      <span className="date">{date}</span>
    </time>
  );
}
function AboutMenu({ mobile, close }: { mobile?: boolean; close: () => void }) {
  const links = profileLinks(useSite());
  const ref = useRef<HTMLDetailsElement>(null);
  const [expanded, set] = useState(false);
  useEffect(() => {
    if (!expanded) return;
    const node = ref.current!;
    const outside = (e: Event) => {
      if (!node.contains(e.target as Node)) node.open = false;
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [expanded]);
  if (!links.length) return null;
  return (
    <details
      className={'profile-menu' + (mobile ? ' small' : '')}
      ref={ref}
      onToggle={(e) => set(e.currentTarget.open)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && ref.current?.open) {
          e.preventDefault();
          e.stopPropagation();
          ref.current.open = false;
          ref.current.querySelector('summary')?.focus();
        }
      }}
    >
      <summary>
        About{' '}
        <svg width="13" height="9" viewBox="0 0 13 9" aria-hidden="true">
          <path d="m1 1 5.5 5.5L12 1" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </summary>
      <div>
        {links.map((l) => (
          <a
            key={l.href}
            href={l.href}
            onClick={() => {
              ref.current!.open = false;
              close();
            }}
          >
            {l.label}
          </a>
        ))}
      </div>
    </details>
  );
}
export function Header({ project, journal }: { project?: string; journal?: boolean } = {}) {
  const profile = useProfile(),
    site = useSite(),
    nav = site.nav[0];
  const links = [
    { label: nav.home, href: '#home' },
    ...site.sections.flatMap(({ id }) => {
      if (id === 'work' && site.projects.length && !site.projects.some((p) => p.featured === '1'))
        return [{ label: nav.work, href: '#work' }];
      if (id === 'work')
        return site.projects
          .filter((p) => p.featured === '1')
          .map((p) => ({ label: p.label, href: '#door-' + p.slug }));
      if (
        (id === 'articles' && !journal) ||
        (id === 'story' && !site.story.length) ||
        !['story', 'contact', 'articles'].includes(id)
      )
        return [];
      return [{ label: nav[id], href: '#' + id }];
    }),
    ...site.links.map((l) => ({ label: l.name, href: l.url })),
  ];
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
    if (project === 'github' || project === 'about' || project === 'certificates') return undefined;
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
      const passed = [gallery, story, articles, contact].filter(
        (e): e is HTMLElement => !!e && e.getBoundingClientRect().top <= innerHeight * 0.35,
      );
      const section = passed.sort(
        (a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top,
      )[0];
      setActiveSection(
        section === gallery && gallery ? currentDoor() : section ? '#' + section.id : '#home',
      );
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
        <div className="profile-wide">
          <nav aria-label="Primary" className="wide-nav">
            {links.map((n) => (
              <NavLink href={destination(n.href)} key={n.label + n.href} aria-current={current(n.href)}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <AboutMenu close={close} />
        </div>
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
        <CommandButton />
        <Clock />
      </div>
      <dialog className="menu" aria-label="Menu" ref={menu} onClose={() => setOpen(false)}>
        <div className="menu-wrap">
          <div className="flex justify-between items-center">
            <strong>{profile.name.split(' ')[0]}</strong>
            <button className="chip" onClick={close}>
              × &nbsp; Close
            </button>
          </div>
          <nav aria-label="Mobile">
            {links.map((n, i) => (
              <NavLink
                key={n.label + n.href}
                style={{ '--order': i } as CSSProperties}
                href={destination(n.href)}
                aria-current={current(n.href)}
                onClick={close}
              >
                <small>0{i + 1}</small>
                {n.label}
              </NavLink>
            ))}
            <AboutMenu mobile close={close} />
          </nav>
          <div className="menu-tail flex justify-between items-center">
            <a href={profile.resume} download={profile.filename}>
              {profile.download}
            </a>
            {site.forms.length > 0 && (
              <HireButton className="menu-hire" beforeOpen={close}>
                {profile.primary} →
              </HireButton>
            )}
          </div>
        </div>
      </dialog>
    </header>
  );
}
