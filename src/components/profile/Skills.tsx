'use client';
import { useCommandTarget, focusResult } from '../interactions/useCommandTarget';
import { useState, useLayoutEffect, useRef } from 'react';
import {
  Atom,
  Braces,
  Database,
  GitBranch,
  Cloud,
  Workflow,
  CodeXml,
  Terminal,
  Layers,
  Server,
  BrainCircuit,
  RotateCw,
  ArrowUpRight,
  ChevronDown,
} from 'lucide-react';
import { media, repositoryActivity, type Row } from '@/lib/cms/model';
import { useSite } from '@/lib/cms/context';
import { level, tilt, reduced } from './Motion';

const marks: Record<string, typeof Atom> = {
  Frontend: Layers,
  Backend: Server,
  Automation: Workflow,
  Databases: Database,
  Programming: Braces,
  'Developer tools': Terminal,
  Cloud,
  AI: BrainCircuit,
  Quantum: Atom,
};
function Mark({ name, icon, category }: { name: string; icon: string; category: string }) {
  if (icon) return <img src={icon + '?w=240'} width={65} height={65} loading="lazy" alt="" />;
  if (name === 'Python')
    return (
      <svg viewBox="0 0 60 60" fill="currentColor">
        {[0, 180].map((d) => (
          <path
            key={d}
            transform={'rotate(' + d + ' 30 30)'}
            fillRule="evenodd"
            d="M17 16V9Q17 2 30 2T43 9V23Q43 29 37 29H23Q15 29 15 37V43H9Q2 43 2 30T9 18H28V16ZM23 7a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5"
          />
        ))}
      </svg>
    );
  if (name === 'Gemini')
    return (
      <svg viewBox="0 0 64 64">
        <path fill="currentColor" d="M32 0Q35 29 64 32Q35 35 32 64Q29 35 0 32Q29 29 32 0" />
      </svg>
    );
  if (name === 'Node.js')
    return (
      <svg viewBox="0 0 64 64" stroke="currentColor" strokeWidth="3" fill="none">
        <path d="M32 2 58 17V47L32 62 6 47V17Z" />
        <path d="M23 45V19L41 45V19" />
      </svg>
    );
  if (name === 'React')
    return (
      <svg viewBox="-22 -20 44 40" fill="none" stroke="currentColor" strokeWidth="1.8">
        {[0, 60, 120].map((d) => (
          <ellipse key={d} rx="20" ry="7.8" transform={'rotate(' + d + ')'} />
        ))}
        <circle r="3.5" fill="currentColor" />
      </svg>
    );
  if (name === 'TypeScript' || name === 'JavaScript')
    return <span className="tech-type">{name === 'TypeScript' ? 'TS' : 'JS'}</span>;
  if (name === 'Vercel')
    return (
      <svg viewBox="0 0 64 64">
        <path fill="currentColor" d="M32 5 63 58H1Z" />
      </svg>
    );
  if (name === 'Tailwind CSS')
    return (
      <svg viewBox="0 0 54 38" fill="currentColor">
        <path d="M0 30q5-18 23-10c6 4 10 9 18 2q-5 17-22 10Q8 24 0 30M13 15Q18-2 35 5c6 4 10 9 19 2q-6 17-22 10Q21 9 13 15" />
      </svg>
    );
  if (name === 'Next.js') return <span className="tech-next">N</span>;
  const Icon = /git/i.test(name)
    ? GitBranch
    : /SQL|prisma|supabase/i.test(name)
      ? Database
      : /node|express|REST/i.test(name)
        ? Server
        : marks[category] || CodeXml;
  return <Icon strokeWidth={1.4} />;
}
const split = (r: Row) =>
  r.items
    .split(/[,\n]/)
    .map((t) => t.trim())
    .filter(Boolean);
