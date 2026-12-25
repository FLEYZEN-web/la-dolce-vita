import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { Check, Plus, Sparkles, X, ZoomIn, ZoomOut } from 'lucide-react';
import { Dish, IngredientHotspot, Language } from '../types/menu';
import { ALLERGEN_LABELS, getDishById, getSlideById, UI_COPY } from '../data/menuData';
import { DISH_EFFECTS } from '../data/dishEffects';
import { dishImage, dishSrcSet } from '../data/dishImages';
import { formatPrice } from '../lib/format';
import { RIM, useStage } from '../lib/stage';
import { useDialog } from '../hooks/useDialog';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { soundEngine } from '../utils/sound';
import { CulinaryEffects, CulinaryEffectsHandle } from './CulinaryEffects';

interface MacroCloseUpModalProps {
  dish: Dish | null;
  /** Where the plate was on the slide, so that the close-up can pick it up from there. */
  from: DOMRect | null;
  language: Language;
  onLift: (lifted: boolean) => void;
  onClose: () => void;
  onAdd: (dish: Dish, optionIds?: string[], note?: string) => void;
}

const SOFT = [0.22, 1, 0.36, 1] as const;
const MACRO = 1.9;
/** Callouts keep this far from the sides of the stage. */
const EDGE = 28;
const MAX_ZOOM = 2.6;

/** Words and buttons wait until the plate has landed and leave before it takes off. */
const fade = (delay: number) => ({
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { delay, duration: 0.45 } },
  exit: { opacity: 0, transition: { duration: 0.16 } },
});

const HINT = {
  pour: { en: 'Press and draw on the plate to pour it yourself', ru: 'Зажмите и ведите по тарелке, чтобы полить самому' },
  cheese: { en: 'Grab the cheese and pull', ru: 'Возьмите сыр и потяните' },
  drink: { en: 'Press and stir the glass', ru: 'Зажмите и размешайте напиток' },
  pan: { en: 'Drag to look around', ru: 'Двигайте, чтобы рассмотреть' },
} as const;

export const MacroCloseUpModal: React.FC<MacroCloseUpModalProps> = ({ dish, onLift, ...rest }) => {
  const shown = Boolean(dish);
  useEffect(() => {
    if (shown) onLift(true);
  }, [shown, onLift]);

  return (
    <AnimatePresence onExitComplete={() => onLift(false)}>
      {dish && <CloseUp key={dish.id} dish={dish} {...rest} />}
    </AnimatePresence>
  );
};

interface Layout {
  wide: boolean;
  panel: number;
  sw: number;
  sh: number;
  plate: number;
  cx: number;
  cy: number;
  callouts: boolean;
}

function layoutFor(w: number, h: number): Layout {
  const wide = w >= 900 && w / h >= 1.05;
  if (!wide) {
    const plate = Math.min(w * 1.06, h * (h < 720 ? 0.42 : 0.48), 660);
    return { wide, panel: w, sw: w, sh: plate + 56, plate, cx: w / 2, cy: 46 + plate / 2, callouts: false };
  }
  const panel = w >= 1360 ? 460 : 400;
  const sw = w - panel;
  const roomy = Math.min(h * 0.75, (sw - 404) / RIM);
  const callouts = roomy >= h * 0.5;
  const plate = callouts ? roomy : Math.min(h * 0.66, sw);
  return { wide, panel, sw, sh: h, plate, cx: sw / 2, cy: h * (callouts ? 0.465 : 0.4), callouts };
}

interface Callout {
  spot: IngredientHotspot;
  left: boolean;
  dot: { x: number; y: number };
  y: number;
}

/** Labels live in the margins. On each side they are spread until none touches its neighbour. */
function placeCallouts(spots: IngredientHotspot[], box: Layout): Callout[] {
  const gap = 124;
  const all = spots.map((spot) => ({
    spot,
    left: spot.x === 50 ? spot.align === 'left' : spot.x < 50,
    dot: {
      x: box.cx + (spot.x / 100 - 0.5) * box.plate,
      y: box.cy + (spot.y / 100 - 0.5) * box.plate,
    },
    y: 0,
  }));
  for (const left of [true, false]) {
    const side = all.filter((c) => c.left === left).sort((a, b) => a.dot.y - b.dot.y);
    const mid = side.reduce((sum, c) => sum + c.dot.y, 0) / Math.max(1, side.length);
    side.forEach((c, i) => {
      c.y = side.length === 1 ? c.dot.y - 40 : mid + (i - (side.length - 1) / 2) * Math.max(gap, box.plate * 0.3);
    });
  }
  return all;
}

