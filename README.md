# LA DOLCE VITA — Ristorante Italiano

**Live Demo:** [https://la-dolce-vita-mauve.vercel.app](https://la-dolce-vita-mauve.vercel.app)

An editorial, luxury interactive web menu for a two-Michelin-star Italian restaurant in Milan. Built as a complete, production-ready web application featuring pure obsidian minimalism (`#000000`), oversized vertically condensed typography, transparent overhead stoneware food photography, living 60 FPS culinary micro-effects, macro ingredient decomposition, live ordering with kitchen tracking, and table reservations.

## Key Features

- **7 Fullscreen Editorial Slides**: `Intro`, `Antipasti`, `Pasta & Risotto`, `Secondi`, `Pizza`, `Dolci`, and `Bevande` — navigable via wheel scroll (trackpad inertia-gated), keyboard (`↑↓`, `←→`, `1–7`, `M`, `C`, `Esc`), touch swipe, URL hash deep-linking (`#pasta/pasta-tartufo`), and direct category navigation.
- **26 Studio Matte-Black Plate WebP Assets**: True alpha-transparent circular stoneware plates overlapping colossal condensed typography with 3D cursor perspective tilt and directional spring carousels.
- **Living 60 FPS Culinary Micro-Effects**: Procedural volumetric steam (HTML5 Canvas), golden olive oil luster streams, glossy sauce pours, molten mozzarella stretch filaments, flowing dark chocolate glaze, and centered crystal glass perlage — with full `prefers-reduced-motion` support.
- **Macro Close-Up & Ingredient Decomposition**: Interactive `1.3×` zoom, clickable ingredient origin hotspots, **Chef Finish** micro-effect triggers, allergen tags, clickable sommelier pairings, and real-time customization pricing.
- **Persistent Cart, Sommelier Upsell & Live Kitchen Tracker**: `localStorage`-persisted order drawer with schema validation & catalog price verification, 10% service toggle, and 4-stage live kitchen status tracker (`Received → Preparing → Plating → Served`).
- **Full Menu Index & Table Reservations**: Searchable/filterable full culinary catalog (`Signature`, `Vegetarian`, `Gluten-Free`, `Spicy`) and table booking modal with confirmation codes.
- **Complete RU / EN Localization**: Full bilingual interface including Cyrillic condensed display typography (`Oswald 700`), localized dish titles, pluralization, dynamic document `<title>`, and accessible ARIA labels.
- **Security & SEO Hardened**: Strict CSP, HSTS, `X-Frame-Options: DENY`, `Permissions-Policy`, runtime `localStorage` sanitization against price tampering/XSS, Schema.org `Restaurant` + `Menu` JSON-LD (6 sections, 25 items), `sitemap.xml`, `robots.txt`, PWA manifest, and custom `1200×630` Open Graph cover.

## Tech Stack

- **React 19** + **TypeScript** + **Vite 6**
- **GSAP 3** & **Motion** (60 FPS spring & timeline choreography)
- **Tailwind CSS v4**
- **Lucide React**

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
