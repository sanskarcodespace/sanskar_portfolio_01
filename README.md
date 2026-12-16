# Sanskar Sharma · Portfolio

The Phase 2 homepage runs on Next.js 16.5.2 with TypeScript, Tailwind CSS, Onest and GSAP. The site serves its font, portrait, paper texture and résumé locally. It requires no API keys or external services to render.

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
- See my work and Scroll to explore point to a small project index. Web Apps links to FitSnap, Client Work and Static Sites to their GitHub repositories. My Story opens LinkedIn. My Ability Card temporarily links to LinkedIn skills. Hire me and Contact open an email draft. The full ability card, project doors, timeline and contact form are reserved for later phases.

## Files to edit

- `src/lib/profile.ts` holds the identity, URLs, phrases and motion timing.
- `src/app/tokens.css` sets the colours, size, spacing and easing variables.
- `src/components` contains the opening, navigation, notebook, portrait composition and cord.
- `public/Sanskar-Sharma-Resume.pdf` is the supplied document, served as an attachment. The original colour photograph stays local in `assets/sanskar-original.png` and is excluded from Git. The site uses only `public/sanskar.webp` (798 × 1029, 96,244 bytes).

The visual study used [Rishi Thakor’s live portfolio](https://therishithakor.com/). The implementation and SVG details are original. Reference screenshots are confined to the separate local comparison folder.
