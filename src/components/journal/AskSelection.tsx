'use client';
import { useEffect, useState } from 'react';
import { clean, sensitive } from '@/lib/ask/protocol';

type Quote = { text: string; anchor: string; top: number; left: number };
export function AskSelection() {
  const [quote, set] = useState<Quote>();
  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      const selection = window.getSelection();
      if (!selection?.rangeCount || selection.isCollapsed || document.querySelector('dialog[open]'))
        return set(undefined);
      const range = selection.getRangeAt(0);
      const node = range.startContainer;
      const section = (node instanceof Element ? node : node.parentElement)?.closest('#essay section[id]');
      if (!section || !section.contains(range.endContainer)) return set(undefined);
      const text = clean(selection.toString()).slice(0, 240);
      if (!text || sensitive(text)) return set(undefined);
      const rect = range.getBoundingClientRect();
      const edge = document.querySelector('.reading-bar')?.getBoundingClientRect().bottom || 0;
      const top = rect.bottom + 56 < innerHeight ? rect.bottom + 12 : rect.top - 50;
      if (top < edge || top > innerHeight - 42 || rect.bottom < edge || rect.top > innerHeight)
        return set(undefined);
      set({
        text,
        anchor: section.id,
        top,
        left: Math.max(8, Math.min(innerWidth - 96, rect.left + rect.width / 2 - 44)),
      });
    }
    function queue() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    document.addEventListener('selectionchange', queue);
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('selectionchange', queue);
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
    };
  }, []);
  if (!quote) return null;
  return (
    <button
      type="button"
      className="ask-selection"
      data-ask-article=""
      data-quote={quote.text}
      data-section={quote.anchor}
      style={{ top: quote.top, left: quote.left }}
      aria-haspopup="dialog"
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => {
        e.currentTarget.focus({ preventScroll: true });
        document.querySelector<HTMLButtonElement>('.ask-launch')?.click();
        set(undefined);
      }}
    >
      Ask AI ↗
    </button>
  );
}
