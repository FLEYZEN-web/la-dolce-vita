/** Bump together with VERSION in scripts/build-dishes.py: /dishes/* is served as immutable. */
const DISH_IMAGE_VERSION = 'v2';

/** Must match the preload in index.html, or the browser fetches the plate twice. */
export const HERO_SIZES = '(min-aspect-ratio: 21/20) 62vh, 90vw';

export const HERO_SLUG = 'intro-hero';

export type DishImageSize = 160 | 640 | 1024;

export function dishImage(slug: string, size: DishImageSize): string {
  return `/dishes/${slug}-${size}.${DISH_IMAGE_VERSION}.webp`;
}

export function dishSrcSet(slug: string): string {
  return `${dishImage(slug, 640)} 640w, ${dishImage(slug, 1024)} 1024w`;
}

/** Photographed straight from above. The others show a horizon, so they must not roll. */
const TOP_VIEW = new Set([
  HERO_SLUG,
  'antipasti-burrata',
  'antipasti-carpaccio',
  'antipasti-bruschetta',
  'antipasti-vitello',
  'pasta-tartufo',
  'pasta-cacio',
  'pasta-risotto',
  'pasta-ravioli',
  'pizza-tartufo',
  'pizza-diavola',
  'dolci-tiramisu',
]);

export const isTopView = (slug: string): boolean => TOP_VIEW.has(slug);
