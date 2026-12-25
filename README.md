# LA DOLCE VITA — Ristorante Italiano

**Live Demo:** [https://la-dolce-vita-mauve.vercel.app](https://la-dolce-vita-mauve.vercel.app)

An editorial, bilingual (RU / EN) web menu for an Italian fine-dining restaurant: pure black, gigantic condensed type, matte stoneware plates that overlap it, and food that behaves like food.

## What is inside

- **7 full-screen slides**, driven by wheel, trackpad (one gesture, one step), keyboard (`↑↓`, `←→`, `1–7`, `M`, `C`, `Esc`), touch and deep links (`#pasta/pasta-tartufo`, `?lang=en`).
- **A plate carousel on one spring.** Clicks, keys, drags and flicks move the same ring and can interrupt each other (`src/components/PlateCarousel.tsx`).
- **Culinary effects in WebGL2** (`src/fx`): a liquid height film that refracts the photograph, glaze that runs down an edge, settling icing sugar, molten cheese, advected steam that reacts to the cursor, swirling drinks and bubbles. One canvas serves the whole site and its loop sleeps when nothing moves. Without WebGL2, or with reduced motion, the still photograph remains.
- **Close-up mode**: ingredient callouts that never overlap, zoom, pan and pinch, and a chef's finish the guest can also pour by hand.
- **Order drawer** with catalog-verified prices and a kitchen tracker that survives a reload, a searchable menu, and table reservations with inline validation.
- **Accessibility**: focus trap and return in every dialog, inert background, one `<h1>`, 44 px targets, text contrast of at least 4.5:1, `prefers-reduced-motion`.
- **Security**: a CSP with no third parties and no `unsafe-inline`, Trusted Types, HSTS, and sanitized `localStorage`.

The restaurant is fictional. Orders and reservations stay in the browser; nothing is sent to a server.

## Tech stack

React 19, TypeScript, Vite 6, Motion (`LazyMotion`), Tailwind CSS v4, WebGL2, Lucide. Fonts are self-hosted.

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

`npm run preview` answers with the production headers from `vercel.json`, so a CSP problem shows up before release.

## Releases

Every push to `main` goes live. For a few seconds the host can mix two versions and answer 404 with a one-year cache header. `public/recover.js` notices missing styles, scripts or lazy parts, waits until the current version is complete, replaces the cached copies and reloads the page once. Keep its name fixed and free of imports.

## Dish photographs

Masters live in `assets-src/dishes`. `scripts/build-dishes.py` (Pillow, NumPy) grades them and writes 160, 640 and 1024 px files to `public/dishes`. These are served as immutable, so when a picture changes, raise `VERSION` in the script together with `DISH_IMAGE_VERSION` in `src/data/dishImages.ts`.
