'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState, useRef } from 'react';
import {
  Home,
  IdCard,
  PanelsTopLeft,
  GraduationCap,
  CodeXml,
  GitBranch,
  Award,
  BriefcaseBusiness,
  MessagesSquare,
  Mail,
  PanelBottom,
  FileText,
  Palette as Colours,
  Brain,
  Globe,
  DatabaseBackup,
  History,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Search,
  ChevronDown,
  UserRound,
  Command,
  ChevronRight,
  FilePenLine,
  Files,
  FolderOpen,
  Images,
  LayoutDashboard,
  ChartNoAxesCombined,
  Workflow,
  Telescope,
  LogOut,
  Menu,
  Moon,
  PanelLeft,
  Plus,
  Settings,
  Sun,
  Upload,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { type Screen, type AdminData, imagePath } from '@/lib/portfolio-admin/types';
import { active, Brand, Modal, send } from './client';
import { Workspace, type Panel } from './state';
import { Welcome } from './Welcome';
import { Overview, Articles, Categories, Library } from './Collections';
import { Editor, Preferences } from './Editor';

const WebsiteEditor = dynamic(() => import('./site/WebsiteEditor'), {
  loading: () => (
    <div className="cms-skeleton" role="status">
      Loading content…
    </div>
  ),
});
const Intelligence = dynamic(() => import('./intelligence/Intelligence'));
const Automation = dynamic(() => import('./automation-ui/Automation'));
const AnalyticsDashboard = dynamic(() => import('./insights/AnalyticsDashboard'));

const nav: Record<Screen, [string, LucideIcon]> = {
  dashboard: ['Overview', LayoutDashboard],
  analytics: ['Analytics', ChartNoAxesCombined],
  automation: ['Automation', Workflow],
  seo: ['SEO Intelligence', Telescope],
  homepage: ['Homepage', Home],
  about: ['About Me', IdCard],
  github: ['GitHub activity', GitBranch],
  projects: ['Projects', PanelsTopLeft],
  experience: ['Experience and Education', GraduationCap],
  skills: ['Skills', CodeXml],
  certificates: ['Certificates and Achievements', Award],
  services: ['Services', BriefcaseBusiness],
  testimonials: ['Testimonials', MessagesSquare],
  contact: ['Contact Information', Mail],
  navigation: ['Navigation and Footer', PanelBottom],
  resume: ['Resume Manager', FileText],
  appearance: ['Website Appearance', Colours],
  knowledge: ['AI Knowledge Base', Brain],
  'seo-settings': ['SEO Settings', Globe],
  backup: ['Backup and Restore', DatabaseBackup],
  history: ['Activity History', History],
  articles: ['Articles', Files],
  drafts: ['Drafts', FilePenLine],
  categories: ['Categories and Tags', FolderOpen],
  media: ['Media Library', Images],
  settings: ['General Settings', Settings],
};
const navigationGroups: [string, Screen[]][] = [
  ['Workspace', ['dashboard', 'analytics', 'automation', 'seo']],
  [
    'Website management',
    [
      'homepage',
      'about',
      'github',
      'projects',
      'experience',
      'skills',
      'certificates',
      'services',
      'testimonials',
      'contact',
      'navigation',
    ],
  ],
  ['Content management', ['articles', 'drafts', 'categories', 'media', 'resume']],
  ['System', ['appearance', 'knowledge', 'seo-settings', 'settings', 'backup', 'history']],
];
const descriptions: Partial<Record<Screen, string>> = {
  github: 'Sync public work and curate the repositories visitors see.',
  homepage: 'Introduce yourself and set the first impression.',
  projects: 'Arrange the doors, then edit the stories behind them.',
  experience: 'Keep your professional timeline up to date.',
  resume: 'Review a PDF before changing the download across your portfolio.',
  knowledge: 'Choose what the assistant can share with visitors.',
  backup: 'Keep a private copy or restore selected content into a draft.',
  history: 'Review previous edits and restore them without publishing.',

  dashboard: "Here's what's happening with your journal.",
  analytics: 'Understand how visitors read, explore and get in touch.',
  seo: 'Explore reader questions, plan coverage and revisit existing work.',
  automation: 'Prepare private article drafts and review every release.',
  articles: 'Browse every volume of your journal.',
  drafts: 'Pick up where you left off. Only you can see these drafts.',
  media: 'Manage journal artwork and private uploads.',
  categories: 'Organise your writing by subject and tag.',
  settings: 'Manage your journal identity, defaults and account.',
};

function paletteUrl(route: Screen) {
  return route === 'dashboard' ? '/admin' : '/admin/' + route;
}

function Palette({
  data,
  close,
  open,
}: {
  data: AdminData;
  close: () => void;
  open: (panel: Panel) => void;
}) {
  const [q, search] = useState('');
  const [index, select] = useState(0);
  const needle = q.trim().toLowerCase();
  const [entries, indexSite] = useState<{ name: string; route: Screen; id: string }[]>([]);
  useEffect(() => {
    const abort = new AbortController();
    fetch('/api/admin/site?search=1', { signal: abort.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then(indexSite)
      .catch(() => {});
    return () => abort.abort();
  }, []);
  const results = [
    ...(Object.keys(nav) as Screen[]).map((key) => ({
      name: nav[key][0],
      hint: 'Page',
      Icon: nav[key][1],
      run: () => location.assign(paletteUrl(key)),
    })),
    ...entries.map(({ name, route, id }) => ({
      name,
      hint: nav[route][0],
      Icon: nav[route][1],
      run: () => {
        close();
        location.assign(paletteUrl(route) + '#cms-' + id);
      },
    })),
    ...data.articles.map((a) => ({
      name: a.title,
      hint: a.status,
      Icon: BookOpen,
      run: () => {
        close();
        open({ kind: 'options', article: a });
      },
    })),
  ].filter((item) => (item.name + ' ' + item.hint).toLowerCase().includes(needle));
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    document.getElementById('pa-option-' + index)?.scrollIntoView({ block: 'nearest' });
  }, [index, q]);
  return (
    <Modal title="Command palette" close={close}>
      <div className="s-search">
        <Search />
        <input
          ref={input}
          type="search"
          aria-label="Search admin and content"
          placeholder="Search admin and content…"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls="pa-results"
          aria-activedescendant={results.length ? 'pa-option-' + index : undefined}
          value={q}
          onChange={(e) => {
            search(e.target.value);
            select(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Escape') {
              e.preventDefault();
              close();
            }
            if (!results.length) return;
            if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
              e.preventDefault();
              select((index + results.length + (e.key === 'ArrowDown' ? 1 : -1)) % results.length);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              results[index].run();
            }
          }}
        />
      </div>
      <div id="pa-results" role="listbox" aria-label="Results">
        {results.map(({ name, hint, Icon, run }, i) => (
          <div
            key={i}
            id={'pa-option-' + i}
            aria-selected={index === i}
            role="option"
            onPointerMove={(e) => {
              if (e.pointerType === 'mouse') select(i);
            }}
            onClick={run}
          >
            <Icon />
            <span>{name}</span>
            <small>{hint}</small>
          </div>
        ))}
      </div>
      <small role="status">
        {results.length
          ? '↑ ↓  Navigate   ·   Enter  Select   ·   Esc  Close'
          : 'No matches. Try an article title or page name.'}
      </small>
    </Modal>
  );
}

