import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

/**
 * Minimalist desktop-only editorial cursor follower:
 * - Whisper-thin champagne ring smoothly trailing the pointer at 60fps
 * - Morphs into a crisp circular lens ("INSPECT", "EXPLORE", "PREV", "NEXT") on elements with [data-cursor]
 */
export const LuxuryCursor: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [label, setLabel] = useState<string | null>(null);
  const [interactive, setInteractive] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return;
    const finePointer = window.matchMedia?.('(pointer: fine)').matches;
    if (!finePointer) return;
    setEnabled(true);

    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      setVisible(true);

      const el = e.target as HTMLElement | null;
      const cursorHost = el?.closest?.('[data-cursor]') as HTMLElement | null;
      const nextLabel = cursorHost?.getAttribute('data-cursor') || null;
      setLabel((prev) => (prev === nextLabel ? prev : nextLabel));

      const isClickable = Boolean(el?.closest?.('button, a, input, select, [role="button"]'));
      setInteractive((prev) => (prev === isClickable ? prev : isClickable));
    };

    const onLeave = () => setVisible(false);

    const tick = () => {
      currentX += (targetX - currentX) * 0.18;
      currentY += (targetY - currentY) * 0.18;

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`;
      }
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  if (!enabled || reducedMotion) return null;

  const hasLabel = Boolean(label);

  return (
    <>
      {/* Trailing Champagne Editorial Ring / Lens */}
      <div
        ref={ringRef}
        aria-hidden="true"
        className={`pointer-events-none fixed top-0 left-0 z-[90] flex items-center justify-center rounded-full border transition-[width,height,background-color,border-color,opacity] duration-200 ease-out ${
          visible ? 'opacity-100' : 'opacity-0'
        } ${
          hasLabel
            ? 'h-16 w-16 border-[#C8A97E]/80 bg-black/75 backdrop-blur-sm'
            : interactive
            ? 'h-9 w-9 border-[#C8A97E]/75 bg-[#C8A97E]/5'
            : 'h-7 w-7 border-[#F5F0E8]/28 bg-transparent'
        }`}
      >
        {hasLabel && (
          <span className="text-[8px] font-medium tracking-[0.22em] text-[#F5F0E8] uppercase">
            {label}
          </span>
        )}
      </div>

      {/* Precision Center Point */}
      <div
        ref={dotRef}
        aria-hidden="true"
        className={`pointer-events-none fixed top-0 left-0 z-[90] h-1 w-1 rounded-full bg-[#C8A97E] transition-opacity duration-150 ${
          visible && !hasLabel ? 'opacity-90' : 'opacity-0'
        }`}
      />
    </>
  );
};
