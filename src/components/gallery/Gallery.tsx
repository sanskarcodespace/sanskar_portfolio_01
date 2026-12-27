'use client';

import { track } from '@/lib/analytics/events';
import Link from 'next/link';
import { animate, cubicInOut } from '@/lib/motion';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
} from 'react';
import { useSite } from '@/lib/cms/context';
import { repositoryActivity, portfolio } from '@/lib/cms/model';
import { Door } from './Door';
import { journey, motionOff } from './journey';
import './gallery.css';

const compact = () => matchMedia('(max-width: 760px)').matches;

type Phase = 'idle' | 'entering' | 'returning';
type Swipe = { id: number; x: number; y: number; dx: number; horizontal: boolean };

export function Gallery() {
  const site = useSite(),
    projects = portfolio(site).filter((p) => p.featured === '1'),
    copy = site.headings[0];
  const bound = (n: number) => Math.max(0, Math.min(projects.length - 1, n));
  const router = useRouter();
  const section = useRef<HTMLElement>(null);
  const restoring = useRef(false);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const destination = useRef<(() => void) | null>(null);
  const drag = useRef<Swipe | null>(null);
  const tap = useRef(false);
  const tappedPreview = useRef(-1);
  const suppressClick = useRef(false);
  const [current, setCurrent] = useState(0);
  const [active, setActive] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [ready, setReady] = useState(false);
  const [arrival, setArrival] = useState<'waiting' | 'rise' | 'shown'>('waiting');
  const chosen = projects[current];

  function preview(i: number, open = true) {
    setCurrent(i);
    setActive(open);
  }

  // Scale the composited room with the same ticker as the notebook. Updating
  // the transform per frame avoids rasterising the entire wall at full zoom.
  useLayoutEffect(() => {
    if (phase === 'idle') return;
    const complete = () => {
      const move = destination.current;
      destination.current = null;
      move?.();
    };
    if (motionOff()) {
      complete();
      return;
    }
    const room = section.current!;
    const scene = room.querySelector<HTMLElement>('.gallery-scene')!;
    const r = room.getBoundingClientRect();
    const b = links.current[current]!.getBoundingClientRect();
    const x = compact() ? innerWidth * 0.444 + b.width * 0.22 : b.left + b.width * 0.72;
    const y = b.top + b.height * 0.54;
    const forward = phase === 'entering';
    // On return the room is being mounted from scratch. Start the camera
    // closer to the threshold so that a new layer has a bounded pixel budget.
    const inside = {
      x: innerWidth / 2 - x,
      y: innerHeight / 2 - y,
      scale: forward ? Math.min(10, Math.max(4.5, (innerWidth / b.width) * 1.15)) : 3.15,
    };
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const delay = forward ? 700 : 80;
    const travel = forward ? 970 : 760;
    const fadeAt = forward ? 1440 : 80;
    const fadeDuration = forward ? 230 : 260;
    const style = scene.style;
    style.transformOrigin = x - r.x + 'px ' + (y - r.y) + 'px';
    if (!forward) style.opacity = '0.001';
    const transition = animate(
      delay + travel,
      (elapsed) => {
        if (elapsed < delay) return;
        const t = (elapsed - delay) / travel;
        const amount = forward ? cubicInOut(t) : (1 - t) ** 3;
        const scale = 1 + (inside.scale - 1) * amount;
        style.transform = `translate3d(${inside.x * amount}px, ${inside.y * amount}px, 0) scale(${scale})`;
        if (elapsed < fadeAt) return;
        const fraction = Math.min(1, (elapsed - fadeAt) / fadeDuration);
        const opacity = (1 - Math.cos(Math.PI * fraction)) / 2;
        style.opacity = String(forward ? 1 - opacity : opacity);
      },
      complete,
    );
    // Finish the actual camera movement before routing, even on a slow
    // frame. Never replay the old camera coordinates after a rotation.
    const finish = transition.finish;
    const cancel = () => {
      destination.current = null;
      restoring.current = false;
      setPhase('idle');
    };
    motion.addEventListener('change', finish);
    window.addEventListener('resize', finish);
    window.addEventListener('popstate', cancel);
    return () => {
      motion.removeEventListener('change', finish);
      window.removeEventListener('resize', finish);
      window.removeEventListener('popstate', cancel);
      transition.pause();
      style.removeProperty('transform');
      style.removeProperty('transform-origin');
      style.removeProperty('opacity');
    };
  }, [phase, current]);

  useLayoutEffect(() => {
    const root = section.current!;
    const restore =
      history.state?.doorReturn ??
      (journey.returnSlug ? { slug: journey.returnSlug, offset: 0 } : undefined);
    const i = projects.findIndex((p) => p.slug === restore?.slug);
    if (i >= 0) {
      restoring.current = true;
      // The browser can revisit this entry multiple times with Forward
      // and Back. Only the in-memory fallback is single-use.
      queueMicrotask(() => {
        journey.returnSlug = undefined;
      });
      setReady(true);
      setArrival('shown');
      preview(i);
      const top = root.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + restore.offset, behavior: 'instant' });
      links.current[i]?.focus({ preventScroll: true });
      if (!motionOff()) setPhase('returning');
      else
        queueMicrotask(() => {
          restoring.current = false;
        });
    }
    function selectHash() {
      if (restoring.current) return;
      const index = projects.findIndex((p) => location.hash === '#door-' + p.slug);
      if (index >= 0) {
        setReady(true);
        setArrival('shown');
        preview(index);
        links.current[index]?.focus({ preventScroll: true });
      } else if (location.hash === '#work' || location.hash === '#home') {
        preview(0, false);
      }
    }
    if (i < 0) selectHash();
    const repeat = (e: MouseEvent) => {
      const href = (e.target as Element).closest('a')?.getAttribute('href');
      if (href && href === location.hash) selectHash();
    };
    function leaveGallery() {
      if (restoring.current || !history.state?.doorReturn) return;
      const bounds = root.getBoundingClientRect();
      if (bounds.bottom > 0 && bounds.top < innerHeight) return;
      // Once the visitor reads elsewhere, a reload must not pull them back.
      const { doorReturn, ...rest } = history.state;
      window.history.replaceState(rest, '');
    }
    if (restore) window.addEventListener('scroll', leaveGallery, { passive: true });
    window.addEventListener('hashchange', selectHash);
    document.addEventListener('click', repeat);
    return () => {
      window.removeEventListener('scroll', leaveGallery);
      window.removeEventListener('hashchange', selectHash);
      document.removeEventListener('click', repeat);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'returning') return;
    const id = window.setTimeout(() => {
      restoring.current = false;
      setPhase('idle');
      if (document.activeElement === document.body || document.activeElement === section.current)
        links.current[current]?.focus({ preventScroll: true });
    }, 1050);
    return () => window.clearTimeout(id);
  }, [phase, current]);

  useEffect(() => {
    const root = section.current!;
    const track = root.querySelector<HTMLElement>('.gallery-track')!;
    function resetSwipe() {
      if (!drag.current) return;
      drag.current = null;
      suppressClick.current = true;
      delete track.dataset.dragging;
      track.style.removeProperty('--swipe');
    }
    window.addEventListener('resize', resetSwipe);
    document.addEventListener('visibilitychange', resetSwipe);
    const prepare = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setReady(true);
          prepare.disconnect();
        }
      },
      // The heading enters before the doors. Fetch the textures as it
      // approaches, without competing with the initial portrait download.
      { rootMargin: '0px 0px 10% 0px' },
    );
    const reveal = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setArrival((value) => (value === 'waiting' ? 'rise' : value));
          reveal.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    prepare.observe(root.querySelector('.exhibit')!);
    reveal.observe(root);
    return () => {
      window.removeEventListener('resize', resetSwipe);
      document.removeEventListener('visibilitychange', resetSwipe);
      prepare.disconnect();
      reveal.disconnect();
    };
  }, []);

  function enter(i: number) {
    if (phase !== 'idle' || destination.current) return;
    const slug = projects[i].slug;
    track({ kind: 'door', project: slug });
    const sectionTop = section.current!.getBoundingClientRect().top;
    setArrival('shown');
    const move = () => {
      journey.destination = slug;
      window.history.replaceState({ ...history.state, doorReturn: { slug, offset: -sectionTop } }, '');
      router.push('/projects/' + slug, { scroll: false });
    };
    preview(i);
    if (motionOff()) {
      move();
      return;
    }
    destination.current = move;
    router.prefetch('/projects/' + slug);
    setPhase('entering');
  }
  function keys(e: KeyboardEvent<HTMLAnchorElement>, i: number) {
    if (phase !== 'idle') {
      e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      setActive(false);
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      enter(i);
      return;
    }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = bound(i + (e.key === 'ArrowRight' ? 1 : -1));
    preview(next);
    links.current[next]?.focus({ preventScroll: true });
  }

  function start(e: PointerEvent<HTMLDivElement>) {
    if (phase !== 'idle' || !e.isPrimary || e.button !== 0) return;
    tap.current = e.pointerType !== 'mouse' || compact();
    tappedPreview.current = active ? current : -1;
    suppressClick.current = false;
    if (compact())
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, horizontal: false };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    d.dx = e.clientX - d.x;
    if (!d.horizontal) {
      if (Math.abs(d.dx) < 8) return;
      if (Math.abs(d.dx) < Math.abs(e.clientY - d.y)) {
        drag.current = null;
        return;
      }
      d.horizontal = true;
      suppressClick.current = true;
      e.currentTarget.setPointerCapture(d.id);
      e.currentTarget.dataset.dragging = 'true';
    }
    const edge = (!current && d.dx > 0) || (current === projects.length - 1 && d.dx < 0);
    e.currentTarget.style.setProperty('--swipe', d.dx * (edge ? 0.23 : 1) + 'px');
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    // A touch transfers implicit capture from a child to this surface.
    if (e.type === 'lostpointercapture' && e.target !== e.currentTarget) return;
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    delete e.currentTarget.dataset.dragging;
    e.currentTarget.style.removeProperty('--swipe');
    if (e.type === 'pointerup' && d.horizontal && Math.abs(d.dx) > 32)
      preview(bound(current - Math.sign(d.dx)), false);
  }
  return (
    <section
      id="work"
      ref={section}
      aria-labelledby="gallery-heading"
      tabIndex={-1}
      data-ready={ready}
      data-arrival={arrival}
      data-active={active}
      data-phase={phase}
      className="gallery"
    >
      {projects.map((p) => (
        <span key={p.slug} className="gallery-marker" id={'door-' + p.slug} />
      ))}
      <div className="gallery-scene">
        <div className="wall">
          <div className="room-layout">
            <h2 id="gallery-heading">
              {copy.work === 'Explore the work behind each door.' ? (
                <>
                  Explore the work <br />
                  behind each door.
                </>
              ) : (
                copy.work
              )}
            </h2>
            <p className="room-hint">
              {copy.hint}
              {repositoryActivity(site, chosen) && (
                <>
                  {' '}
                  <span>·</span> <a href={repositoryActivity(site, chosen)}>{chosen.name} activity ↗</a>
                </>
              )}
            </p>
            {projects.length > 3 && (
              <nav className="cms-door-pages" aria-label="Project groups">
                {Array.from({ length: Math.ceil(projects.length / 3) }, (_, i) => (
                  <button
                    aria-current={Math.floor(current / 3) === i}
                    key={i}
                    onClick={() => preview(i * 3, false)}
                  >
                    {i + 1}
                  </button>
                ))}
              </nav>
            )}
            <div className="exhibit">
              <div
                className="project-note"
                data-placement={
                  current % 3 === 0
                    ? 'first'
                    : current % 3 === 2 || current === projects.length - 1
                      ? 'last'
                      : 'middle'
                }
                aria-live="polite"
                aria-atomic="true"
              >
                <div key={chosen.slug}>
                  <h3>{chosen.name}</h3>
                  <p>{chosen.summary}</p>
                  <ul>
                    {chosen.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="rail-controls">
                <div>
                  {projects.map((p, i) => (
                    <button
                      key={p.slug}
                      type="button"
                      aria-label={'Preview ' + p.name}
                      aria-pressed={current === i}
                      onClick={() => preview(i, true)}
                    />
                  ))}
                </div>
                <span>Swipe or tap to preview</span>
                <Link
                  prefetch={false}
                  href={'/projects/' + chosen.slug}
                  aria-label={'Enter ' + chosen.name}
                  onNavigate={(e) => {
                    e.preventDefault();
                    enter(current);
                  }}
                >
                  Enter <span aria-hidden="true">↗</span>
                </Link>
              </div>
              <div
                className="gallery-track"
                style={{ '--pos': current } as React.CSSProperties}
                data-index={current}
                onPointerDown={start}
                onPointerMove={move}
                onPointerCancel={release}
                onLostPointerCapture={release}
                onPointerUp={release}
              >
                {projects.map((p, i) => (
                  <div
                    key={p.slug}
                    data-window={
                      projects.length > 3 &&
                      (i < Math.floor(current / 3) * 3 || i >= Math.floor(current / 3) * 3 + 3)
                        ? 'off'
                        : 'on'
                    }
                    className="door-bay"
                    data-selected={current === i}
                    data-open={current === i && active}
                  >
                    <Link
                      prefetch={false}
                      href={'/projects/' + p.slug}
                      className="door-link"
                      ref={(el) => {
                        links.current[i] = el;
                      }}
                      aria-label={p.label + ' — ' + p.name}
                      aria-description={p.summary}
                      onDragStart={(e) => e.preventDefault()}
                      onPointerEnter={(e) => {
                        if (phase === 'idle' && e.pointerType === 'mouse' && !compact()) {
                          tap.current = false;
                          preview(i);
                        }
                      }}
                      onPointerMove={(e) => {
                        if (e.pointerType !== 'mouse' || compact() || phase !== 'idle') return;
                        const hint = e.currentTarget.nextElementSibling as HTMLElement;
                        const b = e.currentTarget.getBoundingClientRect();
                        hint.style.setProperty(
                          '--pointer-x',
                          Math.max(0.24, Math.min(0.76, (e.clientX - b.left) / b.width)) * 100 + '%',
                        );
                        hint.style.setProperty(
                          '--pointer-y',
                          Math.max(0.16, Math.min(0.9, (e.clientY - b.top) / b.height)) * 100 + '%',
                        );
                      }}
                      onPointerLeave={(e) => {
                        if (phase === 'idle' && e.pointerType === 'mouse' && !compact()) setActive(false);
                      }}
                      onFocus={(e) => {
                        if (
                          phase === 'idle' &&
                          e.currentTarget.matches(':focus-visible') &&
                          !drag.current &&
                          !restoring.current
                        )
                          preview(i);
                      }}
                      onBlur={() => {
                        if (phase === 'idle' && !compact()) setActive(false);
                      }}
                      onKeyDown={(e) => keys(e, i)}
                      onClick={(e) => {
                        if (
                          e.detail &&
                          (suppressClick.current || (tap.current && tappedPreview.current !== i))
                        ) {
                          e.preventDefault();
                          if (!suppressClick.current) preview(i);
                        }
                      }}
                      onNavigate={(e) => {
                        e.preventDefault();
                        enter(i);
                      }}
                    >
                      <Door project={p} />
                    </Link>
                    <span aria-hidden="true" className="enter-hint">
                      <span>Click to enter</span>
                      <span>Tap to enter</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="gallery-floor" />
      </div>
      <a href="#home" className="to-top" aria-label="Back to top">
        ↑
      </a>
    </section>
  );
}
