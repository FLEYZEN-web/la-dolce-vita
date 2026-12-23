import React from 'react';
import { motion } from 'motion/react';
import { CategorySlide, Language } from '../types/menu';
import { SLIDES, UI_COPY } from '../data/menuData';

interface BottomNavProps {
  activeSlideIndex: number;
  language: Language;
  onSelectSlide: (index: number) => void;
  onNextSlide: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeSlideIndex,
  language,
  onSelectSlide,
  onNextSlide,
}) => {
  const current: CategorySlide = SLIDES[activeSlideIndex];
  const totalPadded = String(SLIDES.length).padStart(2, '0');
  const isLast = activeSlideIndex === SLIDES.length - 1;

  return (
    <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-5 pb-4 sm:px-8 sm:pb-6 lg:px-12 lg:pb-7">
      <div className="flex items-center justify-between gap-4">
        {/* Slide Index Indicator (02 / 07) */}
        <div className="pointer-events-auto flex items-baseline gap-1.5 tabular-nums">
          <span className="font-editorial text-[17px] font-medium text-[#F5F0E8] sm:text-[19px]">
            {current.number}
          </span>
          <span className="text-[10px] tracking-[0.14em] text-[#9E9589]/65">/ {totalPadded}</span>
        </div>

        {/* 7 Direct Category Selectors */}
        <nav
          aria-label={language === 'ru' ? 'Разделы меню' : 'Menu categories'}
          className="no-scrollbar pointer-events-auto flex max-w-[68vw] items-center gap-4 overflow-x-auto py-1 sm:max-w-none sm:gap-6 lg:gap-7"
        >
          {SLIDES.map((slide) => {
            const active = slide.index === activeSlideIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => onSelectSlide(slide.index)}
                className={`relative shrink-0 pb-1 text-[9.5px] font-medium tracking-[0.22em] uppercase transition-colors sm:text-[10px] ${
                  active ? 'text-[#F5F0E8]' : 'text-[#9E9589]/60 hover:text-[#F5F0E8]/85'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                {slide.navLabel[language]}
                {active && (
                  <motion.span
                    layoutId="activeSlideUnderline"
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    className="absolute inset-x-0 bottom-0 h-[1px] bg-[#C8A97E]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Scroll Cue */}
        <button
          type="button"
          onClick={isLast ? () => onSelectSlide(0) : onNextSlide}
          className="pointer-events-auto hidden items-center gap-2 text-[9px] font-medium tracking-[0.26em] text-[#9E9589]/70 uppercase transition-colors hover:text-[#C8A97E] lg:inline-flex"
        >
          <span>{isLast ? UI_COPY.backToIntro[language] : UI_COPY.scrollToExplore[language]}</span>
          <span className="inline-block h-[1px] w-5 bg-current opacity-60" />
        </button>
      </div>
    </footer>
  );
};
