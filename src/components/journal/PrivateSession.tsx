'use client';
import { useEffect } from 'react';

// Also invalidate already-open previews in other tabs on this origin.
export function PrivateSession({ expires }: { expires: number }) {
  useEffect(() => {
    let alive = true;
    const reset = () => {
      if (alive) location.replace('/admin/login');
    };
    const check = () => {
      if (document.hidden || location.pathname.startsWith('/admin')) return;
      if (Date.now() >= expires * 1000) return reset();
      fetch('/api/admin', { cache: 'no-store' })
        .then((r) => {
          if (r.status === 401) reset();
        })
        .catch(() => {});
    };
    const changed = (e: StorageEvent) => {
      if (e.key === 'portfolio-admin:ended') reset();
    };
    const timer = setTimeout(reset, Math.max(0, expires * 1000 - Date.now()));
    window.addEventListener('pageshow', check);
    window.addEventListener('storage', changed);
    document.addEventListener('visibilitychange', check);
    return () => {
      alive = false;
      clearTimeout(timer);
      window.removeEventListener('pageshow', check);
      window.removeEventListener('storage', changed);
      document.removeEventListener('visibilitychange', check);
    };
  }, [expires]);
  return null;
}
