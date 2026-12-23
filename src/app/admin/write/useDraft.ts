'use client';
import { useEffect, useRef, useState } from 'react';
import { openDraft, type Draft, type Saved, type Snapshot } from '@/lib/journal/document';
import type { AdminData } from '@/lib/portfolio-admin/types';
import { slugify } from '../client';
export type Intent = 'save' | 'publish' | 'schedule' | 'unpublish' | 'archive';
export const slugFor = (title: string) =>
  slugify(
    title
      .normalize('NFKD')
      .replace(/[\u0300-\u036f’']/g, '')
      .replace(/&/g, ' and '),
  )
    .slice(0, 100)
    .replace(/-$/, '');
export function useDraft(data: AdminData, original: Snapshot | undefined, duplicate: boolean) {
  const [draft, set] = useState(() => openDraft(data, original, duplicate));
  const [record, update] = useState<Saved | undefined>(duplicate ? undefined : original);
  const [dirty, mark] = useState(duplicate),
    [busy, setBusy] = useState(false),
    [error, fail] = useState(''),
    [conflict, stale] = useState(false);
  const [message, tell] = useState('');
  const current = useRef(draft),
    version = useRef(record),
    inFlight = useRef(false),
    touched = useRef(!!original);
  const changed = useRef(duplicate);
  function change(values: Partial<Draft>) {
    if ('slug' in values) touched.current = true;
    const next = { ...current.current, ...values };
    if (values.title !== undefined && !touched.current) next.slug = slugFor(next.title);
    current.current = next;
    set(next);
    mark(true);
    changed.current = true;
    fail('');
    tell('');
  }
  function fork() {
    version.current = undefined;
    update(undefined);
    stale(false);
    touched.current = true;
    change({
      slug: slugFor(current.current.slug.slice(0, 86) + '-copy-' + Date.now().toString(36)),
      featured: false,
    });
    window.history.replaceState(null, '', '/admin/write/new');
  }
  async function save(intent: Intent = 'save', release_time: string | null = null) {
    if (inFlight.current || conflict) return false;
    const d = current.current,
      prior = version.current;
    if (!d.title.trim() || !d.slug || !d.category_id || !d.author_name.trim()) {
      fail('Enter a title, category, author and URL slug in Details before saving.');
      return false;
    }
    inFlight.current = true;
    setBusy(true);
    fail('');
    try {
      const res = await fetch('/api/admin/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Portfolio-Admin': '1' },
        body: JSON.stringify({
          id: prior?.id || null,
          expected: prior?.updated_at || null,
          draft: d,
          intent,
          release_time,
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        if (res.status === 409) stale(true);
        fail(result.error || 'Could not save changes.');
        return false;
      }
      version.current = result;
      update(result);
      if (intent !== 'save') touched.current = true;
      if (!prior || location.search) window.history.replaceState(null, '', '/admin/write/' + result.id);
      changed.current = d !== current.current;
      mark(changed.current);
      tell(
        {
          save: 'Saved',
          publish: 'Published on localhost',
          schedule: 'Publication scheduled',
          unpublish: 'Returned to draft',
          archive: 'Archived',
        }[intent],
      );
      if (intent === 'archive') location.replace('/admin/articles');
      return true;
    } catch {
      fail('Could not reach the journal. Your changes remain in this tab.');
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!dirty || busy || conflict || error || !draft.title.trim() || !draft.slug) return;
    const timer = setTimeout(() => void save(), 1300);
    return () => clearTimeout(timer);
  }, [draft, dirty, busy, conflict, error]);
  useEffect(() => {
    function guard(e: BeforeUnloadEvent) {
      if (changed.current || inFlight.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!document.querySelector('dialog[open]')) void save();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [conflict]);
  return { draft, record, dirty, busy, conflict, error, message, change, save, fork };
}
