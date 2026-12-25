import React, { useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { Language } from '../types/menu';
import { UI_COPY } from '../data/menuData';
import { dishImage, dishSrcSet, HERO_SIZES, HERO_SLUG } from '../data/dishImages';

const SESSION_KEY = 'ldv_preloader_seen_v1';

export function shouldPreload(): boolean {
  try {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !sessionStorage.getItem(SESSION_KEY);
  } catch {
    return false;
  }
}

interface EditorialPreloaderProps {
  language: Language;
  active: boolean;
  onDone: () => void;
}

/** Waits for what the first frame really needs, the typefaces and the hero plate, and no longer. */
export const EditorialPreloader: React.FC<EditorialPreloaderProps> = ({ language, active, onDone }) => {
  const [progress, setProgress] = useState(0.12);

  useEffect(() => {
    if (!active) return;
    let live = true;
    const bump = (to: number) => () => {
      if (live) setProgress((p) => Math.max(p, to));
    };
    const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
    const hero = new Image();
    hero.sizes = HERO_SIZES;
    hero.srcset = dishSrcSet(HERO_SLUG);
    hero.src = dishImage(HERO_SLUG, 640);
    const ready = Promise.allSettled([
      document.fonts.ready.then(bump(0.5)),
      hero.decode().then(bump(0.85)),
      pause(650),
    ]);
    Promise.race([ready, pause(2600)])
      .then(bump(1))
      .then(() => pause(240))
      .then(() => {
        if (!live) return;
        try {
          sessionStorage.setItem(SESSION_KEY, '1');
        } catch {
          // Private mode: the preloader will simply play again.
        }
        onDone();
      });
    return () => {
      live = false;
    };
  }, [active, onDone]);

  return (
    <AnimatePresence>
      {active && (
        <m.div
          aria-hidden="true"
          exit={{ y: '-100%' }}
          transition={{ duration: 0.85, ease: [0.76, 0, 0.18, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black px-6 text-center"
        >
          <span className="label text-champagne">{UI_COPY.cityStamp[language]}</span>
          <span className="font-editorial mt-3 text-[34px] tracking-[0.2em] text-ivory sm:text-[46px]">
            LA DOLCE VITA
          </span>
          <span className="mt-8 h-px w-44 bg-ivory/15">
            <span
              className="block h-full origin-left bg-champagne transition-transform duration-500 ease-out"
              style={{ transform: `scaleX(${progress})` }}
            />
          </span>
        </m.div>
      )}
    </AnimatePresence>
  );
};
