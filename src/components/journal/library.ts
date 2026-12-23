const savedKey = 'journal:saved';
export function bookmarks(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(savedKey) ?? '[]');
    return Array.isArray(raw) ? raw.filter((s) => typeof s === 'string') : [];
  } catch {
    return [];
  }
}
export function toggleBookmark(slug: string) {
  const list = new Set(bookmarks());
  if (list.has(slug)) list.delete(slug);
  else list.add(slug);
  localStorage.setItem(savedKey, JSON.stringify([...list]));
  return list.has(slug);
}

// Keep the shelf state in its history entry. Only a deliberate return link
// transfers that state to a new entry. Direct visits start with a clean shelf.
export type Shelf = { id: string; path: string; query: string; filter: string; top: number };
export function snapshot(opener: HTMLButtonElement) {
  const shelf: Shelf = {
    id: opener.dataset.openId!,
    path: location.pathname === '/' ? '/#articles' : '/articles',
    query: document.querySelector<HTMLInputElement>('.journal-search input')?.value ?? '',
    filter: document.querySelector('.journal-filters [aria-pressed=true]')?.textContent ?? 'All',
    top: opener.getBoundingClientRect().top,
  };
  history.replaceState({ ...history.state, journalReturn: shelf }, '');
  return shelf;
}
export function openReading(event: React.MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  const a = event.currentTarget;
  try {
    sessionStorage.setItem(
      'journal:from',
      JSON.stringify({ path: a.pathname, shelf: history.state?.journalReturn }),
    );
  } catch {}
  // Replace only the transient preview, leaving the shelf in native history.
  event.preventDefault();
  location.replace(a.href);
}
export function articleOrigin(): Shelf | undefined {
  if (history.state?.journalFrom) return history.state.journalFrom;
  try {
    const from = JSON.parse(sessionStorage.getItem('journal:from') ?? 'null');
    sessionStorage.removeItem('journal:from');
    if (from?.path === location.pathname && ['/articles', '/#articles'].includes(from.shelf?.path)) {
      history.replaceState({ ...history.state, journalFrom: from.shelf }, '');
      return from.shelf;
    }
  } catch {}
}
export function restoreShelf() {
  try {
    const shelf = JSON.parse(sessionStorage.getItem('journal:back') ?? 'null');
    sessionStorage.removeItem('journal:back');
    if (shelf?.path === location.pathname + location.hash)
      history.replaceState({ ...history.state, journalReturn: shelf }, '');
  } catch {}
  return history.state?.journalReturn as Shelf | undefined;
}