export function Skills() {
  const site = useSite(),
    root = useRef<HTMLDivElement>(null),
    positions = useRef(new Map<string, DOMRect>());
  const detail = useRef<HTMLDialogElement>(null);
  const [filter, choose] = useState(''),
    [opened, flip] = useState(''),
    [all, expand] = useState(false);
  const categories = [...new Set(site.skills.map((r) => r.category || r.name))];
  const cards = new Map<string, Row>();
  // Keep the original category order, interleaving tools on the unfiltered desk.
  const groups = site.skills
    .filter((r) => !filter || (r.category || r.name) === filter)
    .map((r) => ({ r, items: split(r).length ? split(r) : [r.name] }));
  for (let i = 0; i < Math.max(0, ...groups.map((g) => g.items.length)); i++) {
    for (const { r, items } of groups) if (items[i] && !cards.has(items[i])) cards.set(items[i], r);
  }
  useCommandTarget('skill-', (name) => {
    if (!site.skills.some((r) => (split(r).length ? split(r) : [r.name]).includes(name))) return;
    choose('');
    expand(true);
    flip(name);
    requestAnimationFrame(() =>
      focusResult(
        root.current?.querySelector<HTMLButtonElement>('[data-open=true] .more-context') || null,
      ),
    );
  });
  const current = cards.get(opened);
  const list = Array.from(cards).slice(0, all || filter ? undefined : 8);
  function turn(el: HTMLElement, name: string) {
    const card = el.closest('article');
    flip(name);
    requestAnimationFrame(() =>
      card
        ?.querySelector<HTMLButtonElement>(name ? '.tech-back button' : '.tech-face')
        ?.focus({ preventScroll: true }),
    );
  }
  function arrange(next: string, more = false) {
    positions.current.clear();
    if (!reduced())
      root.current
        ?.querySelectorAll<HTMLElement>('article')
        .forEach((el) => positions.current.set(el.dataset.tech!, el.getBoundingClientRect()));
    flip('');
    choose(next);
    expand(more);
  }
  useLayoutEffect(() => {
    if (!positions.current.size) return;
    root.current?.querySelectorAll<HTMLElement>('article').forEach((el) => {
      const before = positions.current.get(el.dataset.tech!),
        after = el.getBoundingClientRect();
      el.animate(
        [
          before
            ? {
                transform:
                  'translate(' + (before.left - after.left) + 'px,' + (before.top - after.top) + 'px)',
              }
            : { opacity: 0, transform: 'translateY(12px) scale(.94)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 410, easing: 'cubic-bezier(.22,.8,.2,1)' },
      );
    });
    positions.current.clear();
  }, [filter, all]);
  if (!cards.size) return null;
  return (
    <section id="skills" className="workbench">
      <p className="folio-kicker">Skills &amp; tools</p>
      <h2>{site.bioPage[0].skillsTitle || 'Skills'}</h2>
      <div className="folio-filters" role="group" aria-label="Filter skills">
        {['', ...categories].map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => filter !== f && arrange(f)}>
            {f || 'All'}
          </button>
        ))}
      </div>
      <p className="bench-hint" aria-live="polite">
        {list.length} of {cards.size} tools · Select a card to turn it over.
      </p>
      <div className="tech-grid" ref={root}>
        {list.map(([name, r], i) => {
          const open = opened === name,
            category = r.category || r.name;
          const project = site.projects.find((p) => p.id === r.project);
          const source = r.source || project?.github || site.contact[0].github;
          const details = r.description || r.proof || r.name;
          return (
            <article
              key={name}
              data-tech={name}
              data-open={open}
              onPointerMove={tilt}
              onPointerLeave={level}
              onKeyDown={(e) => {
                if (open && e.key === 'Escape') {
                  turn(e.currentTarget, '');
                }
              }}
            >
              <div className="tech-tilt">
                <div className="tech-inner">
                  <button
                    className="tech-face"
                    aria-label={'Explore ' + name}
                    aria-expanded={open}
                    onClick={(e) => turn(e.currentTarget, name)}
                    inert={open}
                  >
                    <span className="tech-id">
                      {category}
                      <span>{String(i + 1).padStart(2, '0')}</span>
                    </span>
                    <span className="tech-mark">
                      <Mark name={name} category={category} icon={media(site, r.icon)} />
                    </span>
                    <strong>
                      {name}
                      <RotateCw size={16} />
                    </strong>
                  </button>
                  <div className="tech-face tech-back" inert={!open}>
                    <button aria-label={'Close ' + name} onClick={(e) => turn(e.currentTarget, '')}>
                      {name} <RotateCw size={16} />
                    </button>
                    <p>{details}</p>
                    <button
                      className="more-context"
                      aria-haspopup="dialog"
                      onClick={() => detail.current?.showModal()}
                    >
                      View details ↗
                    </button>
                    <div>
                      {project && (
                        <a href={'/projects/' + project.slug}>
                          {project.name} <ArrowUpRight size={13} />
                        </a>
                      )}
                      {source && (
                        <a href={source} target="_blank" rel="noreferrer">
                          {r.source ? 'Source' : 'GitHub'} ↗
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {!filter && cards.size > 8 && (
        <button
          className="folio-link bench-more"
          aria-expanded={all}
          onClick={() => {
            arrange('', !all);
            if (all) document.getElementById('skills')?.scrollIntoView();
          }}
        >
          {all ? 'Show fewer' : 'Explore all ' + cards.size + ' tools'}
          <ChevronDown size={16} />
        </button>
      )}
      <dialog className="tech-detail" ref={detail} aria-label={opened + ' details'}>
        {current && (
          <>
            <header>
              <span className="folio-kicker">{current.category || current.name}</span>
              <button onClick={() => detail.current?.close()} aria-label="Close details">
                ×
              </button>
            </header>
            <h3>{opened}</h3>
            <p>{current.description || current.proof}</p>
            <h4>{current.name}</h4>
            <p>{split(current).join(' · ')}</p>
            {site.projects
              .filter((p) => p.id === current.project)
              .map((p) => (
                <div className="folio-actions" key={p.id}>
                  <a className="folio-link" href={'/projects/' + p.slug}>
                    {p.name} ↗
                  </a>
                  {repositoryActivity(site, p) && (
                    <a className="folio-link" href={repositoryActivity(site, p)}>
                      Repository activity →
                    </a>
                  )}
                  {p.github && (
                    <a className="folio-link" href={p.github} target="_blank" rel="noreferrer">
                      GitHub ↗
                    </a>
                  )}
                </div>
              ))}
            {current.source && (
              <a className="folio-link" href={current.source} rel="noreferrer" target="_blank">
                Supporting link ↗
              </a>
            )}
          </>
        )}
      </dialog>
    </section>
  );
}
