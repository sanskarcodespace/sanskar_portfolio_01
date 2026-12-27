import { useLayoutEffect, useRef } from 'react';
export function useCommandTarget(prefix: string, receive: (value: string) => void) {
  const handler = useRef(receive);
  useLayoutEffect(() => {
    handler.current = receive;
  });
  useLayoutEffect(() => {
    function visit() {
      if (!location.hash.startsWith('#' + prefix)) return;
      let value: string;
      try {
        value = decodeURIComponent(location.hash.slice(prefix.length + 1));
      } catch {
        return;
      }
      handler.current(value);
    }
    visit();
    window.addEventListener('hashchange', visit);
    window.addEventListener('portfolio-target', visit);
    return () => {
      window.removeEventListener('hashchange', visit);
      window.removeEventListener('portfolio-target', visit);
    };
  }, [prefix]);
}
export function focusResult(node: HTMLElement | null) {
  if (!node) return;
  node.scrollIntoView({ block: 'center', behavior: 'instant' });
  node.focus({ preventScroll: true });
}
