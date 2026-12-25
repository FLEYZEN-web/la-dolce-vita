import React, { useEffect, useMemo, useRef } from 'react';
import * as m from 'motion/react-m';
import type { Variants } from 'motion/react';
import { Language } from '../types/menu';
import { pointer } from '../lib/pointer';
import { Stage } from '../lib/stage';
import { useReducedMotion } from '../hooks/useReducedMotion';

/** Vertical metrics of the two display faces, in em, read from the font files. */
const FACE = {
  en: { cap: 0.859, capTop: 0.0645, space: 0.2 },
  ru: { cap: 0.81, capTop: 0.142, space: 0.24 },
} as const;

/** Exact advance width of every headline, in em. It lets the word fit without measuring the DOM. */
const ADVANCE: Record<string, number> = {
  'LA DOLCE VITA': 5.191, ANTIPASTI: 3.647, PASTA: 2.3, SECONDI: 3.051, PIZZA: 2.005, DOLCI: 2.078, BEVANDE: 3.248,
  'ДОЛЬЧЕ ВИТА': 5.977, АНТИПАСТИ: 4.95, ПАСТА: 2.715, ОСНОВНОЕ: 4.576, ПИЦЦА: 3.1, ДЕСЕРТЫ: 3.997, НАПИТКИ: 3.963,
};

const letter: Variants = {
  enter: ({ dir }: { dir: number }) => ({ y: dir >= 0 ? '112%' : '-112%' }),
  center: { y: '0%' },
  exit: ({ dir }: { dir: number }) => ({ y: dir >= 0 ? '-112%' : '112%' }),
};

interface MastheadProps {
  text: string;
  /** Second line of the category name, such as "& Risotto". */
  sub?: string;
  language: Language;
  stage: Stage;
  direction: number;
}

/** Drawing only. The heading itself is the single <h1> in App, which survives slide changes. */
export const Masthead: React.FC<MastheadProps> = ({ text, sub, language, stage, direction }) => {
  const reducedMotion = useReducedMotion();
  const drift = useRef<HTMLDivElement | null>(null);
  const face = FACE[language];
  const letters = useMemo(() => Array.from(text), [text]);

  const fit = useMemo(() => {
    const em = ADVANCE[text] ?? text.length * 0.55;
    const size = Math.min(stage.mastWidth / em, stage.mastCap / face.cap);
    const stretch = Math.min(stage.mastStretch, Math.max(1, stage.mastCap / (size * face.cap)));
    // Below a phone's header short words move down, so the plate overlaps all of them.
    const drop = stage.wide ? 0 : (stage.mastCap - size * face.cap * stretch) * 0.6;
    return { size, stretch, width: em * size, top: stage.mastTop + drop - face.capTop * size * stretch };
  }, [face, stage, text]);

  useEffect(() => {
    if (reducedMotion) return;
    return pointer.subscribe((x, y) => {
      if (drift.current) drift.current.style.transform = `translate3d(${-x * 14}px, ${-y * 8}px, 0)`;
    });
  }, [reducedMotion]);

  return (
    <div
      ref={drift}
      aria-hidden="true"
      className="pointer-events-none absolute z-10 will-change-transform"
      style={{ top: fit.top, left: stage.mastLeft + (stage.mastWidth - fit.width) / 2 }}
    >
      <div
        className="masthead"
        lang={language}
        style={{ fontSize: fit.size, transform: `scaleY(${fit.stretch})` }}
      >
        <span className="masthead-mask">
          {letters.map((char, i) => (
            <m.span
              key={`${char}-${i}`}
              custom={{ dir: direction }}
              variants={reducedMotion ? undefined : letter}
              transition={{ duration: 0.92, delay: i * 0.026, ease: [0.76, 0, 0.18, 1] }}
              className="inline-block will-change-transform"
            >
              {char === ' ' ? '\u00a0' : char}
            </m.span>
          ))}
        </span>
      </div>
      {sub && (stage.mastWidth - fit.width) / 2 > 34 && (
        <m.span
          aria-hidden="true"
          variants={{
            enter: { opacity: 0 },
            center: { opacity: 1, transition: { delay: 0.7, duration: 0.6 } },
            exit: { opacity: 0, transition: { duration: 0.2 } },
          }}
          className="masthead-sub"
          style={{ top: stage.mastTop - fit.top + stage.mastCap * 0.5 }}
        >
          {sub}
        </m.span>
      )}
    </div>
  );
};
