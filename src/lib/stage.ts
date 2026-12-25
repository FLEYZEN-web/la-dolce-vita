import { useSyncExternalStore } from 'react';

/**
 * All screen geometry in one place. The headline is a magazine masthead: it runs the full width and
 * the plate covers only its lower half, so the word stays readable at every size.
 */
export interface Stage {
  w: number;
  h: number;
  /** Copy sits beside the plate (true) or below it. */
  wide: boolean;
  /** A phone on its side. */
  low: boolean;
  /** An upright phone without room for every line of copy. */
  short: boolean;
  gutter: number;
  plate: number;
  cx: number;
  cy: number;
  /** How far the previous plate (left) and the next one (right) sit from the center. */
  sideLeft: number;
  sideRight: number;
  sideY: number;
  sideScale: number;
  mastTop: number;
  mastLeft: number;
  mastCap: number;
  mastWidth: number;
  mastStretch: number;
  copyWidth: number;
  /** The column beside the plate is too narrow for a widely tracked label on one line. */
  tightLabel: boolean;
}

/** The rim of the plate as a share of its square photograph. */
export const RIM = 0.864;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function computeStage(w: number, h: number): Stage {
  const low = h < 520 && w >= 520 && w / h >= 1.05;
  const wide = low || (w >= 700 && w / h >= 1.05);
  const gutter = w >= 1024 ? 48 : w >= 640 ? 32 : 20;
  const mastWidth = w - gutter * 2;

  if (low) {
    // Too little height to stack anything: the copy gets its own column and the headline starts after it.
    const copyWidth = clamp(w * 0.34, 212, 320);
    const mastLeft = gutter + copyWidth + 24;
    const width = w - mastLeft - gutter;
    const mastTop = 58;
    const mastCap = h * 0.3;
    const rimTop = mastTop + mastCap * 0.5;
    const rim = Math.min(h - 48 - rimTop, width * 0.8);
    const plate = rim / RIM;
    // The dish counter sits in the bottom right corner, so on a narrow screen the plate steps aside.
    const cx = Math.max(mastLeft + rim / 2, Math.min(mastLeft + width / 2, w - gutter - 140 - rim * 0.39));
    return {
      w, h, wide, low, short: false, gutter, plate, cx,
      cy: rimTop + rim / 2,
      sideLeft: cx + (rim * 0.44) / 2 - gutter + 10,
      sideRight: w - gutter * 0.4 - (rim * 0.44) / 2 - cx,
      sideY: 0,
      sideScale: 0.44,
      mastTop, mastLeft, mastCap, mastWidth: width,
      mastStretch: 1.32,
      copyWidth,
      tightLabel: false,
    };
  }

  if (wide) {
    const mastTop = clamp(h * 0.115, 84, 128);
    const mastCap = h * 0.3;
    const plate = Math.min(h * 0.625, w * 0.47, 760);
    const cy = Math.min(h * 0.565, h - 82 - plate / 2);
    const cx = Math.max(w * 0.54, gutter + 300 + plate / 2);
    const copyWidth = clamp(cx - plate / 2 - gutter - 24, 260, 430);
    return {
      w, h, wide, low, short: false, gutter, plate, cx, cy,
      // The copy owns the left side: the previous plate only shows its rim in the margin there.
      sideLeft: cx + (plate * RIM * 0.44) / 2 - gutter + 10,
      sideRight: w - gutter * 0.4 - (plate * RIM * 0.44) / 2 - cx,
      sideY: plate * 0.02,
      sideScale: 0.44,
      mastTop, mastLeft: gutter, mastCap, mastWidth,
      mastStretch: 1.32,
      copyWidth,
      tightLabel: copyWidth < 350,
    };
  }

  const phone = w < 640;
  const short = h < 720;
  const mastTop = short ? 88 : phone ? 96 : 118;
  const mastCap = h * (phone ? 0.15 : 0.17);
  // What the copy below needs when the dish name takes two lines.
  const copy = phone ? (short ? 264 : 312) : 372;
  const rimTop = mastTop + mastCap * 0.64;
  const room = h - copy - rimTop - 8;
  const rim = Math.max(150, Math.min(w * 0.92, room));
  const plate = rim / RIM;
  const side = w / 2 + (plate * RIM * 0.4) / 2 + 24;
  return {
    w, h, wide, low, short, gutter, plate,
    cx: w / 2,
    cy: rimTop + rim / 2 + Math.max(0, room - rim) * 0.2,
    sideLeft: side,
    sideRight: side,
    sideY: plate * 0.2,
    sideScale: 0.4,
    mastTop, mastLeft: gutter, mastCap, mastWidth,
    mastStretch: 2.05,
    copyWidth: w - gutter * 2,
    tightLabel: false,
  };
}

let current: Stage | null = null;
const listeners = new Set<() => void>();

function read(): Stage {
  const w = document.documentElement.clientWidth || window.innerWidth;
  const h = window.innerHeight;
  if (!current || current.w !== w || current.h !== h) current = computeStage(w, h);
  return current;
}

function subscribe(listener: () => void): () => void {
  const onResize = () => listeners.forEach((l) => l());
  if (listeners.size === 0) {
    window.addEventListener('resize', onResize);
    stop = () => window.removeEventListener('resize', onResize);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stop();
  };
}

let stop = () => {};

export const useStage = (): Stage => useSyncExternalStore(subscribe, read);
