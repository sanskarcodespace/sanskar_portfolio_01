// Match the warm-up request to the actual portrait, including on a high-DPI phone.
export const cardPortrait = {
  src: '/ability/portrait.webp',
  srcSet: '/ability/portrait-384.webp 384w, /ability/portrait-560.webp 560w, /ability/portrait.webp 756w',
  sizes: '(max-width: 760px) max(262px, 69vw), min(46dvh, 486px)',
};
