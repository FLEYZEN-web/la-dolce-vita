/** What each dish does when it comes alive. Coordinates are fractions of the plate photograph. */

export type Rgb = readonly [number, number, number];
export type Point = readonly [number, number];

export interface Liquid {
  /** Colour that light keeps after passing through it (linear). */
  tint: Rgb;
  /** Surface colour of an opaque sauce (linear). */
  albedo: Rgb;
  /** 0 is clear oil, 1 is an opaque cream. */
  body: number;
  gloss: number;
}

export interface Pour {
  liquid: Liquid;
  /**
   * Plates seen from above take a zigzag, a spiral or drops. Photographs taken at an angle need
   * gravity: a drip runs down from an edge, dust settles on whatever faces up.
   */
  shape: 'zigzag' | 'spiral' | 'drops' | 'drip' | 'dust';
  center: Point;
  /** Half size of the area the pour covers. */
  size: Point;
  /** For a drip: the edge the glaze runs along, and the shortest and longest run. */
  edge?: readonly [number, number, number, number];
  run?: Point;
  /** Rotation of the pattern, radians. */
  angle?: number;
  turns: number;
  /** Ribbon radius. */
  width: number;
  /** The first, lighter pour when the plate settles. Off for dishes that arrive already sauced. */
  onArrival?: boolean;
}

export interface Drink {
  /** Where the liquid sits inside the glass: center and half size. */
  glass: readonly [number, number, number, number];
  sway: number;
  bubbles: number;
  caustics: number;
  stream: Liquid;
}

export interface DishEffect {
  steam?: { source: readonly [number, number, number]; rate: number };
  pour?: Pour;
  cheese?: { grab: Point };
  drink?: Drink;
}

const OIL: Liquid = { tint: [0.93, 0.81, 0.2], albedo: [0.62, 0.5, 0.07], body: 0.05, gloss: 1 };
const LEMON_OIL: Liquid = { tint: [0.97, 0.86, 0.3], albedo: [0.8, 0.62, 0.12], body: 0.05, gloss: 1 };
const ORANGE_OIL: Liquid = { tint: [0.98, 0.42, 0.06], albedo: [0.8, 0.22, 0.03], body: 0.16, gloss: 1 };
const BUTTER: Liquid = { tint: [0.97, 0.78, 0.28], albedo: [0.82, 0.56, 0.14], body: 0.26, gloss: 0.9 };
const BALSAMIC: Liquid = { tint: [0.2, 0.05, 0.03], albedo: [0.022, 0.008, 0.006], body: 0.78, gloss: 1 };
const JUS: Liquid = { tint: [0.45, 0.07, 0.03], albedo: [0.085, 0.014, 0.008], body: 0.62, gloss: 1 };
const TONNATO: Liquid = { tint: [0.9, 0.76, 0.52], albedo: [0.72, 0.54, 0.34], body: 1, gloss: 0.42 };
const PECORINO: Liquid = { tint: [0.95, 0.88, 0.7], albedo: [0.8, 0.69, 0.47], body: 0.94, gloss: 0.4 };
const BISQUE: Liquid = { tint: [0.92, 0.4, 0.1], albedo: [0.62, 0.21, 0.035], body: 0.88, gloss: 0.5 };
const COULIS: Liquid = { tint: [0.7, 0.015, 0.03], albedo: [0.3, 0.006, 0.014], body: 0.55, gloss: 1 };
const CHOCOLATE: Liquid = { tint: [0.16, 0.05, 0.025], albedo: [0.052, 0.017, 0.008], body: 0.96, gloss: 0.95 };
const SUGAR: Liquid = { tint: [1, 1, 1], albedo: [0.86, 0.83, 0.78], body: 1, gloss: 0 };
const ESPRESSO: Liquid = { tint: [0.3, 0.11, 0.04], albedo: [0.05, 0.018, 0.008], body: 0.6, gloss: 1 };
export const MOZZARELLA: Liquid = { tint: [0.97, 0.88, 0.66], albedo: [0.86, 0.7, 0.42], body: 0.93, gloss: 0.5 };

const VERMOUTH: Liquid = { tint: [0.9, 0.2, 0.05], albedo: [0.4, 0.06, 0.02], body: 0.2, gloss: 1 };
const WINE: Liquid = { tint: [0.55, 0.02, 0.05], albedo: [0.12, 0.004, 0.01], body: 0.5, gloss: 1 };
const PROSECCO: Liquid = { tint: [0.98, 0.88, 0.5], albedo: [0.8, 0.65, 0.3], body: 0.08, gloss: 1 };

