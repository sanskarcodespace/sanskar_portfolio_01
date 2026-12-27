'use client';
import { createContext, useContext } from 'react';
import { identity, media, type Site } from './model';
const SiteContext = createContext<Site | null>(null);
export function SiteProvider({ site, children }: { site: Site; children: React.ReactNode }) {
  return <SiteContext.Provider value={site}>{children}</SiteContext.Provider>;
}
export function useSite() {
  const s = useContext(SiteContext);
  if (!s) throw Error('Missing portfolio context');
  return s;
}
export function useProfile() {
  return identity(useSite());
}
export function usePhoto(card = false) {
  const site = useSite();
  const settings = card ? site.card[0] : site.home[0];
  const src = media(site, settings.photo);
  if (!src) return {};
  return {
    src,
    srcSet: [400, 704, 1000, 1600].map((w) => src + '?w=' + w + ' ' + w + 'w').join(', '),
    style: {
      objectFit: 'cover' as const,
      objectPosition: settings.x + '% ' + settings.y + '%',
      transformOrigin: settings.x + '% ' + settings.y + '%',
      scale: String(Number(settings.zoom || 100) / 100),
    },
  };
}
