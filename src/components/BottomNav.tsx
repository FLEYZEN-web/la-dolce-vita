import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Language } from '../types/menu';
import { SLIDES, UI_COPY } from '../data/menuData';
import { useEdgeFade } from '../hooks/useEdgeFade';
import { useReducedMotion } from '../hooks/useReducedMotion';

interface BottomNavProps {
  activeSlideIndex: number;
  language: Language;
  onSelectSlide: (index: number) => void;
  onNextSlide: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeSlideIndex, language, onSelectSlide, onNextSlide }) => {
  const reducedMotion = useReducedMotion();
  const row = useRef<HTMLElement | null>(null);
  const [mark, setMark] = useState({ x: 0, w: 0 });
  const isLast = activeSlideIndex === SLIDES.length - 1;

  const measure = useCallback(() => {
    const item = row.current?.querySelector<HTMLElement>('[aria-current]');
    if (!item) return;
    const next = { x: item.offsetLeft, w: item.offsetWidth };
    setMark((prev) => (prev.x === next.x && prev.w === next.w ? prev : next));
  }, []);

  useLayoutEffect(measure, [measure, activeSlideIndex, language]);

  useEffect(() => {
    const nav = row.current;
    if (!nav) return;
    nav.scrollTo({ left: mark.x - (nav.clientWidth - mark.w) / 2, behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [mark, reducedMotion]);

  useEdgeFade(row, measure);

  return (
    <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-5 pb-[max(6px,env(safe-area-inset-bottom))] sm:px-8 sm:pb-3 lg:px-12">
      <div className="flex items-center justify-between gap-5 sm:gap-8">
        <p className="price shrink-0 text-[19px] whitespace-nowrap">
          {SLIDES[activeSlideIndex].number}
          <span className="font-sans text-[11px] text-limestone"> / 0{SLIDES.length}</span>
        </p>

        <nav
          ref={row}
          aria-label={language === 'ru' ? 'Разделы меню' : 'Menu categories'}
          className="no-scrollbar edge-fade pointer-events-auto relative flex min-w-0 gap-5 overflow-x-auto sm:gap-4 min-[820px]:gap-6 xl:gap-8"
        >
          {SLIDES.map((slide) => {
            const active = slide.index === activeSlideIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => onSelectSlide(slide.index)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[44px] shrink-0 text-[11px] font-medium tracking-[0.16em] whitespace-nowrap uppercase transition-colors duration-300 ${
                  active ? 'text-ivory' : 'text-limestone hover:text-ivory'
                }`}
              >
                {slide.navLabel[language]}
              </button>
            );
          })}
          <span
            aria-hidden="true"
            className="absolute bottom-[8px] left-0 h-px w-px origin-left bg-champagne transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translateX(${mark.x}px) scaleX(${mark.w})` }}
          />
        </nav>

        <button
          type="button"
          onClick={isLast ? () => onSelectSlide(0) : onNextSlide}
          className="label pointer-events-auto hidden min-h-[44px] shrink-0 items-center gap-2 transition-colors hover:text-champagne lg:inline-flex"
        >
          {isLast ? UI_COPY.backToIntro[language] : UI_COPY.scrollToExplore[language]}
          {isLast ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
        </button>
      </div>
    </footer>
  );
};
