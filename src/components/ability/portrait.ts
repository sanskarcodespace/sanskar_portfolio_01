// The hero, moving colour reveal and card share one responsive image request.
// The card frames the same full-colour cutout with a tighter CSS crop.
export const portrait = {
  src: '/hero-suit.webp',
  srcSet: '/hero-suit-400.webp 400w, /hero-suit-560.webp 560w, /hero-suit-704.webp 704w, /hero-suit-752.webp 752w, /hero-suit.webp 880w',
  sizes: '(max-width: 760px) min(93.05vw, 23.5rem), (max-width: 1100px) and (orientation: portrait) 52.1vw, (max-width: 1440px) 38vw, min(30vw, 44rem)',
  width: 880,
  height: 1135,
  decoding: 'async',
  draggable: false,
} as const;
