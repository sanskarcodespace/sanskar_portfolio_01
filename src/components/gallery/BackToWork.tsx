'use client';
import { useLayoutEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { journey, motionOff } from './journey';

export function BackToWork({ slug }: { slug: string }) {
  const router = useRouter();
  useLayoutEffect(() => {
    if (journey.destination === slug) {
      window.history.replaceState({ ...history.state, viaGallery: true }, '');
      journey.destination = undefined;
    }
    const root = document.querySelector<HTMLElement>('.project-view')!;
    const saved = history.state?.study;
    // A browser Back from the next project should restore the reading position.
    if (saved?.slug === slug) {
      root.querySelectorAll('details').forEach((d, i) => {
        d.open = saved.expanded.includes(i);
      });
      window.scrollTo({ top: saved.y, behavior: 'instant' });
    } else if (!location.hash) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      root.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    }

    function remember(e: MouseEvent) {
      const a = (e.target as Element).closest('a');
      if (
        !a ||
        a.origin !== location.origin ||
        a.pathname === location.pathname ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        a.download ||
        a.target
      )
        return;
      const expanded = Array.from(root.querySelectorAll('details')).flatMap((d, i) =>
        d.open ? [i] : [],
      );
      const study = {
        slug,
        expanded,
        y: scrollY,
        step: root.querySelector('[aria-selected=true]')?.getAttribute('data-step'),
      };
      window.history.replaceState({ ...history.state, study }, '');
    }
    document.addEventListener('click', remember, true);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('revealed');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '30px' },
    );
    if (!motionOff())
      root.querySelectorAll('[data-reveal]').forEach((el) => {
        if (el.getBoundingClientRect().top > innerHeight) {
          el.classList.add('waiting');
          observer.observe(el);
        }
      });
    return () => {
      document.removeEventListener('click', remember, true);
      observer.disconnect();
    };
  }, [slug]);
  return (
    <Link
      className="back-work"
      href={'/#door-' + slug}
      scroll={false}
      onNavigate={(event) => {
        if (window.history.state?.viaGallery) {
          event.preventDefault();
          router.back();
        } else {
          journey.returnSlug = slug;
        }
      }}
    >
      <span aria-hidden="true">←</span> Back to Work
    </Link>
  );
}
