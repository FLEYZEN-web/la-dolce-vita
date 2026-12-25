import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { Dish, Language } from '../types/menu';
import { dishImage, dishSrcSet, isTopView } from '../data/dishImages';
import { pointer } from '../lib/pointer';
import { Stage } from '../lib/stage';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { CulinaryEffects } from './CulinaryEffects';

/**
 * The plates sit on one continuous ring. Its position is a single number driven by a spring, so a
 * click, a key, a swipe and a flick all move the same object and can interrupt each other.
 */

interface PlateCarouselProps {
  dishes: Dish[];
  index: number;
  language: Language;
  stage: Stage;
  /** The active plate is shown by the close-up right now. */
  lifted: boolean;
  onStep: (delta: number) => void;
  onInspect: (dish: Dish, from: DOMRect) => void;
}

const STIFFNESS = 58;
const DAMPING = 14.2;
const SUBSTEP = 1 / 240;

const wrap = (v: number, n: number) => ((((v + n / 2) % n) + n) % n) - n / 2;
const mod = (v: number, n: number) => ((v % n) + n) % n;

export const PlateCarousel: React.FC<PlateCarouselProps> = ({
  dishes,
  index,
  language,
  stage,
  lifted,
  onStep,
  onInspect,
}) => {
  const reducedMotion = useReducedMotion();
  const plates = useRef<(HTMLButtonElement | null)[]>([]);
  const shades = useRef<(HTMLSpanElement | null)[]>([]);
  const tilts = useRef<(HTMLSpanElement | null)[]>([]);
  const ring = useRef({ p: index, v: 0, target: index, raf: 0, last: 0 });
  const drag = useRef<{ id: number; x: number; y: number; p: number; active: boolean; t: number; lastX: number; v: number } | null>(null);
  const suppressClick = useRef(false);
  const n = dishes.length;
  /** Pixels of drag for one plate. */
  const reach = Math.min(stage.sideLeft, stage.sideRight);

  const place = useCallback(() => {
    const { p } = ring.current;
    for (let i = 0; i < n; i++) {
      const el = plates.current[i];
      if (!el) continue;
      const d = wrap(i - p, n);
      const a = Math.abs(d);
      const near = Math.min(a, 1);
      const eased = near * near * (3 - 2 * near);
      const x = d * (d < 0 ? stage.sideLeft : stage.sideRight);
      const y = stage.sideY * eased;
      const scale = 1 - (1 - stage.sideScale) * eased - Math.max(0, a - 1) * 0.08;
      // Plates seen from above roll along the table. A glass only leans.
      const roll = d * (isTopView(dishes[i].id) ? 128 : 13);
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${roll.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      const fade = a > 1.5 ? 0 : a > 1.1 ? 1 - (a - 1.1) / 0.4 : 1;
      el.style.opacity = fade.toFixed(3);
      el.style.visibility = fade <= 0 ? 'hidden' : 'visible';
      el.style.zIndex = String(10 - Math.round(a * 4));
      const shade = shades.current[i];
      if (shade) shade.style.opacity = (0.56 * eased).toFixed(3);
    }
  }, [dishes, n, stage]);

  const run = useCallback(() => {
    const r = ring.current;
    if (r.raf) return;
    r.last = 0;
    const tick = (now: number) => {
      const dt = r.last ? Math.min((now - r.last) / 1000, 0.05) : 1 / 60;
      r.last = now;
      if (!drag.current?.active) {
        for (let left = dt; left > 0; left -= SUBSTEP) {
          const step = Math.min(left, SUBSTEP);
          r.v += (-(r.p - r.target) * STIFFNESS - r.v * DAMPING) * step;
          r.p += r.v * step;
        }
      }
      const done = !drag.current?.active && Math.abs(r.p - r.target) < 0.0004 && Math.abs(r.v) < 0.004;
      if (done) {
        r.p = r.target;
        r.v = 0;
      }
      place();
      r.raf = done || drag.current?.active ? 0 : requestAnimationFrame(tick);
    };
    r.raf = requestAnimationFrame(tick);
  }, [place]);

  useLayoutEffect(place, [place]);

  useEffect(() => {
    const r = ring.current;
    const delta = wrap(index - mod(r.target, n), n);
    if (Math.abs(delta) < 0.5) return;
    // Two steps away in a ring of four is a tie: keep going the way the ring already moves.
    r.target += Math.abs(delta) === n / 2 && r.v < 0 ? -Math.abs(delta) : delta;
    if (reducedMotion) {
      r.p = r.target;
      r.v = 0;
      place();
    } else run();
  }, [index, n, place, reducedMotion, run]);

  useEffect(() => {
    const r = ring.current;
    return () => {
      cancelAnimationFrame(r.raf);
      r.raf = 0;
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    return pointer.subscribe((x, y) => {
      const el = tilts.current[index];
      if (el) {
        el.style.transform = `perspective(1100px) translate3d(${x * 16}px, ${y * 11}px, 0) rotateX(${-y * 4.5}deg) rotateY(${x * 5.5}deg)`;
      }
    });
  }, [index, reducedMotion]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (n < 2 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    suppressClick.current = false;
    drag.current = {
      id: e.pointerId, x: e.clientX, y: e.clientY, p: ring.current.p, active: false, t: e.timeStamp, lastX: e.clientX, v: 0,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.active) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        drag.current = null;
        return;
      }
      if (Math.abs(dx) < 8) return;
      d.active = true;
      d.x = e.clientX;
      d.p = ring.current.p;
      suppressClick.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      cancelAnimationFrame(ring.current.raf);
      ring.current.raf = 0;
    }
    const span = Math.max(1, e.timeStamp - d.t);
    d.v = d.v * 0.6 + ((-(e.clientX - d.lastX) / reach) * (1000 / span)) * 0.4;
    d.t = e.timeStamp;
    d.lastX = e.clientX;
    ring.current.p = d.p - (e.clientX - d.x) / reach;
    if (!reducedMotion) place();
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.active) return;
    const r = ring.current;
    const flick = e.timeStamp - d.t < 90 ? d.v : 0;
    const start = Math.round(d.p);
    const aim = r.p + flick * 0.17;
    const threshold = Math.abs(aim - start) > 0.22 ? Math.sign(aim - start) * Math.max(1, Math.abs(Math.round(aim - start))) : 0;
    const steps = Math.max(-2, Math.min(2, threshold));
    r.v = flick;
    r.target = start + steps;
    if (steps !== 0) onStep(steps);
    if (reducedMotion) {
      r.p = r.target;
      place();
    } else run();
  };

  return (
    <div
      className="absolute inset-0 touch-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={(e) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {dishes.map((dish, i) => {
        const d = wrap(i - index, n);
        const active = i === index;
        const side = active ? 0 : Math.abs(d) <= 1 ? Math.sign(d) : null;
        const name = dish.name[language];
        const label = active
          ? language === 'ru' ? `Крупный план: ${name}` : `Close-up: ${name}`
          : side === -1
          ? language === 'ru' ? `Предыдущее блюдо: ${name}` : `Previous dish: ${name}`
          : language === 'ru' ? `Следующее блюдо: ${name}` : `Next dish: ${name}`;
        const cursor = active
          ? language === 'ru' ? 'Детали' : 'Inspect'
          : side === -1 ? (language === 'ru' ? 'Назад' : 'Prev') : language === 'ru' ? 'Далее' : 'Next';
        return (
          <button
            key={dish.id}
            ref={(el) => {
              plates.current[i] = el;
            }}
            type="button"
            aria-label={label}
            aria-hidden={side === null || undefined}
            tabIndex={side === null ? -1 : 0}
            data-cursor={cursor}
            data-active={active || undefined}
            onClick={(e) => {
              if (active) onInspect(dish, e.currentTarget.getBoundingClientRect());
              else if (side) onStep(side);
            }}
            className="plate"
            style={{
              width: stage.plate,
              height: stage.plate,
              left: stage.cx - stage.plate / 2,
              top: stage.cy - stage.plate / 2,
            }}
          >
            <span
              ref={(el) => {
                tilts.current[i] = el;
              }}
              className={`plate-tilt ${active && lifted ? 'opacity-0' : ''}`}
            >
              <span className="plate-shadow" />
              <img
                src={dishImage(dish.id, 640)}
                srcSet={dishSrcSet(dish.id)}
                sizes={`${Math.round(stage.plate)}px`}
                width={1024}
                height={1024}
                decoding="async"
                fetchPriority={active ? 'high' : 'low'}
                alt={active ? `${name} — ${dish.subtitle[language]}` : ''}
                className="relative block h-full w-full object-contain"
                draggable={false}
              />
              {active && <CulinaryEffects slug={dish.id} />}
              <span
                ref={(el) => {
                  shades.current[i] = el;
                }}
                className="plate-shade"
              />
            </span>
          </button>
        );
      })}
    </div>
  );
};
