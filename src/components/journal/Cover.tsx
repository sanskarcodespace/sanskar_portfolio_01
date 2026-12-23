import {responsiveImage} from '@/lib/journal/images';
import type { Article } from '@/lib/journal/articles';

export function Artwork({ article, decorative = false, eager = false }: { article: Article; decorative?: boolean; eager?: boolean }) {
  const { theme, image, alt } = article.cover;
  return <span className="issue-art">
    {theme === 'forest' && !article.cover.custom && <span className="fit-orbits" />}
    <img src={image} {...responsiveImage(image,'(max-width: 700px) 70vw, 380px')} alt={decorative ? '' : alt} loading={eager?'eager':'lazy'} decoding="async" />
    {theme === 'forest' && !article.cover.custom && <img src="/studies/fit-phone-small.webp" alt="" loading={eager?'eager':'lazy'} decoding="async" />}
  </span>;
}

export function Cover({ article, eager }: { article: Article; eager?: boolean }) {
  const {volume,cover,category,author,readingMinutes} = article;
  const d=cover.design||{},title=d.title||article.title,subtitle=d.subtitle||article.subtitle;
  const emphasis=d.title?title.trim().split(/\s+/).at(-1)!:cover.emphasis;
  const rgb=d.background?.match(/[\da-f]{2}/ig)?.map(v=>parseInt(v,16));
  const light=rgb&&rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>156;
  const style={'--cover':d.background||undefined,'--stock':light?'#15221e':undefined,'--accent':d.accent||(light?'#164536':undefined),textAlign:d.align} as React.CSSProperties;
  return <span className="issue-cover" style={style} data-type={d.font} data-long={title.length>30||emphasis.length>11||subtitle.length>85||category.length>18?true:undefined}>
    <span className="issue-top"><b>Vol. {volume}</b><span>{category}</span></span>
    <span className="issue-title">{title.slice(0,-emphasis.length)}<em>{emphasis}</em></span>
    <span className="issue-subtitle">{subtitle}</span>
    <Artwork article={article} eager={eager} decorative />
    <span className="issue-bottom">
      <span><b>{author}</b><small>{article.status === 'draft' && 'Local draft · '}{readingMinutes} min read</small></span>
      <span className="issue-code" aria-hidden="true" />
    </span>
    <span className="issue-sheen" />
  </span>;
}

// Original single-line decorative lettering.
export function Signoff() {
  return <svg className="journal-sign" viewBox="0 0 280 68" role="img" aria-label="Sanskar Sharma">
    <path pathLength="1" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
      d="M43 15C57 1 22 7 10 23S58 34 34 48C18 58-3 49 9 45Q33 39 49 34C52 26 40 31 39 40Q38 46 51 32Q44 51 61 30Q51 52 66 33T70 37Q69 44 81 32Q92 21 82 30Q76 33 84 40Q77 47 75 41Q88 37 101 11L89 42Q104 24 105 29L96 36Q101 45 111 35Q123 22 112 32Q100 51 117 32Q110 52 129 28L124 39Q132 26 139 29M179 11C196-3 145 11 146 24S191 31 169 46C155 55 131 48 144 44Q178 38 192 10L177 42Q197 17 189 36T201 31Q209 26 202 33Q188 51 207 32Q201 50 218 29L214 39Q226 22 228 32L225 39Q241 18 234 38Q251 19 243 38Q242 43 256 31Q266 23 255 32Q240 51 261 31Q253 49 277 30M28 62Q130 45 259 51" />
  </svg>;
}