const onMarker = (target: EventTarget) => target instanceof Element && target.closest('button') !== null;

type CloseUpProps = Omit<MacroCloseUpModalProps, 'dish' | 'onLift'> & { dish: Dish };

const CloseUp: React.FC<CloseUpProps> = ({ dish, from, language, onClose, onAdd }) => {
  const reducedMotion = useReducedMotion();
  const { w, h } = useStage();
  const box = useMemo(() => layoutFor(w, h), [w, h]);
  const ru = language === 'ru';
  const name = dish.name[language];

  const root = useRef<HTMLDivElement | null>(null);
  const fx = useRef<CulinaryEffectsHandle | null>(null);
  const surface = useRef<HTMLDivElement | null>(null);
  const lens = useRef<HTMLDivElement | null>(null);
  const view = useRef({ z: 1, x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef(0);
  const timers = useRef<number[]>([]);

  const [zoomed, setZoomed] = useState(false);
  const [activeId, setActiveId] = useState(dish.hotspots[0]?.id ?? '');
  const [options, setOptions] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [added, setAdded] = useState(false);
  const [paired, setPaired] = useState(false);
  const [finishes, setFinishes] = useState(0);

  useDialog(true, root, onClose);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  const effect = DISH_EFFECTS[dish.id];
  const touchKind = effect?.cheese ? 'cheese' : effect?.drink ? 'drink' : 'pour';
  const pairing = dish.pairingDishId ? getDishById(dish.pairingDishId) : undefined;
  const callouts = useMemo(() => placeCallouts(dish.hotspots, box), [dish.hotspots, box]);
  const active = dish.hotspots.find((s) => s.id === activeId);
  const total = Math.max(
    0,
    dish.price + dish.customizations.reduce((sum, c) => sum + (options.includes(c.id) ? c.priceDelta : 0), 0)
  );

  // Zoom and pan. The lens follows the hand directly and glides only when a button moved it.
  const look = (z: number, x: number, y: number, glide: boolean) => {
    const reach = (box.plate * (z - 1)) / 2;
    const next = {
      z,
      x: Math.max(-reach, Math.min(reach, x)),
      y: Math.max(-reach, Math.min(reach, y)),
    };
    view.current = next;
    const el = lens.current;
    if (el) {
      el.style.transition = glide && !reducedMotion ? 'transform 1s cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
      el.style.transform = `translate3d(${next.x}px, ${next.y}px, 0) scale(${next.z})`;
      el.style.setProperty('--unzoom', String(1 / next.z));
    }
    setZoomed(z > 1.02);
  };

  const lookAt = (spot: { x: number; y: number }, z: number) =>
    look(z, -(spot.x / 100 - 0.5) * box.plate * z, -(spot.y / 100 - 0.5) * box.plate * z, true);

  /** Zoom around a point of the screen, so that it stays under the fingers. */
  const zoomAt = (z: number, clientX: number, clientY: number, glide: boolean) => {
    const rect = surface.current?.getBoundingClientRect();
    if (!rect) return;
    const v = view.current;
    const px = clientX - (rect.left + rect.width / 2 - v.x);
    const py = clientY - (rect.top + rect.height / 2 - v.y);
    const k = z / v.z;
    look(z, px - (px - v.x) * k, py - (py - v.y) * k, glide);
  };

  useEffect(() => {
    look(1, 0, 0, false);
    // A new window size resets the lens; nothing else should.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box]);

  const select = (spot: IngredientHotspot) => {
    soundEngine.playTick();
    setActiveId(spot.id);
    if (view.current.z > 1.02) lookAt(spot, view.current.z);
  };

  const toggleZoom = () => {
    soundEngine.playTick();
    if (view.current.z > 1.02) look(1, 0, 0, true);
    else lookAt(active ?? { x: 50, y: 50 }, MACRO);
  };

  const finish = () => {
    soundEngine.playEffect();
    if (view.current.z > 1.02) look(1, 0, 0, true);
    setFinishes((n) => n + 1);
    fx.current?.finish();
  };

  const toPlate = (e: React.PointerEvent) => {
    const rect = surface.current?.getBoundingClientRect();
    return rect ? ([(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height] as const) : null;
  };

  const spread = () => {
    const [a, b] = Array.from(pointers.current.values());
    return a && b ? { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const marker = onMarker(e.target);
    // Capturing the pointer would swallow the click on a marker.
    if (!marker) e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinch.current = spread()?.d ?? 0;
    if (pinch.current) fx.current?.leave();
    else if (view.current.z <= 1.02 && !marker) {
      const p = toPlate(e);
      if (p) fx.current?.hand(p[0], p[1], true);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // The button was released outside the plate.
    if (e.pointerType === 'mouse' && e.buttons === 0) pointers.current.delete(e.pointerId);
    const last = pointers.current.get(e.pointerId);
    if (last) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const two = spread();
    if (two && pinch.current) {
      zoomAt(Math.max(1, Math.min(MAX_ZOOM, (view.current.z * two.d) / pinch.current)), two.x, two.y, false);
      pinch.current = two.d;
      return;
    }
    if (view.current.z > 1.02) {
      if (last) {
        const v = view.current;
        look(v.z, v.x + e.clientX - last.x, v.y + e.clientY - last.y, false);
      }
      return;
    }
    const p = toPlate(e);
    if (p) fx.current?.hand(p[0], p[1], Boolean(last));
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    pinch.current = 0;
    const p = toPlate(e);
    if (p && e.type === 'pointerup') fx.current?.hand(p[0], p[1], false);
    if (e.type !== 'pointerup' || e.pointerType !== 'mouse') fx.current?.leave();
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!box.wide && !e.ctrlKey) return;
    const z = view.current.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022));
    const next = Math.max(1, Math.min(MAX_ZOOM, z));
    if (next === 1) look(1, 0, 0, false);
    else zoomAt(next, e.clientX, e.clientY, false);
  };

  const toggleOption = (id: string, group?: string) => {
    soundEngine.playTick();
    setOptions((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (group !== 'doneness') return [...prev, id];
      const rivals = dish.customizations.filter((c) => c.group === 'doneness').map((c) => c.id);
      return [...prev.filter((x) => !rivals.includes(x)), id];
    });
  };

  const add = () => {
    if (added) return;
    onAdd(dish, options, note);
    setAdded(true);
    later(onClose, 700);
  };

  const flight =
    from && !reducedMotion
      ? {
          x: from.left + from.width / 2 - box.cx,
          y: from.top + from.height / 2 - box.cy,
          scale: from.width / box.plate,
        }
      : { x: 0, y: 0, scale: 1 };

  const plateBox = {
    width: box.plate,
    height: box.plate,
    left: box.cx - box.plate / 2,
    top: box.cy - box.plate / 2,
  };
  const labelWidth = Math.min(196, (box.sw - box.plate * RIM) / 2 - EDGE - 16);
  const showCallouts = box.callouts && !zoomed;

  const controls = (
    <>
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={toggleZoom}
          aria-label={zoomed ? (ru ? 'Общий план' : 'Full plate') : ru ? 'Макро' : 'Macro'}
          className="button-line shrink-0 !border-ivory/30 max-sm:w-11 max-sm:!px-0"
        >
          {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
          <span className="max-sm:hidden">
            {zoomed ? (ru ? 'Общий план' : 'Full plate') : ru ? 'Макро' : 'Macro'}
          </span>
        </button>
        {effect && !reducedMotion && (
          <button
            type="button"
            onClick={finish}
            className="button-line max-sm:!gap-2.5 max-sm:!px-3 max-sm:!leading-[1.25] max-sm:!tracking-[0.06em] max-sm:!whitespace-normal"
          >
            <Sparkles className="h-4 w-4 shrink-0 text-champagne" />
            {dish.effectLabel[language]}
          </button>
        )}
      </div>
      {!reducedMotion && (
        <p className="mt-3 text-center text-[13px] text-limestone">{HINT[zoomed ? 'pan' : touchKind][language]}</p>
      )}
    </>
  );

  return (
    <m.div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={`${name} — ${UI_COPY.ingredientDecomp[language]}`}
      tabIndex={-1}
      className={`fixed inset-0 z-50 text-ivory ${box.wide ? 'overflow-hidden' : 'luxury-scroll overflow-x-hidden overflow-y-auto'}`}
    >
      <m.div
        className="fixed inset-0 bg-black"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.45, delay: 0.25 } }}
        transition={{ duration: 0.4 }}
      />

      <m.button
        {...fade(0.3)}
        type="button"
        onClick={onClose}
        className="header-button fixed z-[60]"
        style={{ top: 'max(14px, env(safe-area-inset-top))', right: box.wide ? 24 : 8, marginTop: 0 }}
      >
        {UI_COPY.close[language]}
        <X className="h-4 w-4" />
      </m.button>

      {/* Not clipped: the plate flies in from outside. The panels after it cover what a zoom pushes out. */}
      <div
        className={box.wide ? 'absolute inset-y-0 left-0' : 'relative'}
        style={{ width: box.sw, height: box.sh }}
        onWheel={onWheel}
      >
        <m.p
          className="label absolute top-[28px] text-champagne"
          style={{ left: box.wide ? 48 : 20 }}
          initial={{ opacity: 0 }}
          animate={{ opacity: zoomed ? 0 : 1, transition: { delay: zoomed ? 0 : 0.45 } }}
          exit={{ opacity: 0 }}
        >
          {UI_COPY.ingredientDecomp[language]}
        </m.p>

        <m.div
          className="absolute will-change-transform"
          style={plateBox}
          initial={flight}
          animate={{ x: 0, y: 0, scale: 1 }}
          exit={{ ...flight, opacity: from && !reducedMotion ? 1 : 0, transition: { duration: 0.7, ease: SOFT } }}
          transition={{ duration: 0.95, ease: SOFT }}
        >
          <div ref={lens} className="absolute inset-0 will-change-transform">
            <m.div
              key={finishes}
              className="absolute inset-0"
              initial={finishes ? { scale: 0.982 } : false}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 190, damping: 11 }}
            >
              <img
                src={dishImage(dish.id, 1024)}
                srcSet={dishSrcSet(dish.id)}
                sizes={`${Math.round(box.plate * MACRO)}px`}
                width={1024}
                height={1024}
                alt={`${name} — ${dish.subtitle[language]}`}
                className="pointer-events-none block h-full w-full object-contain"
                draggable={false}
              />
            </m.div>
            <CulinaryEffects ref={fx} slug={dish.id} hiRes arrival={false} delay={650} />
            {/* Gestures live above the markers, so a pinch works even when a finger lands on one. */}
            <div
              ref={surface}
              className={`pointer-events-none absolute inset-0 *:pointer-events-auto ${zoomed ? 'cursor-grab touch-none active:cursor-grabbing' : 'touch-pan-y'}`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
              onPointerLeave={() => pointers.current.size === 0 && fx.current?.leave()}
              onDoubleClick={(e) => {
                if (onMarker(e.target)) return;
                if (view.current.z > 1.02) look(1, 0, 0, true);
                else zoomAt(MACRO, e.clientX, e.clientY, true);
              }}
            >
              <div className="absolute inset-0 rounded-full" />
              <m.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { delay: 0.75, duration: 0.4 } }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                className="!pointer-events-none absolute inset-0 *:pointer-events-auto"
              >
                {dish.hotspots.map((spot) => {
                  const on = spot.id === activeId;
                  return (
                    <button
                      key={spot.id}
                      type="button"
                      onClick={() => select(spot)}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && setActiveId(spot.id)}
                      aria-label={spot.name[language]}
                      aria-pressed={on}
                      className="absolute -mt-[22px] -ml-[22px] flex h-11 w-11 items-center justify-center rounded-full"
                      style={{ left: `${spot.x}%`, top: `${spot.y}%`, scale: 'var(--unzoom, 1)' }}
                    >
                      {on && <span className="marker-pulse absolute h-6 w-6 rounded-full border border-champagne" />}
                      <span
                        className={`rounded-full border border-black/50 transition-all duration-300 ${
                          on ? 'h-3 w-3 bg-champagne' : 'h-2.5 w-2.5 bg-ivory'
                        }`}
                      />
                    </button>
                  );
                })}
              </m.div>
            </div>
          </div>
        </m.div>

        {/* Near the lens the plate runs into the dark at the edges, where the words are. */}
        <div aria-hidden="true" className={`macro-fade ${zoomed ? 'opacity-100' : 'opacity-0'}`} data-wide={box.wide || undefined} />

        {box.callouts && (
          <div
            className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${showCallouts ? '' : 'opacity-0'}`}
          >
            {/* Plain boxes, not SVG: Safari repaints an SVG over a WebGL canvas on the CPU. */}
            {callouts.map((c, i) => {
              const end = c.left ? EDGE + labelWidth + 8 : box.sw - EDGE - labelWidth - 8;
              const elbow = end + (c.left ? 34 : -34);
              const y = c.y + 9;
              return [
                { x: c.dot.x, y: c.dot.y, dx: elbow - c.dot.x, dy: y - c.dot.y, delay: 0.8, duration: 0.5 },
                { x: elbow, y, dx: end - elbow, dy: 0, delay: 1.24, duration: 0.24 },
              ].map((seg, j) => (
                <m.span
                  key={`${c.spot.id}-${j}`}
                  aria-hidden="true"
                  className="absolute h-px origin-left bg-champagne"
                  style={{ left: seg.x, top: seg.y, width: Math.hypot(seg.dx, seg.dy), rotate: `${Math.atan2(seg.dy, seg.dx)}rad` }}
                  initial={{ scaleX: 0 }}
                  animate={{
                    scaleX: 1,
                    opacity: c.spot.id === activeId ? 1 : 0.4,
                    transition: {
                      scaleX: { delay: seg.delay + i * 0.12, duration: seg.duration, ease: j ? SOFT : 'easeIn' },
                      opacity: { duration: 0.3 },
                    },
                  }}
                  exit={{ opacity: 0, transition: { duration: 0.15 } }}
                />
              ));
            })}
            {callouts.map((c, i) => (
              <m.button
                key={c.spot.id}
                type="button"
                tabIndex={-1}
                onClick={() => select(c.spot)}
                onPointerEnter={() => setActiveId(c.spot.id)}
                className={`absolute ${c.left ? 'text-right' : 'text-left'} ${showCallouts ? 'pointer-events-auto' : ''}`}
                style={{ width: labelWidth, top: c.y, ...(c.left ? { left: EDGE } : { right: EDGE }) }}
                initial={{ opacity: 0, x: c.left ? 14 : -14 }}
                animate={{ opacity: 1, x: 0, transition: { delay: 1.1 + i * 0.12, duration: 0.5, ease: SOFT } }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
              >
                <SpotText spot={c.spot} language={language} dim={c.spot.id !== activeId} />
              </m.button>
            ))}
          </div>
        )}

        {box.wide && (
          <m.div {...fade(0.5)} className="absolute inset-x-0 bottom-7 flex flex-col items-center">
            {(zoomed || !box.callouts) && active && (
              <div className="mb-4 max-w-[380px] text-center">
                <SpotText spot={active} language={language} />
              </div>
            )}
            {controls}
          </m.div>
        )}
      </div>

      {!box.wide && (
        <m.div {...fade(0.4)} className="relative bg-black px-5 pb-6 sm:px-8">
          {active && (
            <div className="min-h-[74px] text-center" aria-live="polite">
              <SpotText spot={active} language={language} />
            </div>
          )}
          {controls}
        </m.div>
      )}

      <m.div
        className={
          box.wide
            ? 'luxury-scroll absolute inset-y-0 right-0 flex flex-col overflow-y-auto border-l border-ivory/12 bg-black px-9 pt-[76px]'
            : 'relative border-t border-ivory/12 bg-black px-5 pt-7 sm:px-8'
        }
        style={{ width: box.panel }}
        initial={{ opacity: 0, x: box.wide ? 70 : 0 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: box.wide ? 40 : 0, transition: { duration: 0.25 } }}
        transition={{ duration: 0.8, ease: SOFT, delay: 0.18 }}
      >
        <p className="label text-champagne">
          {getSlideById(dish.slideId)?.eyebrow[language]}
        </p>
        <h2 className="font-editorial mt-2 text-[34px] leading-[1.05] sm:text-[40px]">{name}</h2>
        <p className="mt-3 text-[14px] leading-[1.65] text-limestone">{dish.story[language]}</p>

        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-ivory/12 py-4 text-[14px]">
          <div>
            <dt className="label">{UI_COPY.prepTime[language]}</dt>
            <dd className="mt-1 tabular-nums">{dish.prepMinutes} {UI_COPY.min[language]}</dd>
          </div>
          <div>
            <dt className="label">{ru ? 'Энергия' : 'Energy'}</dt>
            <dd className="mt-1 tabular-nums">{dish.calories} {UI_COPY.kcal[language]}</dd>
          </div>
          <div className="col-span-2 flex items-center justify-between gap-4">
            <div>
              <dt className="label">{UI_COPY.sommelierPairing[language]}</dt>
              <dd className="mt-1 text-champagne">{dish.pairing[language]}</dd>
            </div>
            {pairing && (
              <button
                type="button"
                onClick={() => {
                  onAdd(pairing);
                  setPaired(true);
                  later(() => setPaired(false), 1500);
                }}
                className="button-line shrink-0 !px-4"
                aria-label={`${UI_COPY.addToOrder[language]}: ${pairing.name[language]}, ${formatPrice(pairing.price)}`}
              >
                {paired ? <Check className="h-4 w-4 text-champagne" /> : <Plus className="h-4 w-4 text-champagne" />}
                <span className="tabular-nums">{paired ? UI_COPY.added[language] : formatPrice(pairing.price)}</span>
              </button>
            )}
          </div>
        </dl>

        <h3 className="label mt-6">{UI_COPY.allergens[language]}</h3>
        <p className="mt-1.5 text-[14px]">
          {dish.allergens.length === 0
            ? UI_COPY.allergenFree[language]
            : dish.allergens.map((code) => ALLERGEN_LABELS[code][language]).join(', ')}
        </p>

        {dish.customizations.length > 0 && (
          <div className="mt-6" role="group" aria-label={UI_COPY.customization[language]}>
            <h3 className="label">{UI_COPY.customization[language]}</h3>
            <div className="mt-2 divide-y divide-ivory/12 border-y border-ivory/12">
              {dish.customizations.map((opt) => {
                const on = options.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggleOption(opt.id, opt.group)}
                    className={`flex min-h-[48px] w-full items-center gap-3 text-left text-[14px] transition-colors hover:text-champagne ${
                      on ? 'text-ivory' : 'text-limestone'
                    }`}
                  >
                    <span
                      className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center border transition-colors ${
                        on ? 'border-champagne bg-champagne text-black' : 'border-ivory/40 text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span className="flex-1 leading-snug">{opt.label[language]}</span>
                    <span className="shrink-0 text-[13px] text-champagne tabular-nums">
                      {opt.priceDelta === 0
                        ? ru ? 'Бесплатно' : 'Free'
                        : `${opt.priceDelta > 0 ? '+' : '−'}${formatPrice(Math.abs(opt.priceDelta))}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <label htmlFor="chef-note" className="label mt-6 block">
          {ru ? 'Пожелание для кухни' : 'Note for the chef'}
        </label>
        <input
          id="chef-note"
          type="text"
          maxLength={160}
          autoComplete="off"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={ru ? 'Без чеснока, соус отдельно' : 'No garlic, sauce on the side'}
          className="field"
        />

        <div className="sticky bottom-0 mt-auto bg-black pt-6">
          <div className="flex items-center justify-between gap-4 border-t border-ivory/15 pt-4 pb-[max(20px,env(safe-area-inset-bottom))]">
            <p>
              <span className="label block">{ru ? 'Итого' : 'Total'}</span>
              <span className="price text-[32px] leading-none">{formatPrice(total)}</span>
            </p>
            <button type="button" onClick={add} data-added={added || undefined} className="button-solid">
              <span>{added ? UI_COPY.added[language] : UI_COPY.addToOrder[language]}</span>
              {added ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </m.div>
    </m.div>
  );
};

const SpotText: React.FC<{ spot: IngredientHotspot; language: Language; dim?: boolean }> = ({ spot, language, dim }) => (
  <span className={`block transition-opacity duration-300 ${dim ? 'opacity-85' : ''}`}>
    <span className="font-editorial block text-[19px] leading-[1.15] text-ivory">{spot.name[language]}</span>
    <span className="mt-1 block text-[13px] leading-snug text-champagne">{spot.origin[language]}</span>
    <span className="block text-[13px] leading-snug text-limestone">{spot.note[language]}</span>
  </span>
);
