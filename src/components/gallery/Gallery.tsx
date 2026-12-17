'use client';

import Link from 'next/link';
import { gsap } from 'gsap';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
} from 'react';
import { projects } from '@/lib/projects';
import { Door } from './Door';
import { journey, motionOff } from './journey';
import './gallery.css';

const compact = () => matchMedia('(max-width: 760px)').matches;
const bound = (n: number) => Math.max(0, Math.min(projects.length - 1, n));
type Phase = 'idle' | 'entering' | 'returning';
type Swipe = { id: number; x: number; y: number; dx: number; horizontal: boolean };

export function Gallery() {
  const router = useRouter();
  const section = useRef<HTMLElement>(null);
  const restoring = useRef(false);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const timer = useRef(0);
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
    if (phase === 'idle' || motionOff()) return;
    const room = section.current!;
    const scene = room.querySelector<HTMLElement>('.gallery-scene')!;
    const r = room.getBoundingClientRect();
    const b = links.current[current]!.getBoundingClientRect();
    const x = compact() ? innerWidth * 0.444 + b.width * 0.22 : b.left + b.width * 0.72;
    const y = b.top + b.height * 0.54;
    const outside = { x: 0, y: 0, scale: 1 };
    const forward = phase === 'entering';
    // On return the room is being mounted from scratch. Start the camera
    // closer to the threshold so that a new layer has a bounded pixel budget.
    const inside = {
      x: innerWidth / 2 - x,
      y: innerHeight / 2 - y,
      scale: forward ? Math.min(10, Math.max(4.5, (innerWidth / b.width) * 1.15)) : 3.15,
    };
    const ctx = gsap.context(() => {
      gsap.set(scene, { transformOrigin: x - r.x + 'px ' + (y - r.y) + 'px', force3D: true });
      if (!forward) gsap.set(scene, { ...outside, opacity: 0.001 });
      const transition = gsap.timeline();
      transition.fromTo(
        scene,
        forward ? outside : inside,
        {
          ...(forward ? inside : outside),
          duration: forward ? 0.97 : 0.76,
          ease: forward ? 'power2.inOut' : 'power2.out',
          immediateRender: forward,
          force3D: true,
        },
        forward ? 0.7 : 0.08,
      );
      transition.fromTo(
        scene,
        { opacity: forward ? 1 : 0 },
        {
          opacity: forward ? 0 : 1,
          duration: forward ? 0.23 : 0.26,
          ease: 'sine.inOut',
          immediateRender: forward,
        },
        forward ? 1.44 : 0.08,
      );
    }, room);
    return () => ctx.revert();
  }, [phase, current]);

  useLayoutEffect(() => {
    const root = section.current!;
    const restore =
      history.state?.doorReturn ??
      (journey.returnSlug ? { slug: journey.returnSlug, offset: 0 } : undefined);
    const i = projects.findIndex((p) => p.slug === restore?.slug);
    if (i >= 0) {
      const { doorReturn, ...previous } = history.state || {};
      restoring.current = true;
      // Wait for the mount to finish before consuming the history entry.
      queueMicrotask(() => {
        if (doorReturn && history.state?.doorReturn) window.history.replaceState(previous, '');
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
    window.addEventListener('hashchange', selectHash);
    document.addEventListener('click', repeat);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener('hashchange', selectHash);
      document.removeEventListener('click', repeat);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'returning') return;
    const id = window.setTimeout(() => {
      restoring.current = false;
      setPhase('idle');
      if (document.activeElement === document.body)
        links.current[current]?.focus({ preventScroll: true });
    }, 1050);
    return () => window.clearTimeout(id);
  }, [phase, current]);

  useEffect(() => {
    const root = section.current!;
    const prepare = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setReady(true);
          prepare.disconnect();
        }
      },
      { rootMargin: '240px' },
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
    prepare.observe(root);
    reveal.observe(root);
    return () => {
      prepare.disconnect();
      reveal.disconnect();
    };
  }, []);

  function enter(i: number) {
    if (phase !== 'idle') return;
    const slug = projects[i].slug;
    const sectionTop = section.current!.getBoundingClientRect().top;
    setArrival('shown');
    const move = () => {
      journey.destination = slug;
      window.history.replaceState(
        { ...history.state, doorReturn: { slug, offset: -sectionTop } },
        '',
      );
      router.push('/projects/' + slug, { scroll: false });
    };
    preview(i);
    if (motionOff()) {
      move();
      return;
    }
    setPhase('entering');
    timer.current = window.setTimeout(move, 1670);
  }
  function keys(e: KeyboardEvent<HTMLAnchorElement>, i: number) {
    if (phase !== 'idle') return;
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
              Explore the work <br />
              behind each door.
            </h2>
            <p className="room-hint">
              Hover or focus to preview <span>·</span> Click to enter
            </p>
            <div className="exhibit">
              <div
                className="project-note"
                data-placement={
                  current === 0 ? 'first' : current === projects.length - 1 ? 'last' : 'middle'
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
                    className="door-bay"
                    data-selected={current === i}
                    data-open={current === i && active}
                  >
                    <Link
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
                        if (e.pointerType !== 'mouse' || compact()) return;
                        const b = e.currentTarget.getBoundingClientRect();
                        e.currentTarget.style.setProperty(
                          '--pointer-x',
                          Math.max(0.24, Math.min(0.76, (e.clientX - b.left) / b.width)) * 100 +
                            '%',
                        );
                        e.currentTarget.style.setProperty(
                          '--pointer-y',
                          Math.max(0.16, Math.min(0.9, (e.clientY - b.top) / b.height)) * 100 + '%',
                        );
                      }}
                      onPointerLeave={(e) => {
                        if (phase === 'idle' && e.pointerType === 'mouse' && !compact())
                          setActive(false);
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
                      <span aria-hidden="true" className="enter-hint">
                        <span>Click to enter</span>
                        <span>Tap to enter</span>
                      </span>
                    </Link>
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
