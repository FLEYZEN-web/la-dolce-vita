import { useEffect, useRef } from 'react';

interface WheelSteps {
  enabled: boolean;
  onVertical: (dir: 1 | -1) => void;
  onHorizontal: (dir: 1 | -1) => void;
}

const LOCK_VERTICAL = 900;
const LOCK_HORIZONTAL = 380;

/**
 * One gesture, one step. A trackpad keeps sending events for a second after the fingers have left,
 * so after a step the tail is ignored until the push gets stronger again or there is a pause.
 */
export function useWheelSteps({ enabled, onVertical, onHorizontal }: WheelSteps): void {
  const handlers = useRef({ onVertical, onHorizontal });
  useEffect(() => {
    handlers.current = { onVertical, onHorizontal };
  });

  useEffect(() => {
    if (!enabled) return;
    let lockedUntil = 0;
    let lastAt = 0;
    let lastSize = 0;
    let sum = 0;
    let spent = false;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const unit = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? 400 : 1;
      const delta = (horizontal ? e.deltaX : e.deltaY) * unit;
      // Keep the browser from reading a sideways swipe as "back".
      if (horizontal) e.preventDefault();

      const now = e.timeStamp;
      const size = Math.abs(delta);
      const paused = now - lastAt > 150;
      const pushed = size > lastSize * 1.4 + 8;
      const notch = size >= 100 && size === lastSize;
      if (paused || Math.sign(sum) !== Math.sign(delta)) sum = 0;
      if (paused || pushed || notch) spent = false;
      lastAt = now;
      lastSize = size;
      if (now < lockedUntil || spent) return;

      sum += delta;
      if (Math.abs(sum) < 36) return;
      const dir = sum > 0 ? 1 : -1;
      sum = 0;
      spent = true;
      lockedUntil = now + (horizontal ? LOCK_HORIZONTAL : LOCK_VERTICAL);
      if (horizontal) handlers.current.onHorizontal(dir);
      else handlers.current.onVertical(dir);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, [enabled]);
}
