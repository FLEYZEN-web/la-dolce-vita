import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import type { Variants } from 'motion/react';
import * as m from 'motion/react-m';
import { Check, ChevronLeft, ChevronRight, Info, Plus, ZoomIn } from 'lucide-react';
import { CategorySlide, Dish, Language } from '../types/menu';
import { UI_COPY } from '../data/menuData';
import { Stage } from '../lib/stage';
import { formatPrice } from '../lib/format';
import { useEdgeFade } from '../hooks/useEdgeFade';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { Masthead } from './Masthead';
import { PlateCarousel } from './PlateCarousel';

interface CategorySlideViewProps {
  slide: CategorySlide;
  activeDishIndex: number;
  direction: number;
  language: Language;
  stage: Stage;
  lifted: boolean;
  onSelectDish: (index: number) => void;
  onStepDish: (delta: number) => void;
  onAddToOrder: (dish: Dish) => void;
  onInspect: (dish: Dish, from: DOMRect | null) => void;
}

const GLIDE = [0.76, 0, 0.18, 1] as const;
const SOFT = [0.22, 1, 0.36, 1] as const;

/** The table moves past the lens: the last course leaves upwards while the next one arrives. */
export const tableVariants: Variants = {
  enter: ({ dir, h }: { dir: number; h: number }) => ({ y: dir >= 0 ? h * 0.92 : -h * 0.92 }),
  center: { y: 0, transition: { duration: 1.05, ease: GLIDE } },
  exit: ({ dir, h }: { dir: number; h: number }) => ({
    y: dir >= 0 ? -h * 0.92 : h * 0.92,
    transition: { duration: 1.05, ease: GLIDE },
  }),
};

export const copyVariants: Variants = {
  enter: { opacity: 0 },
  center: { opacity: 1, transition: { delay: 0.52, duration: 0.5 } },
  exit: { opacity: 0, transition: { duration: 0.22 } },
};

const line: Variants = {
  hidden: { opacity: 0, y: 18 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.6, ease: SOFT } },
  gone: { opacity: 0, y: -8, transition: { duration: 0.16 } },
};

