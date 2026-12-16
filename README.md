# Sanskar Sharma · Portfolio

The responsive homepage and two-sided ability card run on Next.js 16.5.2 with TypeScript, Tailwind CSS, Onest and GSAP. The site serves its fonts, portraits, illustrations, paper texture and résumé locally. It requires no API keys or external services to render.

## Local preview

Use Node.js 20.9 or later. From this folder run

```sh
npm ci
npm run dev -- --port 3020
```

Open [the local website](http://127.0.0.1:3020/). Webpack Fast Refresh reloads edits. In a workspace with restricted file watchers, prefix the development command with `WATCHPACK_POLLING=1000`. The server binds to the loopback interface. The page requests that search engines skip indexing during development.

For a production check, run `npm run build` and `npm run typecheck`. Use `npm start -- --port 3021` to inspect the built site locally.

## Interactions

- Reload the root path to replay the introduction. Its counter waits briefly for the font and image to be ready. Deep links and reduced motion skip the introduction.
- The notebook advances through three leaves. Click it or focus it and press Enter or Space to turn a page. Reduced motion gives direct page changes and disables automatic turns.
- Pull the wooden handle downward at least 17 CSS pixels, tap it, or use Enter or Space. The preference is stored on this origin under `sanskar-theme`. Reduced motion suppresses the spring.
- The clock uses Asia/Kolkata. Compact screens show the time, with the date available in the clock title. The mobile menu closes on Escape or selection.
- My Ability Card opens a full-screen dialog. Move the pointer to tilt the card, drag to turn it or double-click to flip. On a phone, tap to flip. The Flip button and F key work on either side.
- The reverse links to GitHub, LinkedIn and the downloadable résumé. View Projects closes the dialog and focuses the project index. Escape and Close restore the previous scroll position and return focus to My Ability Card.
- The card uses CSS 3D transforms and a damped spring. The component and artwork load on demand. Reduced motion disables the moving lights, particles, tilt and automatic movement and makes flips immediate.
- See my work and Scroll to explore point to the project index. My Story opens LinkedIn. Hire me and Contact open an email draft.

## Files to edit

- `src/lib/profile.ts` holds the identity, URLs, phrases and motion timing.
- `src/app/tokens.css` sets colours, spacing, easing and the responsive grid. Desktop sizing uses 90 units through 1440px and 120 units above that, with a slower scale beyond 1920px. The portrait also responds to available height.
- `src/components` contains the opening, navigation, notebook, portrait composition and cord.
- `src/components/ability` contains the dialog trigger, card content, materials and pointer motion. `public/ability` holds the ornamental SVGs and the colour portrait crop.
- `public/Sanskar-Sharma-Resume.pdf` is the supplied document, served as an attachment. The hero uses `public/sanskar.webp`. The original colour photograph stays local and is excluded from Git.

The visual study used [Rishi Thakor’s live portfolio](https://therishithakor.com/). The implementation and SVG details are original. Reference screenshots are confined to the separate local comparison folder.
