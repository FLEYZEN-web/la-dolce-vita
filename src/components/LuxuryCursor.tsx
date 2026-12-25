import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

/** A thin ring that trails the cursor and opens into a lens with a word over the plates. */
export const LuxuryCursor: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const ring = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<'hidden' | 'idle' | 'link'>('hidden');
  const [label, setLabel] = useState('');
  const enabled = !reducedMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  useEffect(() => {
    if (!enabled) return;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let raf = 0;
    let last = 0;
    let seen = false;

    const read = (el: Element | null) => {
      const host = el?.closest<HTMLElement>('[data-cursor]');
      setLabel(host?.dataset.cursor ?? '');
      setMode(el?.closest('button, a, input, select, label') ? 'link' : 'idle');
    };
    const tick = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      const k = 1 - Math.exp(-dt * 15);
      x += (tx - x) * k;
      y += (ty - y) * k;
      if (ring.current) ring.current.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) < 0.1 ? 0 : requestAnimationFrame(tick);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX;
      ty = e.clientY;
      if (!seen) {
        x = tx;
        y = ty;
        seen = true;
      }
      read(e.target instanceof Element ? e.target : null);
      if (!raf) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    };
    // A click may replace what is under the cursor, so look again once the new view has settled.
    let timer = 0;
    const onClick = () => {
      setLabel('');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => read(document.elementFromPoint(tx, ty)), 700);
    };
    const onLeave = () => setMode('hidden');

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('click', onClick);
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('click', onClick);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div ref={ring} aria-hidden="true" className="cursor-ring" data-mode={mode} data-lens={label ? '' : undefined}>
      <span>{label}</span>
    </div>
  );
};
