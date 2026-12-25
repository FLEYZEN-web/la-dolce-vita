import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { claimFx, FxClaim } from '../fx/engine';
import { DISH_EFFECTS } from '../data/dishEffects';
import { useReducedMotion } from '../hooks/useReducedMotion';

export interface CulinaryEffectsHandle {
  finish(): void;
  hand(x: number, y: number, down: boolean): void;
  leave(): void;
}

interface CulinaryEffectsProps {
  slug: string;
  /** Milliseconds before the effect fades in, so it never competes with a moving plate. */
  delay?: number;
  /** Let the first light pour play when the plate arrives. */
  arrival?: boolean;
  hiRes?: boolean;
  ref?: React.Ref<CulinaryEffectsHandle>;
}

/** Living food: steam, oil, sauces, molten cheese and drinks, drawn by the shared WebGL engine. */
export const CulinaryEffects: React.FC<CulinaryEffectsProps> = ({
  slug,
  delay = 620,
  arrival = true,
  hiRes = false,
  ref,
}) => {
  const reducedMotion = useReducedMotion();
  const host = useRef<HTMLSpanElement | null>(null);
  const claim = useRef<FxClaim | null>(null);

  useEffect(() => {
    const effect = DISH_EFFECTS[slug];
    if (reducedMotion || !effect || !host.current) return;
    const own = claimFx({ host: host.current, slug, effect, hiRes, arrival, delay });
    claim.current = own;
    return () => {
      claim.current = null;
      own?.release();
    };
  }, [slug, delay, arrival, hiRes, reducedMotion]);

  useImperativeHandle(ref, () => ({
    finish: () => claim.current?.finish(),
    hand: (x, y, down) => claim.current?.hand(x, y, down),
    leave: () => claim.current?.leave(),
  }));

  return <span ref={host} aria-hidden="true" className="pointer-events-none absolute inset-0 block" />;
};
