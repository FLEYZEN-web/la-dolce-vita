import React, { useEffect, useRef } from 'react';
import * as m from 'motion/react-m';
import type { Variants } from 'motion/react';
import { ArrowDownRight, Calendar } from 'lucide-react';
import { Language } from '../types/menu';
import { SLIDES, UI_COPY } from '../data/menuData';
import { dishImage, dishSrcSet, HERO_SIZES, HERO_SLUG } from '../data/dishImages';
import { pointer } from '../lib/pointer';
import { Stage } from '../lib/stage';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { copyVariants, tableVariants } from './CategorySlideView';
import { CulinaryEffects } from './CulinaryEffects';
import { Masthead } from './Masthead';

interface IntroSlideProps {
  language: Language;
  stage: Stage;
  direction: number;
  onExplore: () => void;
  onReserve: () => void;
}

/** On arrival the plate also turns, as if a waiter had just set it down. */
const turn: Variants = {
  enter: { rotate: -46, scale: 0.86 },
  center: { rotate: 0, scale: 1, transition: { duration: 1.5, ease: [0.22, 1, 0.36, 1], delay: 0.1 } },
  exit: { rotate: 0, scale: 1 },
};

export const IntroSlide: React.FC<IntroSlideProps> = ({ language, stage, direction, onExplore, onReserve }) => {
  const reducedMotion = useReducedMotion();
  const tilt = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (reducedMotion) return;
    return pointer.subscribe((x, y) => {
      if (tilt.current) {
        tilt.current.style.transform = `perspective(1100px) translate3d(${x * 18}px, ${y * 12}px, 0) rotateX(${-y * 4.5}deg) rotateY(${x * 5.5}deg)`;
      }
    });
  }, [reducedMotion]);

  return (
    <section
      aria-label={language === 'ru' ? 'Вступление — Ла Дольче Вита' : 'Introduction — La Dolce Vita'}
      className="absolute inset-0 overflow-hidden"
    >
      <Masthead
        text={SLIDES[0].backdropWord[language]}
        language={language}
        stage={stage}
        direction={direction}
      />

      <m.div
        custom={{ dir: direction, h: stage.h }}
        variants={reducedMotion ? undefined : tableVariants}
        className="absolute inset-0 z-20 will-change-transform"
      >
        <m.div
          variants={reducedMotion ? undefined : turn}
          className="absolute"
          style={{
            width: stage.plate,
            height: stage.plate,
            left: stage.cx - stage.plate / 2,
            top: stage.cy - stage.plate / 2,
          }}
        >
          <button
            type="button"
            onClick={onExplore}
            data-cursor={language === 'ru' ? 'Меню' : 'Menu'}
            aria-label={UI_COPY.exploreMenu[language]}
            className="plate-link block h-full w-full rounded-full"
          >
            <span ref={tilt} className="plate-tilt">
              <span className="plate-shadow" />
              <img
                src={dishImage(HERO_SLUG, 640)}
                srcSet={dishSrcSet(HERO_SLUG)}
                sizes={HERO_SIZES}
                width={1024}
                height={1024}
                fetchPriority="high"
                alt={
                  language === 'ru'
                    ? 'Фирменные тальолини с чёрным трюфелем из Норчи на матовой чёрной тарелке'
                    : 'Signature tagliolini with shaved black Norcia truffle on a matte black plate'
                }
                className="relative block h-full w-full object-contain"
                draggable={false}
              />
              <CulinaryEffects slug={HERO_SLUG} delay={900} />
            </span>
          </button>
        </m.div>
      </m.div>

      <m.div variants={copyVariants} className="pointer-events-none absolute inset-0 z-30">
        <div
          className="pointer-events-auto absolute"
          style={{ left: stage.gutter, width: stage.copyWidth, bottom: stage.low ? 52 : stage.wide ? 84 : 72 }}
        >
          <p className={`label flex items-center whitespace-nowrap ${stage.tightLabel ? 'gap-2 tracking-[0.07em]' : 'gap-3'} ${stage.h < 350 ? 'hidden' : ''}`}>
            <span className="text-champagne">{UI_COPY.cityStamp[language]}</span>
            {!stage.low && <span className={`h-px bg-champagne/45 ${stage.tightLabel ? 'w-3' : 'w-7'}`} />}
            {!stage.low && <span>{UI_COPY.michelin[language]}</span>}
          </p>
          <p
            className={`font-editorial leading-[1.1] text-ivory ${
              stage.low ? 'mt-2 text-[clamp(18px,5.8vh,24px)]' : 'mt-3 text-[26px] sm:text-[34px] lg:text-[36px]'
            }`}
          >
            {language === 'ru'
              ? 'Искусство высокой итальянской кухни в абсолютной чистоте вкуса.'
              : 'The art of Italian gastronomy, distilled to pure essence.'}
          </p>
          <div className={`intro-actions flex flex-wrap items-center ${stage.low ? 'mt-3 gap-2' : 'mt-5 gap-3 sm:mt-6'}`}>
            <button type="button" onClick={onExplore} className="button-solid">
              <span>{UI_COPY.exploreMenu[language]}</span>
              <ArrowDownRight className="h-4 w-4 max-sm:hidden" />
            </button>
            <button type="button" onClick={onReserve} className="button-line">
              <Calendar className="h-4 w-4 text-champagne max-sm:hidden" />
              <span>{UI_COPY.reserveTable[language]}</span>
            </button>
          </div>
        </div>

        {stage.wide && !stage.low && (
          <div className="absolute flex flex-col items-end gap-1.5 text-right" style={{ right: stage.gutter, bottom: 84 }}>
            <span className="font-editorial text-[19px] text-champagne italic">
              {language === 'ru' ? '6 курсов, 25 авторских блюд' : '6 courses, 25 creations'}
            </span>
            <span className="text-[13px] text-limestone">
              {language === 'ru' ? 'Коллекция осень — зима' : 'Autumn / Winter collection'}
            </span>
          </div>
        )}
      </m.div>
    </section>
  );
};
