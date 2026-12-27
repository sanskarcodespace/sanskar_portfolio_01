'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';
import { useSite, useProfile } from '@/lib/cms/context';
import { timeline, media } from '@/lib/cms/model';

import './story.css';

const two = (n: number) => String(n).padStart(2, '0');

function Year({ year }: { year: number }) {
  return (
    <div className="story-year" aria-hidden="true">
      {String(year)
        .split('')
        .map((digit, i) => (
          <span className="digit-window" key={i}>
            <span className="digit-reel" style={{ transform: 'translateY(-' + digit + '0%)' }}>
              {Array.from({ length: 10 }, (_, n) => (
                <span key={n}>{n}</span>
              ))}
            </span>
          </span>
        ))}
    </div>
  );
}

function Dial() {
  return (
    <svg
      className="story-dial"
      viewBox="-320 -320 640 640"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
    >
      {[74, 106, 147, 196, 256, 310].map((r, index) => (
        <g key={r} opacity={0.45 + 0.08 * index}>
          <circle r={r} strokeWidth=".55" />
          <circle r={r - 3} strokeWidth="6" pathLength="360" strokeDasharray=".12 2.88" />
          <circle r={r - 9} strokeWidth="18" pathLength="360" strokeDasharray=".25 29.75" />
        </g>
      ))}
      <path
        d="M-224 -214L-183 -175M183 175L224 214M0 -310V-283M0 283V310M-310 0H-282M282 0H310"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function Story() {
  const section = useRef<HTMLElement>(null);
  const site = useSite(),
    profile = useProfile(),
    chapters = timeline(site);
  const [active, setActive] = useState(0);
  const chapter = chapters[active];

  useLayoutEffect(() => {
    const root = section.current!;
    const entries = Array.from(root.querySelectorAll<HTMLElement>('.chapter'));
    const track = root.querySelector<HTMLElement>('.story-track')!;
    const list = root.querySelector<HTMLElement>('.chapters')!;
    const guide = root.querySelector<HTMLElement>('.story-guide')!;
    const meter = root.querySelector<HTMLElement>('.story-meter')!;
    const dial = root.querySelector<SVGElement>('.story-dial')!;
    const arrow = root.querySelector<HTMLElement>('.story-top')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let current = -1;

    // The list flows normally. Measure the real text positions after wrapping and font changes.
    function measure() {
      frame = 0;
      const bounds = root.getBoundingClientRect();
      const middle = innerHeight / 2;
      if (bounds.top > innerHeight || bounds.bottom < 0) {
        root.toggleAttribute('data-reading', bounds.top <= middle);
        return;
      }
      const boxes = entries.map((entry) => entry.getBoundingClientRect());
      const lineTop = list.getBoundingClientRect().top;
      const firstDate = entries[0].firstElementChild!.getBoundingClientRect();
      const lastTitle = entries[entries.length - 1].querySelector('h3')!.getBoundingClientRect();
      const start = firstDate.top + firstDate.height / 2;
      const end = lastTitle.top + lastTitle.height / 2;
      const cursor = Math.max(start, Math.min(middle, end));
      const fraction = (cursor - start) / (end - start);
      let nearest = 0;
      let best = Infinity;
      boxes.forEach((rect, i) => {
        const distance = Math.abs(rect.top + rect.height * 0.36 - middle);
        if (distance < best) {
          best = distance;
          nearest = i;
        }
      });
      if (bounds.bottom <= innerHeight + 1) nearest = entries.length - 1;
      if (nearest !== current) {
        current = nearest;
        setActive(nearest);
      }
      // Read layout first, then update just the moving parts. An inherited
      // progress variable on the entire track also invalidated all the text.
      root.toggleAttribute('data-reading', bounds.top <= middle);
      const turn =
        reduced.matches || document.documentElement.dataset.motion === 'Reduced'
          ? '0deg'
          : -fraction * 90 + 'deg';
      guide.style.setProperty('--track-start', start - lineTop + 'px');
      guide.style.setProperty('--track-height', end - start + 'px');
      guide.style.setProperty('--position', cursor - start + 'px');
      guide.style.setProperty('--progress', String(fraction));
      meter.style.setProperty('--progress', String(fraction));
      for (const part of [dial, meter, arrow]) part.style.setProperty('--turn', turn);
      if (!root.dataset.started && bounds.top < innerHeight * (innerWidth <= 760 ? 0.91 : 0.72))
        root.dataset.started = 'true';
      boxes.forEach((rect, i) => {
        if (!entries[i].dataset.seen && rect.top < innerHeight - 20) entries[i].dataset.seen = 'true';
      });
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }

    let restoration = 0;
    const offset = history.state?.storyOffset;
    if (typeof offset === 'number') {
      // The browser can follow #story after the router remounts this section.
      // Restore the reading position after that history traversal, before paint.
      restoration = requestAnimationFrame(() => {
        const { storyOffset, ...rest } = history.state;
        if (storyOffset !== offset) return;
        history.replaceState(rest, '');
        window.scrollTo({
          top: window.scrollY + root.getBoundingClientRect().top + offset,
          behavior: 'instant',
        });
        measure();
      });
    }
    measure();
    const resize = new ResizeObserver(schedule);
    resize.observe(track);
    resize.observe(list);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    reduced.addEventListener('change', schedule);
    return () => {
      cancelAnimationFrame(restoration);
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      reduced.removeEventListener('change', schedule);
    };
  }, []);

  function remember() {
    history.replaceState(
      { ...history.state, storyOffset: -section.current!.getBoundingClientRect().top },
      '',
    );
  }
  return (
    <section ref={section} className="story" id="story" tabIndex={-1} aria-labelledby="story-title">
      <div className="story-track" data-tone={chapter.kind}>
        <div className="story-light" aria-hidden="true" />
        <div className="frame story-columns">
          <div className="story-clock">
            <Dial />
            <div className="clock-face">
              <p className="story-label">My Story</p>
              <h2 id="story-title">{site.headings[0].story}</h2>
              <Year year={chapter.year} />
              <div aria-hidden="true">
                <p className="story-date clock-date">
                  <span key={active}>{chapter.date}</span>
                </p>
                <div className="story-meter">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 6v5h5M3 11a9 9 0 1 1 2 7M12 7v5l4 2" />
                  </svg>
                  <span key={active}>{two(active + 1)}</span>
                  <span>/ {two(chapters.length)}</span>
                  <i />
                </div>
              </div>
            </div>
          </div>
          <div className="chapters">
            <div className="story-guide" aria-hidden="true">
              <i />
            </div>
            <ol>
              {chapters.map((item, i) => (
                <li
                  className="chapter"
                  id={item.id === 'quantum-research' ? 'quantum-research' : 'experience-' + item.id}
                  tabIndex={-1}
                  key={item.id}
                  aria-current={i === active ? 'step' : undefined}
                  data-kind={item.kind}
                >
                  <p className="story-date">{item.date}</p>
                  <h3>{item.title}</h3>
                  <p className="chapter-org">
                    {item.logo && <img width={36} alt="" src={media(site, item.logo) + '?w=240'} />}
                    {[item.organisation, item.location].filter(Boolean).join(' · ')}
                  </p>
                  {item.url && <a href={item.url}>Supporting link ↗</a>}
                  {item.certificate && <a href={media(site, item.certificate)}>Certificate ↗</a>}
                  <ul>
                    {item.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                  {item.project && (
                    <Link href={'/projects/' + item.project} onNavigate={remember} scroll={false}>
                      View {site.projects.find((p) => p.slug === item.project)?.name.split(' ')[0]} case
                      study <span aria-hidden="true">↗</span>
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="story-top">
          <a className="to-top" href="#home" aria-label="Back to top">
            ↑
          </a>
        </div>
      </div>
      <div className="frame story-note">
        <p>{site.about[0]?.note}</p>
        {profile.linkedin && (
          <a href={profile.linkedin} target="_blank" rel="noreferrer">
            LinkedIn <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
    </section>
  );
}
