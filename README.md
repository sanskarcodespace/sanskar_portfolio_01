# Sanskar Sharma · Portfolio

The homepage, ability card, interactive doors, project case studies, professional timeline and contact form run on Next.js 16.5.2 with TypeScript, Tailwind CSS, Onest and native browser animations. The site serves its fonts, portraits, project screenshots, illustrations, textures and résumé locally. It requires no API keys or external services to render.

## Local preview

Use Node.js 26.x and npm to match the Vercel build. From this folder run

```sh
npm ci
npm run dev -- --port 3020
```

Open [the local website](http://127.0.0.1:3020/). Webpack Fast Refresh reloads edits. In a workspace with restricted file watchers, prefix the development command with `WATCHPACK_POLLING=1000`. The server binds to the loopback interface. The page requests that search engines skip indexing during development.

For a production check, run `npm run build` and `npm run typecheck` in a clean checkout. Use `npm start -- --port 3023` on an available local port. Keep each running production preview in its own checkout so that a rebuild cannot replace its chunks. See the [Vercel launch checklist](DEPLOYMENT.md) before importing this repository or deploying.

## Interactions

- Reload the root path to replay the introduction. Its counter waits briefly for the font and image to be ready. Deep links and reduced motion skip the introduction.
- The notebook advances through three leaves. Click it or focus it and press Enter or Space to turn a page. Hover over the notebook or focus it to reveal the pause and resume control. This control also appears on touchscreens. Reduced motion gives direct page changes and disables automatic turns.
- Pull the wooden handle downward at least 17 CSS pixels, tap it, or use Enter or Space. The preference is stored on this origin under `sanskar-theme`. Reduced motion suppresses the spring.
- The clock uses Asia/Kolkata. Compact screens show the time, with the date available in the clock title. The mobile menu closes on Escape or selection.
- My Ability Card opens a full-screen dialog. Move the pointer to tilt the card, drag to turn it or double-click to flip. On a phone, tap to flip. The Flip button and F key work on either side. The pause control stops ambient animation while keeping manual flips available.
- The reverse links to GitHub, LinkedIn and the downloadable résumé. View Projects closes the dialog and focuses the doors. Escape and Close restore the previous scroll position and return focus to My Ability Card.
- The card uses CSS 3D transforms and a damped spring. The component and artwork load on demand. Reduced motion disables the moving lights, particles, tilt and automatic movement and makes flips immediate.
- See my work and Scroll to explore point to the doors. My Story opens the timeline after the doors. Contact jumps to the footer. Hire me opens the guided enquiry form.

## Project doors

Open [the room](http://127.0.0.1:3020/#work) or use the header to select a specific door. Hover or focus a door for a preview. Left and right arrows move focus, Escape dismisses a preview, and Enter or Space opens the project. On a phone, swipe horizontally or use the three selectors. Tap a door to preview it and tap again to enter, or use the Enter link. Vertical scrolling stays available.

| Category | Case study | External links |
| --- | --- | --- |
| Web Apps | [FitSnap](http://127.0.0.1:3020/projects/fitsnap) | [GitHub](https://github.com/sanskarcodespace/FitSnap) and [live app](https://fit-snap-two.vercel.app/) |
| Client Work | [Halima Fitness Club](http://127.0.0.1:3020/projects/halima-fitness-club) | [GitHub](https://github.com/sanskarcodespace/Halima-fitness-club-2) |
| Static Sites | [Sanskar Studio](http://127.0.0.1:3020/projects/sanskar-studio) | [GitHub](https://github.com/sanskarcodespace/digital-agency) |

The three case studies render on the server with a fresh script nonce per document. Back to Work and browser Back restore the selected door and the scroll offset within the room. A direct visit has a fallback link to the corresponding door. Reduced motion skips the camera move and opening delay. The pull cord is available in the room and on each project page.

## Case studies

Select a device or browser preview to open the screenshot gallery. Use the arrows to change images, Zoom to inspect a detail and Escape to close. In the feature walkthrough, use the tabs or Next step. Left and right arrows, Home and End work when a tab has focus. Expand the engineering notes individually. The last door leads to the next project. Browser Back restores the previous case study’s position, selected tab and open notes.

The screenshots in `public/studies` are WebP exports from isolated local runs. Each has a smaller preview. Device frames are CSS, and the full gallery loads images on demand.

- [FitSnap source](https://github.com/sanskarcodespace/FitSnap/tree/1a6b0be7656f8cf82dcca3e58ed2dbce4eafdc50) supplied the journal, meal composer and coach screens. Sample accounts used a local PGlite database through Prisma. The photo step uses FitSnap’s built-in test suggestion and [Douglas Perkins’s CC0 rice photo](https://commons.wikimedia.org/wiki/File:A_bowl_of_rice.jpg). The food search, portion confirmation and log were exercised locally.
- [Halima Fitness Club source](https://github.com/sanskarcodespace/Halima-fitness-club-2/tree/1c8ff8eee0be1b86455be0d1f527919b3d83448d) supplied the desktop homepage and programme directory. The hosting is paused. The interactive preview uses a sample name, programme options and times from the project. It never opens WhatsApp, collects contact details or sends a message.
- [Sanskar Studio source](https://github.com/sanskarcodespace/digital-agency/tree/c0b527dc556e0b32a8594f0e518b95a4288291a3) supplied the output of `build.py`. Changing the walkthrough tab reveals a different generated page and its filename. The enquiry screenshot shows the form with a sample business brief.

## My Story

Open [the professional timeline](http://127.0.0.1:3020/#story) directly or select My Story in the desktop header or mobile menu. The year remains at 2026 for the internship, freelance work, research and award. Only the last digit rolls when the education entry comes into focus. Scrolling back reverses it.

The five entries are an ordered list. The browser handles scrolling, and the active entry follows the measured positions of the text. The clock stays alongside the list on desktop and above the list on phones. Short landscape screens use normal document flow. Reduced motion removes the digit and text animations. The Halima link opens the delivered client project. Browser Back restores the reading position. The LinkedIn link follows the timeline.

## Contact

The [contact section](http://127.0.0.1:3020/#contact) follows My Story. Each case study opens the form at the freelance service selection. Back returns to the enquiry categories. Internship and full-time visitors see hiring questions. Freelance visitors can select several services and suggest a budget, with pricing agreed separately. General enquiries go straight to the four contact fields.

Next validates each step. Back and Edit answers preserve entries while the dialog stays open. Escape, the close control or a click outside the sheet dismisses the form and discards the answers. The page keeps answers in memory and never submits them to a server. Review shows the recipient, subject and body. Open email app passes that draft to the visitor’s mail handler via `mailto:`. The visitor must send the email there. For long drafts or devices without a mail handler, use Copy Message and the displayed email address. When clipboard access is blocked, the form selects the text for manual copying.

## Files to edit

- `src/lib/enquiry.ts` defines questions, validation and draft formatting. `src/components/contact` contains the shared dialog, its triggers and the footer.

- `src/lib/profile.ts` holds the identity, URLs, phrases and motion timing.
- `src/lib/story.ts` holds the timeline dates, roles and descriptions. Each entry has a numeric start year for the clock. The scroll logic, SVG dial and responsive layout are in `src/components/story`.
- `src/lib/projects.ts` supplies door labels, previews, project introductions and links. Add a `live` URL only for a running site.
- `src/components/gallery` contains the rail, hinged doors, camera movement and return control. The brass fittings and grain textures are in `public/doors`.
- `src/app/projects/[slug]` renders each study using the narrative, steps, image descriptions and engineering notes in `src/lib/studies.ts`. The gallery and interactive walkthroughs live in `src/components/studies`.
- `src/app/tokens.css` sets colours, spacing, easing and the responsive grid. Desktop sizing uses 90 units through 1440px and 120 units above that, with a slower scale beyond 1920px. The portrait also responds to available height.
- `src/components` contains the opening, navigation, notebook, portrait composition and cord.
- `src/components/ability` contains the dialog trigger, card content, materials and pointer motion. `public/ability` holds the ornamental SVGs and lighting texture.
- `public/Sanskar-Sharma-Resume.pdf` is the supplied document, served as an attachment. The hero uses responsive transparent `public/hero-suit*.webp` images. Both interaction states share one file. The ability card uses the same full-colour image with a closer crop. Original photos stay local.

The visual study used [Rishi Thakor’s live portfolio](https://therishithakor.com/). The implementation and SVG details are original. Reference screenshots are confined to the separate local comparison folder.

## Search previews and security

No domain or secrets are required to build. Without a configured domain, local URLs refer to the current loopback port. On Vercel, its generated deployment URL can supply preview metadata. The site defaults to noindex and nofollow, with crawling disallowed. The sitemap contains the homepage and three projects. Never submit a preview sitemap to a search engine.

| Server environment variable | Purpose |
| --- | --- |
| `SITE_URL` | Optional final HTTPS origin, with no path, credentials, query or fragment. This sets canonical, social, sitemap and structured data URLs. |
| `SITE_INDEXABLE` | Defaults to off. Only the literal `true` on a production build with `VERCEL_ENV=production` and the exact configured host allows indexing. Leave it unset during preparation and on previews. |

Development, loopback, mismatched hosts and Vercel previews stay closed to indexing. Use Vercel's system-provided environment markers. Create a new deployment after changing hosted variables. Check the canonical URLs, robots file, sitemap, structured data and response headers there before requesting indexing. Use deployment protection to restrict access to previews.

The request proxy sets a new Content Security Policy nonce for each HTML document, including the initial theme script and Next runtime. Preserve the original Host header and never cache nonce-bearing HTML at a shared proxy. Styles support inline values for animation. Development alone enables script evaluation and the local refresh socket. Configure TLS and HSTS at the eventual HTTPS host. There is no analytics client or form submission endpoint. The enquiry stays in memory until the visitor copies it or opens their own mail client.
