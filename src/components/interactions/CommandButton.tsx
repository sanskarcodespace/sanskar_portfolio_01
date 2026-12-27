'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  Search,
  ArrowUpRight,
  ArrowRight,
  Download,
  SunMoon,
  Layers,
  Mail,
  MessageCircle,
  CodeXml,
  BookOpen,
  FileBadge,
  BriefcaseBusiness,
  Compass,
  CornerDownLeft,
  Command,
  X,
} from 'lucide-react';
import { useSite, useProfile } from '@/lib/cms/context';
import { commands, type Entry } from '@/lib/commands';
import { useHire } from '../contact/EnquiryProvider';
import { index, loadMemory, matches, ordered, record, forget } from './search';
import './commands.css';

const icons: Record<string, typeof Search> = {
  resume: Download,
  theme: SunMoon,
  ability: Layers,
  hire: BriefcaseBusiness,
  ask: MessageCircle,
  email: Mail,
  github: CodeXml,
  linkedin: ArrowUpRight,
  Skill: CodeXml,
  Project: Layers,
  Experience: BriefcaseBusiness,
  Article: BookOpen,
  Certificate: FileBadge,
  Achievement: FileBadge,
  Repository: CodeXml,
  Navigate: Compass,
};
export function CommandButton() {
  const site = useSite();
  return site.theme[0].commands === '1' ? <Launcher /> : null;
}
function Launcher() {
  const trigger = useRef<HTMLButtonElement>(null),
    opener = useRef<HTMLElement | null>(null);
  const [open, toggle] = useState(false);
  const [shortcut, setShortcut] = useState('⌘ K');
  function show() {
    if (document.querySelector('dialog[open]')) return;
    const focused = document.activeElement;
    opener.current =
      focused instanceof HTMLElement && focused !== document.body ? focused : trigger.current;
    toggle(true);
  }
  useEffect(() => {
    if (!/Mac|iPad|iPhone/.test(navigator.platform)) setShortcut('Ctrl K');
    function key(e: globalThis.KeyboardEvent) {
      if (
        e.key.toLowerCase() !== 'k' ||
        !(e.metaKey || e.ctrlKey) ||
        e.altKey ||
        e.shiftKey ||
        e.isComposing ||
        e.defaultPrevented
      )
        return;
      if (document.querySelector('dialog[open]:not(.command-sheet)')) return;
      e.preventDefault();
      if (e.repeat) return;
      if (!open) show();
      else document.querySelector<HTMLDialogElement>('.command-sheet[open]')?.close();
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open]);
  return (
    <>
      <button
        ref={trigger}
        className="command-trigger chip"
        aria-label="Search portfolio"
        aria-keyshortcuts="Meta+K Control+K"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={show}
        title={'Search portfolio · ' + shortcut}
      >
        <Search size={17} strokeWidth={1.8} aria-hidden />
        <kbd>{shortcut}</kbd>
      </button>
      {open && (
        <Palette
          done={() => {
            toggle(false);
            const target = opener.current?.getClientRects().length ? opener.current : trigger.current;
            if (!document.querySelector('dialog[open]')) target?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
}
function Palette({ done }: { done: () => void }) {
  const site = useSite(),
    profile = useProfile(),
    hire = useHire();
  const ref = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLInputElement>(null),
    list = useRef<HTMLDivElement>(null);
  const [items, update] = useState(() => commands(site));
  const [query, setQuery] = useState(''),
    [pos, setPos] = useState(0);
  const [memory, remember] = useState(loadMemory),
    [notice, say] = useState(''),
    [waiting, wait] = useState(true);
  const [fallback, manual] = useState(false);
  const documents = useMemo(() => index(items), [items]);
  const rows = useMemo(
    () => (query.trim() ? matches(documents, query) : ordered(items, memory)),
    [items, documents, memory, query],
  );
  const active = Math.min(pos, rows.length - 1);
  const selected = rows[active];
  const preview = location.pathname === '/website-preview';
  const pointer = useRef(false);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    input.current?.focus({ preventScroll: true });
    function close() {
      dialog.close();
    }
    window.addEventListener('popstate', close);
    window.addEventListener('pagehide', close);
    const viewport = window.visualViewport;
    function fit() {
      if (!viewport) return;
      dialog.style.setProperty('--room', viewport.height + 'px');
      dialog.style.setProperty('--offset', viewport.offsetTop + 'px');
    }
    fit();
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    return () => {
      window.removeEventListener('popstate', close);
      window.removeEventListener('pagehide', close);
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
    };
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    const timer = setTimeout(
      () =>
        void fetch('/api/commands', {
          cache: 'no-store',
          headers: { 'X-Site-Version': site.ai[0].version || '' },
          signal: abort.signal,
        })
          .then(async (r) => {
            if (!r.ok) throw Error();
            const { base, extra, disabled } = await r.json();
            if (abort.signal.aborted) return;
            if (disabled) {
              if (!preview) ref.current?.close();
              return;
            }
            update([...(preview || !base ? commands(site) : base), ...extra]);
          })
          .catch(() => {
            if (!abort.signal.aborted) say('Showing this page’s saved shortcuts.');
          })
          .finally(() => {
            if (!abort.signal.aborted) wait(false);
          }),
      90,
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [site, preview]);
  useLayoutEffect(() => {
    if (!pointer.current)
      list.current
        ?.querySelector('[aria-selected=true]')
        ?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [active, query, items]);
  function change(s: string) {
    pointer.current = false;
    setQuery(s);
    setPos(0);
    manual(false);
    say('');
    if (list.current) list.current.scrollTop = 0;
  }
  function execute(row: Entry) {
    if (!preview) record(items.find((item) => item.id === row.id) || row, query);
    if (row.id === 'email') {
      void (async () => {
        try {
          await navigator.clipboard.writeText(profile.email.slice(7));
          say('Email copied');
          remember(loadMemory());
        } catch {
          manual(true);
          say('Select and copy the email below.');
        }
      })();
      return;
    }
    const dialog = ref.current!;
    dialog.close();
    if (row.href) {
      if (row.id === 'resume' || /^https:/.test(row.href)) {
        const a = document.createElement('a');
        a.href = row.href;
        if (row.id === 'resume') a.download = profile.filename;
        else {
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
        }
        document.body.append(a);
        a.click();
        a.remove();
      } else if (row.href.startsWith('/') || row.href.startsWith('#')) {
        const url = new URL(row.href, location.href);
        if (url.origin !== location.origin) return;
        if (url.pathname === location.pathname && url.hash === location.hash && url.hash) {
          window.dispatchEvent(new Event('portfolio-target'));
          document
            .getElementById(decodeURIComponent(url.hash.slice(1)))
            ?.scrollIntoView({ block: 'start' });
        } else location.assign(url.href);
      }
    } else if (row.id === 'ability') {
      const opener = document.querySelector<HTMLButtonElement>('.portrait .ability');
      if (opener) {
        opener.scrollIntoView({ block: 'center', behavior: 'instant' });
        opener.click();
      } else location.assign('/#ability-card');
    } else if (row.id === 'theme') document.querySelector<HTMLButtonElement>('.handle')?.click();
    else if (row.id === 'hire') hire(false);
    else if (row.id === 'ask') document.querySelector<HTMLButtonElement>('.ask-launch')?.click();
  }
  function keys(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat && selected) execute(selected);
      return;
    }
    if (!rows.length) return;
    const move: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 };
    if (!Object.hasOwn(move, e.key)) return;
    e.preventDefault();
    pointer.current = false;
    setPos((active + (move[e.key] % rows.length) + rows.length) % rows.length);
  }
  return (
    <dialog
      className="command-sheet"
      aria-label="Search portfolio and actions"
      ref={ref}
      onClose={done}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      <div className="command-body">
        <div className="command-line">
          <Search aria-hidden size={23} strokeWidth={1.7} />
          <input
            ref={input}
            role="combobox"
            type="text"
            aria-label="Search portfolio and actions"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls="command-results"
            aria-activedescendant={selected ? 'command-' + active : undefined}
            placeholder="Search my work or run an action…"
            value={query}
            maxLength={92}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(e) => change(e.target.value)}
            onKeyDown={keys}
          />
          <button type="button" aria-label="Close search" onClick={() => ref.current?.close()}>
            <kbd>Esc</kbd>
            <X size={19} />
          </button>
        </div>
        <div
          className="command-results"
          id="command-results"
          role="listbox"
          aria-label="Results"
          ref={list}
        >
          {rows.map((row, i) => {
            const Icon = icons[row.id] || icons[row.group] || ArrowRight;
            const group = !query.trim() && rows[i - 1]?.group !== row.group;
            return (
              <div role="presentation" key={row.group + row.id}>
                {group && (
                  <p className="command-group" aria-hidden>
                    {row.group === 'Quick action' ? 'Quick actions' : row.group}
                  </p>
                )}
                <div
                  role="option"
                  id={'command-' + i}
                  aria-selected={i === active}
                  onPointerMove={(e) => {
                    if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) {
                      pointer.current = true;
                      setPos(i);
                    }
                  }}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execute(row)}
                >
                  <span className="command-mark">
                    <Icon size={17} strokeWidth={1.65} />
                  </span>
                  <span className="command-name">
                    {row.title}
                    {row.hint && <small>{row.hint}</small>}
                  </span>
                  {query.trim() && <small className="command-type">{row.group}</small>}
                  <CornerDownLeft className="command-return" size={16} aria-hidden />
                </div>
              </div>
            );
          })}
          {!selected && (
            <p className="command-empty">
              {waiting ? 'Searching…' : 'No matches. Try a project, skill or action.'}
            </p>
          )}
        </div>
        <div className="command-foot">
          <span role="status">
            {notice || (
              <>
                <span className="sr-only">{rows.length} results </span>
                <span aria-hidden className="command-keys">
                  ↑ ↓ Navigate　↵ Select
                </span>
                <span aria-hidden className="command-touch">
                  Tap to select
                </span>
              </>
            )}
          </span>
          {(memory.recent.length > 0 || Object.keys(memory.counts).length > 0) && (
            <button
              onClick={() => {
                forget();
                remember({ recent: [], counts: {} });
                change('');
                input.current?.focus();
              }}
            >
              Clear history
            </button>
          )}
          <Command size={15} aria-hidden />
        </div>
        {fallback && (
          <input
            className="command-copy"
            readOnly
            value={profile.email.slice(7)}
            aria-label="Professional email"
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
    </dialog>
  );
}
