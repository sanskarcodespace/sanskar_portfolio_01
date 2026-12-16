'use client';
import { useLayoutEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { journey } from './journey';

export function BackToWork({ slug }: { slug: string }) {
  const router = useRouter();
  useLayoutEffect(() => {
    if (journey.destination === slug) {
      window.history.replaceState({ ...history.state, viaGallery: true }, '');
      journey.destination = undefined;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.querySelector<HTMLElement>('.project-copy h1')?.focus({ preventScroll: true });
  }, [slug]);
  return (
    <Link
      className="back-work"
      href={'/#door-' + slug}
      onNavigate={(event) => {
        if (window.history.state?.viaGallery) {
          event.preventDefault();
          router.back();
        }
      }}
    >
      <span aria-hidden="true">←</span> Back to Work
    </Link>
  );
}