export function PortfolioAdmin({
  screen,
  data,
  expires,
}: {
  screen: Screen;
  data: AdminData;
  expires: number;
}) {
  const [collapsed, collapse] = useState(false),
    [drawer, show] = useState(false),
    [panel, set] = useState<Panel | null>(null);
  const [busy, working] = useState(false),
    [error, fail] = useState(''),
    [online, connect] = useState(true);
  const [theme, change] = useState(data.settings.appearance);
  const [loaded, ready] = useState(false);
  const [profile, dropdown] = useState(false);
  const [palette, commands] = useState(false);
  const [notice, notify] = useState('');
  const profileBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        if (!e.repeat && !panel && !busy) {
          dropdown(false);
          show(false);
          commands((v) => !v);
        }
      }
      if (e.key === 'Escape' && profile) {
        dropdown(false);
        profileBox.current?.querySelector('button')?.focus();
      }
    }
    function outside(e: Event) {
      if (!profileBox.current?.contains(e.target as Node)) dropdown(false);
    }
    document.addEventListener('keydown', shortcut);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('keydown', shortcut);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [panel, busy, profile]);
  useEffect(() => {
    try {
      const msg = sessionStorage.getItem('portfolio-admin:notice');
      if (msg) {
        sessionStorage.removeItem('portfolio-admin:notice');
        notify(msg);
      }
    } catch {}
  }, []);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => notify(''), 3500);
    return () => clearTimeout(id);
  }, [notice]);
  const icon = theme === 'dark' ? <Sun /> : <Moon />;
  useEffect(() => {
    try {
      collapse(localStorage.getItem('portfolio-admin:compact') === 'yes');
      const choice = sessionStorage.getItem('portfolio-admin:appearance');
      if (choice === 'dark' || choice === 'light') change(choice);
    } catch {}
    ready(true);
    let live = true;
    const expired = () => location.replace('/admin/login');
    const check = () => {
      if (document.hidden) return;
      if (Date.now() >= expires * 1000) {
        expired();
        return;
      }
      fetch('/api/admin', { cache: 'no-store' })
        .then((res) => {
          if (!live) return;
          if (res.status === 401) expired();
          else connect(res.ok);
        })
        .catch(() => {
          if (live) connect(false);
        });
    };
    const timer = setTimeout(expired, Math.max(0, expires * 1000 - Date.now()));
    const endSession = (event: StorageEvent) => {
      if (event.key === 'portfolio-admin:ended') check();
    };
    window.addEventListener('storage', endSession);
    window.addEventListener('online', check);
    window.addEventListener('offline', check);
    const beat = setInterval(check, 60000);
    window.addEventListener('pageshow', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      live = false;
      clearTimeout(timer);
      clearInterval(beat);
      window.removeEventListener('storage', endSession);
      window.removeEventListener('online', check);
      window.removeEventListener('offline', check);
      window.removeEventListener('pageshow', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [expires]);
  function open(value: Panel | null) {
    if (value?.kind === 'new') {
      location.assign('/admin/write/new');
      return;
    }
    if (value?.kind === 'edit' || value?.kind === 'copy' || value?.kind === 'history') {
      location.assign(
        '/admin/write/' + value.article.id + (value.kind === 'edit' ? '' : '?' + value.kind + '=1'),
      );
      return;
    }
    fail('');
    set(value);
  }
  function toggle() {
    const next = theme === 'light' ? 'dark' : 'light';
    change(next);
    try {
      sessionStorage.setItem('portfolio-admin:appearance', next);
    } catch {}
  }
  async function logout() {
    if (busy) return;
    working(true);
    fail('');
    try {
      await send({ action: 'logout' }, '/session');
      try {
        localStorage.setItem('portfolio-admin:ended', String(Date.now()));
      } catch {}
      location.replace('/admin/login');
    } catch {
      working(false);
      show(false);
      fail('Could not confirm sign out. Reconnect and try again.');
    }
  }
  async function save(payload: object) {
    if (busy) return;
    working(true);
    fail('');
    try {
      const image = payload instanceof FormData && payload.get('file');
      const maxMB = data.uploadMB ?? 8;
      if (image instanceof File && image.size > maxMB * 1024 * 1024)
        throw Error(`Choose an image up to ${maxMB} MB.`);
      await send(payload);
      if (screen === 'settings') {
        try {
          sessionStorage.removeItem('portfolio-admin:appearance');
        } catch {}
      }
      const action = 'action' in payload ? payload.action : null;
      const message =
        payload instanceof FormData
          ? 'Image saved'
          : action === 'settings'
            ? 'Preferences saved'
            : panel?.kind === 'confirm'
              ? panel.archive
                ? 'Item archived'
                : 'Item restored'
              : panel?.kind === 'new'
                ? 'Draft created'
                : 'Changes saved';
      try {
        sessionStorage.setItem('portfolio-admin:notice', message);
      } catch {}
      location.reload();
    } catch (e) {
      fail((e as Error).message);
      working(false);
    }
  }
  function link(route: Screen) {
    const [name, Icon] = nav[route];
    return (
      <a
        key={route}
        href={paletteUrl(route)}
        aria-current={screen === route ? 'page' : undefined}
        aria-label={collapsed ? name : undefined}
        title={name}
      >
        <Icon />
        <span>{name}</span>
        {route === 'drafts' && (
          <span className="s-count">{data.articles.filter((a) => a.status === 'draft').length}</span>
        )}
      </a>
    );
  }
  const photo =
    imagePath(data.media.find((m) => m.id === data.settings.photo_id && active(m))) ||
    '/hero-suit-400.webp';
  const sidebar = (
    <>
      <Brand />
      <nav aria-label="Portfolio admin navigation">
        {navigationGroups.map(([label, routes]) => (
          <details
            className="cms-nav"
            key={label}
            open={collapsed || routes.includes(screen) || label === 'Workspace'}
          >
            <summary>
              {label}
              <ChevronDown size={14} />
            </summary>
            {routes.map(link)}
          </details>
        ))}
        <div className="pa-break" />
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="View Portfolio"
          title="View Portfolio"
        >
          <BookOpen />
          <span>View Portfolio</span>
          <ArrowUpRight className="s-end" />
        </a>
        <button onClick={toggle} title="Appearance" aria-label="Appearance">
          {icon}
          <span>Appearance</span>
          <span className="pa-switch" data-dark={theme === 'dark'} />
        </button>
        <a href="/admin/settings#account" title="Account" aria-label="Account">
          <UserRound />
          <span>Account</span>
        </a>
        <button onClick={logout} disabled={busy} aria-label="Sign Out" title="Sign Out">
          <LogOut />
          <span>Sign Out</span>
        </button>
      </nav>
      <a className="s-user" href="/admin/settings#account" title="Portfolio owner">
        <img src={photo} alt="" />
        <span>
          {data.settings.author_name}
          <small>Portfolio owner</small>
        </span>
      </a>
    </>
  );
  const [label] = nav[screen];
  return (
    <Workspace.Provider value={{ data, busy, open, logout, save, error }}>
      <div
        className="portfolio-admin s-app"
        data-mode={theme}
        data-compact={collapsed}
        data-ready={loaded}
      >
        <aside className="s-side">{sidebar}</aside>
        {drawer && (
          <Modal drawer title="Navigation" close={() => show(false)}>
            <div className="s-side">{sidebar}</div>
          </Modal>
        )}
        <main>
          <header className="s-between s-top">
            <div className="s-row">
              <button
                className="s-icon s-desktop"
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={() => {
                  collapse(!collapsed);
                  try {
                    localStorage.setItem('portfolio-admin:compact', collapsed ? 'no' : 'yes');
                  } catch {}
                }}
              >
                <PanelLeft />
              </button>
              <button className="s-icon s-mobile" aria-label="Open navigation" onClick={() => show(true)}>
                <Menu />
              </button>
              <span className="s-crumb">
                Portfolio Admin <ChevronRight />
              </span>
              <b>{label}</b>
            </div>
            <div className="s-row">
              <button
                className="pa-finder s-row"
                title="Search admin and content"
                aria-keyshortcuts="Meta+K Control+K"
                onClick={() => commands(true)}
              >
                <Search />
                <span>Search admin…</span>
                <kbd aria-hidden="true">
                  <Command /> K
                </kbd>
              </button>
              <span
                data-live={online}
                className="s-connected"
                role="status"
                title={online ? 'Database connected' : 'Offline'}
              >
                {online ? <i /> : <WifiOff />}
                <span>{online ? 'Database connected' : 'Offline'}</span>
              </span>
              <button
                className="s-icon"
                aria-label={theme === 'light' ? 'Use dark mode' : 'Use light mode'}
                onClick={toggle}
              >
                {icon}
              </button>
              <div ref={profileBox} className="pa-person">
                <button
                  className="s-profile"
                  aria-expanded={profile}
                  aria-label="Profile menu"
                  onClick={() => dropdown(!profile)}
                >
                  <img className="pa-face" src={photo} alt="" />
                  <ChevronDown />
                </button>
                {profile && (
                  <div className="pa-pop s-actions s-box">
                    <b>{data.settings.author_name}</b>
                    <small>Portfolio owner</small>
                    <a href="/admin/settings#account">
                      <UserRound />
                      Account settings
                    </a>
                    <button onClick={toggle}>
                      {icon}Use {theme === 'light' ? 'dark' : 'light'} mode
                    </button>
                    <button onClick={logout} disabled={busy}>
                      <LogOut />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>
          <div className="s-content">
            {screen === 'dashboard' ? (
              <Welcome photo={photo} />
            ) : (
              <div className="s-between s-lead">
                <div>
                  <h1>{label}</h1>
                  <p>
                    {descriptions[screen] || 'Changes stay private until you publish the website draft.'}
                  </p>
                </div>
                {['articles', 'drafts', 'categories', 'media'].includes(screen) && (
                  <button
                    className="s-btn s-solid"
                    onClick={() =>
                      open({
                        kind:
                          screen === 'media' ? 'upload' : screen === 'categories' ? 'category' : 'new',
                      })
                    }
                  >
                    {screen === 'media' ? <Upload /> : <Plus />}
                    {screen === 'media'
                      ? 'Upload image'
                      : screen === 'categories'
                        ? 'New category'
                        : 'New draft'}
                  </button>
                )}
              </div>
            )}
            {!panel && error && screen !== 'settings' && <p role="alert">{error}</p>}
            {screen === 'dashboard' ? (
              <Overview />
            ) : screen === 'analytics' ? (
              <AnalyticsDashboard />
            ) : screen === 'seo' ? (
              <Intelligence />
            ) : screen === 'automation' ? (
              <Automation />
            ) : screen === 'articles' || screen === 'drafts' ? (
              <Articles drafts={screen === 'drafts'} />
            ) : screen === 'categories' ? (
              <Categories />
            ) : screen === 'media' ? (
              <>
                <WebsiteEditor screen={screen} journal={data.media} />
                <h2 className="cms-journal-label">Journal library</h2>
                <Library />
              </>
            ) : screen === 'settings' ? (
              <Preferences />
            ) : (
              <WebsiteEditor screen={screen} journal={data.media} />
            )}
          </div>
        </main>
        {notice && (
          <div className="pa-toast" role="status">
            <CheckCircle2 />
            {notice}
          </div>
        )}
        {palette && <Palette data={data} open={open} close={() => commands(false)} />}
        {panel && <Editor key={panel.kind} panel={panel} />}
      </div>
    </Workspace.Provider>
  );
}
