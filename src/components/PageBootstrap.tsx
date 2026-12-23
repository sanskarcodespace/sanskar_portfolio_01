'use client';

import { useServerInsertedHTML } from 'next/navigation';
import { useLayoutEffect, useRef } from 'react';
import { bootstrap } from '@/lib/intro';

const id = 'portfolio-bootstrap';

export function PageBootstrap({ nonce }: { nonce?: string }) {
  const inserted = useRef(false);
  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return <script id={id} nonce={nonce} dangerouslySetInnerHTML={{ __html: bootstrap }} />;
  });

  // React can reset <html> attributes while recovering a server-rendered 404.
  useLayoutEffect(() => {
    const initial = document.getElementById(id)?.dataset;
    const root = document.documentElement.dataset;
    if (initial?.theme) root.theme ??= initial.theme;
    if (initial?.readSize) root.readSize ??= initial.readSize;
  }, []);

  return null;
}
