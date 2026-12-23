'use client';

import { useState, useEffect, memo } from 'react';
import { ArrowUpRight, Clock3, Plus } from 'lucide-react';
import { usePortfolioAdmin } from './state';

const zone = { timeZone: 'Asia/Kolkata' };
const time = new Intl.DateTimeFormat('en-US', {
  ...zone,
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
});
const calendar = new Intl.DateTimeFormat('en-GB', {
  ...zone,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const hour = new Intl.DateTimeFormat('en-GB', { ...zone, hour: 'numeric', hourCycle: 'h23' });

// Layered cut-paper landscape. The ridgelines, reflections and silhouettes
// share a fixed coordinate system, with the sun kept in frame on narrow screens.
const Valley = memo(function Valley() {
  return (
    <svg
      viewBox="0 0 740 240"
      preserveAspectRatio="xMaxYMax slice"
      className="pa-valley"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="100%">
          <stop stopColor="var(--sky)" />
          <stop offset=".71" stopColor="var(--mist)" />
        </linearGradient>
        <linearGradient id="water" x2="0" y2="100%">
          <stop stopColor="var(--mist)" />
          <stop offset="1" stopColor="var(--lake)" />
        </linearGradient>
        <path
          id="fir"
          d="M0 0l-3 14 1-1-4 9 2-1-5 10 3-1-6 12 4-1-6 11 4-2-6 12 14-3v9h4v-9l14 3-6-12 4 2-6-11 4 1-6-12 3 1-5-10 2 1-4-9 1 1z"
        />
        <g id="grove">
          {Array.from({ length: 22 }, (_, i) => (
            <use
              href="#fir"
              key={i}
              transform={
                'translate(' + i * 8 + ' 0) scale(' + (0.21 + ((i * 31) % 17) / 36) + ') translate(0 -67)'
              }
            />
          ))}
        </g>
        <path
          id="wing"
          d="M-7 -2Q-1 -1 0 2Q3 -2 9 -3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0H740V240H0z" />
      <g fill="var(--sun)">
        <circle cx="480" cy="91" r="49" />
        {[62, 77, 94, 112, 130, 149].map((r) => (
          <circle
            key={r}
            cx="480"
            cy="91"
            r={r}
            fill="none"
            stroke="var(--sun)"
            strokeWidth=".85"
            opacity=".45"
          />
        ))}
      </g>
      <g className="pa-clouds" fill="var(--mist)" opacity=".72">
        <path d="M225 71q45 -7 72 -7t75 -4l68 5-94 2 -40 5zM477 76l88 -6 58 -2 55 3 -129 3zM330 87l118 -5 47 3zM567 42l79 -7 93 2 -101 3z" />
      </g>
      <path
        fill="var(--far)"
        d="M115 177L298 119 328 111 352 116 397 96 404 97 423 87 454 107 491 121 531 100 554 94 590 79 602 79 659 58 678 71 727 62 740 70V182H115Z"
      />
      <path
        fill="var(--ridge)"
        d="M88 177L219 135 262 125 300 134 356 118 401 124 463 147 511 131 558 123 617 95 643 100 697 74 740 52V183H88Z"
      />
      <path fill="var(--lake)" d="M0 151Q132 120 229 148L338 141L439 165 527 169 740 142V192H0Z" />
      <path fill="var(--pine)" d="M460 175Q541 155 570 136L608 126 645 103 672 108 740 81V178Z" />
      <use href="#grove" fill="var(--pine)" transform="translate(526 158) rotate(-19) scale(.42)" />
      <path d="M0 175H740V240H0Z" fill="url(#water)" />
      <g stroke="var(--sun)" strokeLinecap="round" opacity=".8">
        {[48, 30, 66, 24, 42, 59, 29, 19, 33].map((n, i) => (
          <path key={i} d={'M' + (480 - n / 2 + ((i % 3) - 1) * 6) + ' ' + (177 + i * 3) + 'h' + n} />
        ))}
      </g>
      <g fill="var(--woods)">
        <path d="M74 240V103L250 139 321 166 382 180 409 182 359 187 304 190 255 216 194 240Z" />
        <use href="#grove" transform="translate(208 129) rotate(15) scale(.75)" />
        <use href="#grove" transform="translate(305 163) rotate(13) scale(.39)" />
        <path d="M516 192L576 179 613 159 663 148 710 124 740 121V215Z" />
        <use href="#grove" transform="translate(554 189) rotate(-20) scale(.56)" />
        <use href="#grove" transform="translate(619 167) rotate(-17) scale(1.48)" />
      </g>
      <g fill="var(--near)">
        <path d="M438 240L542 228 577 222 623 206 673 191 740 173V240Z" />
        <use href="#grove" transform="translate(591 223) rotate(-11) scale(1.1)" />
        {[1.32, 2.2, 1.58, 2.68, 2.09].map((n, i) => (
          <use
            href="#fir"
            key={i}
            transform={'translate(' + (643 + 23 * i) + ' 204) scale(' + n + ') translate(0 -67)'}
          />
        ))}
        <path d="M426 202h32l-7 4h-19zM441 201v-21l-10 21z" />
        <path d="M444 201v-16l10 16z" fill="var(--mist)" />
        <path d="M427 209h29m-22 3h11" stroke="var(--woods)" />
      </g>
      <g color="var(--near)">
        <use href="#wing" x="386" y="57" />
        <use href="#wing" transform="translate(408 43) scale(.7)" />
        <use href="#wing" transform="translate(371 37) scale(.55)" />
      </g>
    </svg>
  );
});

export function Welcome({ photo }: { photo: string }) {
  const { open } = usePortfolioAdmin();
  const [now, tick] = useState<Date>();
  useEffect(() => {
    tick(new Date());
    const timer = setInterval(() => tick(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const h = now ? Number(hour.format(now)) : 0;
  return (
    <section className="pa-welcome">
      <Valley />
      <div className="pa-greeting">
        <div className="s-row">
          <img className="pa-face" src={photo} alt="" />
          <div className="pa-date">
            {now && calendar.format(now)}
            <span>
              <Clock3 />
              {now && time.format(now)} IST
            </span>
          </div>
        </div>
        <h1>
          {now ? 'Good ' + (h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening') : 'Welcome'}, Sanskar.
        </h1>
        <div className="s-row">
          <button className="s-btn s-solid" onClick={() => open({ kind: 'new' })}>
            <Plus />
            New draft
          </button>
          <a className="s-btn" href="/" target="_blank" rel="noopener noreferrer">
            View website <ArrowUpRight />
          </a>
        </div>
      </div>
    </section>
  );
}