export const DISH_EFFECTS: Record<string, DishEffect> = {
  'antipasti-burrata': {
    pour: { liquid: OIL, shape: 'zigzag', center: [0.5, 0.5], size: [0.23, 0.2], angle: -0.5, turns: 5, width: 0.0072, onArrival: true },
  },
  'antipasti-carpaccio': {
    pour: { liquid: LEMON_OIL, shape: 'zigzag', center: [0.5, 0.52], size: [0.27, 0.24], angle: 0.5, turns: 7, width: 0.0058, onArrival: true },
  },
  'antipasti-bruschetta': {
    pour: { liquid: BALSAMIC, shape: 'zigzag', center: [0.5, 0.49], size: [0.27, 0.24], angle: -0.35, turns: 7, width: 0.0031, onArrival: true },
  },
  'antipasti-vitello': {
    pour: { liquid: TONNATO, shape: 'zigzag', center: [0.49, 0.5], size: [0.22, 0.2], angle: 0.45, turns: 7, width: 0.0038, onArrival: true },
  },
  'antipasti-tartare': {
    pour: { liquid: ORANGE_OIL, shape: 'drops', center: [0.53, 0.52], size: [0.15, 0.17], turns: 16, width: 0.0072, onArrival: true },
  },
  'pasta-tartufo': {
    steam: { source: [0.5, 0.52, 0.2], rate: 1.2 },
    pour: { liquid: BUTTER, shape: 'zigzag', center: [0.5, 0.52], size: [0.18, 0.16], angle: 0.4, turns: 7, width: 0.0056 },
  },
  'pasta-cacio': {
    steam: { source: [0.5, 0.5, 0.2], rate: 0.9 },
    pour: { liquid: PECORINO, shape: 'zigzag', center: [0.5, 0.5], size: [0.17, 0.16], angle: -0.3, turns: 7, width: 0.0056 },
  },
  'pasta-risotto': {
    steam: { source: [0.5, 0.52, 0.25], rate: 1.15 },
    pour: { liquid: BUTTER, shape: 'zigzag', center: [0.5, 0.5], size: [0.22, 0.2], angle: 0.5, turns: 8, width: 0.0056 },
  },
  'pasta-ravioli': {
    steam: { source: [0.49, 0.5, 0.2], rate: 0.75 },
    pour: { liquid: BISQUE, shape: 'zigzag', center: [0.49, 0.5], size: [0.2, 0.18], angle: 0.3, turns: 6, width: 0.0042, onArrival: true },
  },
  'secondi-bistecca': {
    steam: { source: [0.5, 0.5, 0.24], rate: 1.35 },
    pour: { liquid: JUS, shape: 'drip', center: [0.5, 0.4], size: [0.26, 0.11], edge: [0.27, 0.36, 0.73, 0.4], run: [0.07, 0.2], turns: 8, width: 0.0066 },
  },
  'secondi-branzino': {
    steam: { source: [0.5, 0.42, 0.2], rate: 0.65 },
    pour: { liquid: BUTTER, shape: 'drip', center: [0.51, 0.3], size: [0.23, 0.09], edge: [0.3, 0.29, 0.7, 0.28], run: [0.04, 0.13], turns: 7, width: 0.0062, onArrival: true },
  },
  'secondi-ossobuco': {
    steam: { source: [0.5, 0.48, 0.23], rate: 1.25 },
    pour: { liquid: JUS, shape: 'drip', center: [0.48, 0.5], size: [0.26, 0.15], edge: [0.28, 0.34, 0.68, 0.52], run: [0.06, 0.18], turns: 8, width: 0.0064 },
  },
  'secondi-agnello': {
    steam: { source: [0.46, 0.5, 0.2], rate: 0.8 },
    pour: { liquid: JUS, shape: 'drip', center: [0.47, 0.42], size: [0.22, 0.15], edge: [0.27, 0.42, 0.62, 0.36], run: [0.08, 0.24], turns: 7, width: 0.0066, onArrival: true },
  },
  'pizza-margherita': { steam: { source: [0.5, 0.5, 0.26], rate: 0.95 }, cheese: { grab: [0.47, 0.6] } },
  'pizza-tartufo': { steam: { source: [0.5, 0.5, 0.26], rate: 0.95 }, cheese: { grab: [0.5, 0.58] } },
  'pizza-diavola': { steam: { source: [0.5, 0.5, 0.26], rate: 0.95 }, cheese: { grab: [0.46, 0.56] } },
  'pizza-crudo': {
    pour: { liquid: OIL, shape: 'drops', center: [0.46, 0.5], size: [0.2, 0.2], turns: 20, width: 0.0062, onArrival: true },
  },
  'dolci-tiramisu': {
    pour: { liquid: ESPRESSO, shape: 'zigzag', center: [0.5, 0.52], size: [0.13, 0.12], angle: -0.6, turns: 6, width: 0.0031, onArrival: true },
  },
  'dolci-tortino': {
    steam: { source: [0.52, 0.42, 0.18], rate: 0.45 },
    pour: { liquid: CHOCOLATE, shape: 'drip', center: [0.52, 0.4], size: [0.25, 0.07], edge: [0.2, 0.41, 0.82, 0.385], run: [0.07, 0.34], turns: 10, width: 0.0098, onArrival: true },
  },
  'dolci-pannacotta': {
    pour: { liquid: COULIS, shape: 'drip', center: [0.55, 0.45], size: [0.2, 0.1], edge: [0.36, 0.52, 0.71, 0.33], run: [0.05, 0.2], turns: 7, width: 0.0072, onArrival: true },
  },
  'dolci-cannoli': {
    pour: { liquid: SUGAR, shape: 'dust', center: [0.55, 0.38], size: [0.3, 0.17], angle: 0.42, turns: 1, width: 0.0062, onArrival: true },
  },
  'bevande-negroni': {
    drink: { glass: [0.55, 0.7, 0.21, 0.16], sway: 0.9, bubbles: 0, caustics: 0.85, stream: VERMOUTH },
  },
  'bevande-barolo': {
    drink: { glass: [0.345, 0.52, 0.16, 0.13], sway: 0.7, bubbles: 0, caustics: 0.22, stream: WINE },
  },
  'bevande-spritz': {
    drink: { glass: [0.56, 0.61, 0.17, 0.18], sway: 0.7, bubbles: 1, caustics: 0.5, stream: PROSECCO },
  },
  'bevande-espresso': {
    drink: { glass: [0.44, 0.35, 0.2, 0.16], sway: 1.1, bubbles: 0, caustics: 0.75, stream: ESPRESSO },
  },
  'intro-hero': { steam: { source: [0.5, 0.52, 0.2], rate: 1.2 } },
};