export const CategorySlideView: React.FC<CategorySlideViewProps> = ({
  slide,
  activeDishIndex,
  direction,
  language,
  stage,
  lifted,
  onSelectDish,
  onStepDish,
  onAddToOrder,
  onInspect,
}) => {
  const reducedMotion = useReducedMotion();
  const root = useRef<HTMLElement | null>(null);
  const strip = useRef<HTMLDivElement | null>(null);
  const addedTimer = useRef(0);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const dishes = slide.dishes;
  const dish = dishes[activeDishIndex] ?? dishes[0];
  const name = dish.name[language];
  const total = String(dishes.length).padStart(2, '0');
  const added = justAddedId === dish.id;
  /** A small phone on its side: price and buttons share about 220 px. */
  const tight = stage.low && stage.w < 760;

  useEffect(() => () => window.clearTimeout(addedTimer.current), []);

  useEffect(() => {
    const row = strip.current;
    const item = row?.children[activeDishIndex] as HTMLElement | undefined;
    if (!row || !item) return;
    row.scrollTo({
      left: item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [activeDishIndex, language, reducedMotion]);

  useEdgeFade(strip);

  const add = () => {
    onAddToOrder(dish);
    setJustAddedId(dish.id);
    window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setJustAddedId(null), 1150);
  };

  const inspect = () => {
    const plate = root.current?.querySelector<HTMLElement>('.plate[data-active]');
    onInspect(dish, plate?.getBoundingClientRect() ?? null);
  };

  const counter = (
    <div className="flex items-center text-[12px] tabular-nums">
      <button
        type="button"
        onClick={() => onStepDish(-1)}
        className="icon-button"
        aria-label={language === 'ru' ? 'Предыдущее блюдо' : 'Previous dish'}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[52px] text-center tracking-[0.1em] text-limestone">
        <span className="text-ivory">{dish.number}</span> / {total}
      </span>
      <button
        type="button"
        onClick={() => onStepDish(1)}
        className="icon-button"
        aria-label={language === 'ru' ? 'Следующее блюдо' : 'Next dish'}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <section
      ref={root}
      aria-label={`${slide.navLabel[language]} — ${name}`}
      className="absolute inset-0 overflow-hidden"
    >
      <Masthead
        text={slide.backdropWord[language]}
        sub={slide.backdropSub?.[language]}
        language={language}
        stage={stage}
        direction={direction}
      />

      <m.div
        custom={{ dir: direction, h: stage.h }}
        variants={reducedMotion ? undefined : tableVariants}
        className="absolute inset-0 z-20 will-change-transform"
      >
        <PlateCarousel
          dishes={dishes}
          index={activeDishIndex}
          language={language}
          stage={stage}
          lifted={lifted}
          onStep={onStepDish}
          onInspect={onInspect}
        />
      </m.div>

      <m.div variants={copyVariants} className="pointer-events-none absolute inset-0 z-30">
        <div
          className="pointer-events-auto absolute"
          style={{
            left: stage.gutter,
            width: stage.copyWidth,
            bottom: stage.low ? 52 : stage.wide ? 126 : stage.w < 640 ? 106 : 124,
          }}
        >
          <div className="flex min-h-[40px] items-center justify-between gap-2">
            <p className={`label ${stage.wide ? 'leading-[1.5]' : 'truncate'} ${stage.tightLabel ? 'tracking-[0.07em]' : ''}`}>
              {(stage.low ? !dish.tags.includes('signature') : stage.w >= 640) && slide.eyebrow[language]}
              {dish.tags.includes('signature') ? (
                <span className="text-champagne">
                  {stage.w >= 640 && !stage.low && ' · '}
                  {UI_COPY.signature[language]}
                </span>
              ) : (
                stage.w < 640 && !stage.low && slide.eyebrow[language]
              )}
            </p>
            {!stage.wide && <div className="-mr-2 shrink-0">{counter}</div>}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={`${dish.id}-${language}`}
              initial="hidden"
              animate="shown"
              exit="gone"
              transition={{ staggerChildren: 0.055 }}
            >
              <m.h2
                variants={line}
                className={`font-editorial leading-[1.04] text-ivory ${
                  stage.low ? 'text-[clamp(24px,7.4vh,32px)]' : 'text-[29px] sm:text-[38px] lg:text-[42px]'
                }`}
              >
                {name}
              </m.h2>
              {!stage.low && !stage.short && (
                <m.p variants={line} className="mt-2 text-[13px] leading-[1.5] text-limestone sm:mt-2.5 sm:text-[14px]">
                  {dish.subtitle[language]}
                </m.p>
              )}
              <m.div variants={line} className={`mt-3.5 flex items-center ${tight ? 'gap-2' : 'gap-3'} ${stage.low ? '' : 'sm:mt-5 sm:gap-4'}`}>
                <span className={`price leading-none ${tight ? 'text-[24px]' : 'text-[27px] sm:text-[32px]'}`}>{formatPrice(dish.price)}</span>
                <button type="button" onClick={add} data-added={added || undefined} className={`button-solid ${tight ? 'px-3! tracking-[0.06em]!' : ''}`}>
                  <span>{added ? UI_COPY.added[language] : UI_COPY.addToOrder[language]}</span>
                  {!tight && (added ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />)}
                </button>
                <button
                  type="button"
                  onClick={inspect}
                  className="icon-button ml-auto border border-champagne/45 text-champagne sm:ml-0"
                  aria-label={
                    language === 'ru'
                      ? `Состав, аллергены и настройки: ${name}`
                      : `Ingredients, allergens and options: ${name}`
                  }
                >
                  <Info className="h-4 w-4" />
                </button>
              </m.div>
            </m.div>
          </AnimatePresence>
        </div>

        {stage.wide && (
          <div
            className="pointer-events-auto absolute flex flex-col items-end gap-1"
            style={{ right: stage.gutter, bottom: stage.low ? 44 : 118 }}
          >
            {!stage.low && (
              <button type="button" onClick={inspect} className="group label inline-flex min-h-[40px] items-center gap-2.5 transition-colors hover:text-ivory">
                {UI_COPY.viewCloseUp[language]}
                <ZoomIn className="h-4 w-4 text-champagne" />
              </button>
            )}
            <div className="-mr-2">{counter}</div>
          </div>
        )}

        {!stage.low && (
          <div
            className="pointer-events-auto absolute border-t border-ivory/12"
            style={{ left: stage.gutter, right: stage.gutter, bottom: stage.w < 640 ? 54 : 66 }}
          >
            <div ref={strip} className="no-scrollbar edge-fade relative flex gap-6 overflow-x-auto sm:gap-9">
              {dishes.map((item, i) => {
                const active = i === activeDishIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectDish(i)}
                    aria-current={active || undefined}
                    className={`relative flex min-h-[44px] shrink-0 items-center gap-2 text-[12px] whitespace-nowrap transition-colors duration-300 sm:text-[13px] ${
                      active ? 'text-ivory' : 'text-limestone hover:text-ivory'
                    }`}
                  >
                    <span className="text-[11px] text-champagne tabular-nums">{item.number}</span>
                    {item.name[language]}
                    <span
                      className={`absolute inset-x-0 -top-px h-px origin-left bg-champagne transition-transform duration-700 ease-out ${
                        active ? 'scale-x-100' : 'scale-x-0'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </m.div>
    </section>
  );
};
