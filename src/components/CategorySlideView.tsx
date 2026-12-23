import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { motion, AnimatePresence } from 'motion/react';
import { Check, ChevronLeft, ChevronRight, Info, Plus, ZoomIn } from 'lucide-react';
import { CategorySlide, Dish, Language } from '../types/menu';
import { UI_COPY } from '../data/menuData';
import { CulinaryEffects } from './CulinaryEffects';
import { useReducedMotion } from '../hooks/useReducedMotion';

interface CategorySlideViewProps {
  slide: CategorySlide;
  activeDishIndex: number;
  dishDirection: number;
  language: Language;
  pointer: { x: number; y: number };
  onSelectDish: (index: number) => void;
  onStepDish: (delta: number) => void;
  onAddToOrder: (dish: Dish) => void;
  onOpenCloseUp: (dish: Dish) => void;
}

export const CategorySlideView: React.FC<CategorySlideViewProps> = ({
  slide,
  activeDishIndex,
  dishDirection,
  language,
  pointer,
  onSelectDish,
  onStepDish,
  onAddToOrder,
  onOpenCloseUp,
}) => {
  const reducedMotion = useReducedMotion();
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const dragStartX = useRef<number | null>(null);
  const dragMoved = useRef(false);

  const dishes = slide.dishes;
  const total = dishes.length;
  const activeDish = dishes[activeDishIndex] ?? dishes[0];
  const prevIndex = (activeDishIndex - 1 + total) % total;
  const nextIndex = (activeDishIndex + 1) % total;
  const prevDish = dishes[prevIndex];
  const nextDish = dishes[nextIndex];

  useEffect(() => {
    if (reducedMotion || !backdropRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        backdropRef.current,
        { opacity: 0, y: 34 },
        { opacity: 1, y: 0, duration: 0.85, ease: 'power3.out' }
      );
    });
    return () => ctx.revert();
  }, [slide.id, reducedMotion]);

  const handleAdd = () => {
    onAddToOrder(activeDish);
    setJustAddedId(activeDish.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === activeDish.id ? null : curr));
    }, 1150);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement)?.closest('button, input, a')) return;
    dragStartX.current = e.clientX;
    dragMoved.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragStartX.current === null) return;
    if (Math.abs(e.clientX - dragStartX.current) > 12) {
      dragMoved.current = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(dx) > 52) {
      onStepDish(dx < 0 ? 1 : -1);
    }
  };

  const txType = reducedMotion ? 0 : -pointer.x * 16;
  const tyType = reducedMotion ? 0 : -pointer.y * 10;
  const txPlate = reducedMotion ? 0 : pointer.x * 20;
  const tyPlate = reducedMotion ? 0 : pointer.y * 13;
  const rxPlate = reducedMotion ? 0 : -pointer.y * 4;
  const ryPlate = reducedMotion ? 0 : pointer.x * 5;

  const backdropText = slide.backdropWord[language];
  const wordSizeClass =
    backdropText.length >= 9
      ? 'text-[16.5vw] sm:text-[15.5vw] lg:text-[14.8vw]'
      : backdropText.length >= 7
      ? 'text-[18vw] sm:text-[16.5vw] lg:text-[15.4vw]'
      : 'text-[19.5vw] sm:text-[17vw] lg:text-[15.6vw] tracking-[0.03em]';

  const eyebrowText = slide.eyebrow[language];
  const activeDishName = activeDish.name[language];
  const prevDishName = prevDish.name[language];
  const nextDishName = nextDish.name[language];

  return (
    <section
      aria-label={`${slide.navLabel[language]} — ${activeDishName}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black px-5 sm:px-8 lg:px-12"
    >
      {/* Layer 1: Colossal Vertically Condensed Backdrop Typography (Primary Semantic H1 per course) */}
      <div
        ref={backdropRef}
        className="pointer-events-none absolute inset-x-0 top-[30%] z-10 flex -translate-y-1/2 flex-col items-center sm:top-[38%] md:items-start md:pl-[4vw]"
        style={{
          transform: `translate3d(${txType}px, calc(-50% + ${tyType}px), 0)`,
          transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <h1 className={`display-condensed whitespace-nowrap text-[#F5F0E8] ${wordSizeClass}`}>
          {backdropText}
        </h1>
        {slide.backdropSub && (
          <span className="mt-8 text-[10px] font-medium tracking-[0.42em] text-[#C8A97E]/75 uppercase sm:text-[11px]">
            {slide.backdropSub[language]}
          </span>
        )}
      </div>

      {/* Layer 2: Interactive 3-Plate Floating Arc Carousel Overlapping Typography */}
      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
        {/* Previous Dish Plate */}
        {total > 1 && (
          <motion.button
            key={`prev-${prevDish.id}`}
            type="button"
            data-cursor={language === 'ru' ? 'НАЗАД' : 'PREV'}
            onClick={() => onStepDish(-1)}
            aria-label={
              language === 'ru' ? `Предыдущее блюдо: ${prevDishName}` : `Previous dish: ${prevDishName}`
            }
            initial={reducedMotion ? false : { opacity: 0, scale: 0.72, x: '-22vw' }}
            animate={{ opacity: 0.44, scale: 1, x: '-16vw' }}
            whileHover={reducedMotion ? undefined : { opacity: 0.88, scale: 1.08 }}
            transition={{ type: 'spring', stiffness: 175, damping: 24 }}
            className="pointer-events-auto group absolute top-[46%] hidden h-[min(23vh,205px)] w-[min(23vh,205px)] -translate-y-1/2 cursor-pointer md:block lg:h-[min(26vh,235px)] lg:w-[min(26vh,235px)]"
          >
            <img
              src={prevDish.image}
              width={1024}
              height={1024}
              decoding="async"
              alt={prevDishName}
              className="h-full w-full object-contain drop-shadow-[0_24px_45px_rgba(0,0,0,0.92)]"
              draggable={false}
            />
            <span className="pointer-events-none absolute inset-x-0 -bottom-5 text-center text-[8.5px] tracking-[0.22em] text-[#C8A97E] uppercase opacity-0 transition-opacity duration-300 group-hover:opacity-100">
              ← {prevDishName}
            </span>
          </motion.button>
        )}

        {/* Active Hero Dish Plate — Directional Spring Carousel + 3D Cursor Tilt */}
        <div
          className="pointer-events-auto relative -translate-y-[15vh] sm:-translate-y-[3vh] md:translate-x-[12.5vw] lg:translate-x-[12vw]"
          style={{ perspective: '1200px' }}
        >
          <div
            style={{
              transform: `translate3d(${txPlate}px, ${tyPlate}px, 0) rotateX(${rxPlate}deg) rotateY(${ryPlate}deg)`,
              transition: 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <AnimatePresence mode="popLayout" custom={dishDirection} initial={false}>
              <motion.div
                key={activeDish.id}
                custom={dishDirection}
                initial={
                  reducedMotion
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        scale: 0.78,
                        x: dishDirection >= 0 ? 110 : -110,
                        rotate: dishDirection >= 0 ? 11 : -11,
                      }
                }
                animate={{ opacity: 1, scale: 1, x: 0, rotate: 0 }}
                exit={
                  reducedMotion
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        scale: 0.74,
                        x: dishDirection >= 0 ? -110 : 110,
                        rotate: dishDirection >= 0 ? -11 : 11,
                      }
                }
                transition={{ type: 'spring', stiffness: 170, damping: 24, mass: 0.9 }}
                onClick={() => {
                  if (!dragMoved.current) onOpenCloseUp(activeDish);
                }}
                role="button"
                tabIndex={0}
                data-cursor={language === 'ru' ? 'ДЕТАЛИ' : 'INSPECT'}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenCloseUp(activeDish)}
                aria-label={
                  language === 'ru'
                    ? `Открыть крупный план блюда: ${activeDishName}`
                    : `Inspect ${activeDishName} close up`
                }
                className="group relative h-[min(62vw,34vh)] w-[min(62vw,34vh)] cursor-zoom-in sm:h-[min(56vh,470px)] sm:w-[min(56vh,470px)] lg:h-[min(68vh,620px)] lg:w-[min(68vh,620px)]"
              >
                <img
                  src={activeDish.image}
                  width={1024}
                  height={1024}
                  fetchPriority="high"
                  decoding="async"
                  alt={`${activeDishName} — ${activeDish.subtitle[language]}`}
                  className="h-full w-full object-contain drop-shadow-[0_38px_72px_rgba(0,0,0,0.98)] transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                  draggable={false}
                />
                <CulinaryEffects effect={activeDish.effect} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Next Dish Plate */}
        {total > 1 && (
          <motion.button
            key={`next-${nextDish.id}`}
            type="button"
            data-cursor={language === 'ru' ? 'ДАЛЕЕ' : 'NEXT'}
            onClick={() => onStepDish(1)}
            aria-label={
              language === 'ru' ? `Следующее блюдо: ${nextDishName}` : `Next dish: ${nextDishName}`
            }
            initial={reducedMotion ? false : { opacity: 0, scale: 0.72, x: '48vw' }}
            animate={{ opacity: 0.48, scale: 1, x: '43vw' }}
            whileHover={reducedMotion ? undefined : { opacity: 0.9, scale: 1.08 }}
            transition={{ type: 'spring', stiffness: 175, damping: 24 }}
            className="pointer-events-auto group absolute top-[48%] hidden h-[min(24vh,215px)] w-[min(24vh,215px)] -translate-y-1/2 cursor-pointer md:block lg:h-[min(27vh,245px)] lg:w-[min(27vh,245px)]"
          >
            <img
              src={nextDish.image}
              width={1024}
              height={1024}
              decoding="async"
              alt={nextDishName}
              className="h-full w-full object-contain drop-shadow-[0_24px_45px_rgba(0,0,0,0.92)]"
              draggable={false}
            />
            <span className="pointer-events-none absolute inset-x-0 -bottom-5 text-center text-[8.5px] tracking-[0.22em] text-[#C8A97E] uppercase opacity-0 transition-opacity duration-300 group-hover:opacity-100">
              {nextDishName} →
            </span>
          </motion.button>
        )}
      </div>

      {/* Layer 3: Editorial Dish Details & Action Bar */}
      <div className="pointer-events-auto absolute inset-x-5 bottom-[98px] z-30 sm:inset-x-auto sm:bottom-[120px] sm:left-8 sm:max-w-[420px] lg:bottom-[128px] lg:left-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${activeDish.id}-${language}`}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 text-[9px] font-medium tracking-[0.2em] text-[#9E9589] uppercase sm:gap-2.5 sm:text-[9.5px] sm:tracking-[0.24em]">
                <span className="whitespace-nowrap">
                  {eyebrowText} / {activeDish.number}
                </span>
                {activeDish.tags.includes('signature') && (
                  <span className="truncate whitespace-nowrap text-[#C8A97E]">
                    · {UI_COPY.signature[language]}
                  </span>
                )}
              </div>

              {/* Mobile-only compact < 01 / 05 > counter */}
              <div className="flex shrink-0 items-center gap-1.5 text-[11px] tabular-nums sm:hidden">
                <button
                  type="button"
                  onClick={() => onStepDish(-1)}
                  className="p-1 text-[#9E9589] hover:text-[#F5F0E8]"
                  aria-label={language === 'ru' ? 'Предыдущее блюдо' : 'Previous dish'}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="tracking-[0.12em]">
                  <span className="text-[#F5F0E8]">{activeDish.number}</span>
                  <span className="text-[#9E9589]/60">/{String(total).padStart(2, '0')}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onStepDish(1)}
                  className="p-1 text-[#9E9589] hover:text-[#F5F0E8]"
                  aria-label={language === 'ru' ? 'Следующее блюдо' : 'Next dish'}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <h2 className="font-editorial mt-1 text-[27px] leading-[1.06] font-normal text-[#F5F0E8] sm:mt-1.5 sm:text-[38px] lg:text-[42px]">
              {activeDishName}
            </h2>

            <p className="mt-1.5 line-clamp-2 text-[12px] leading-[1.5] font-light text-[#9E9589] sm:mt-2 sm:line-clamp-none sm:text-[13px] sm:leading-[1.55]">
              {activeDish.subtitle[language]}
            </p>

            {/* Price + Info + Solid Ivory ADD TO ORDER + */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 sm:mt-5 sm:justify-start sm:gap-4">
              <div className="flex items-center gap-3 sm:gap-4">
                <span className="font-editorial text-[24px] leading-none font-normal text-[#F5F0E8] tabular-nums sm:text-[30px]">
                  €{activeDish.price.toFixed(2)}
                </span>

                <button
                  type="button"
                  onClick={() => onOpenCloseUp(activeDish)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#F5F0E8]/25 text-[#9E9589] transition-colors hover:border-[#C8A97E] hover:text-[#C8A97E]"
                  aria-label={
                    language === 'ru'
                      ? `Состав, аллергены и настройки для блюда ${activeDishName}`
                      : `Ingredients, allergens & customization for ${activeDishName}`
                  }
                  title={UI_COPY.ingredientDecomp[language]}
                >
                  <Info className="h-3.5 w-3.5" />
                </button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={handleAdd}
                  className={`inline-flex items-center gap-2.5 px-4 py-2.5 text-[9.5px] font-semibold tracking-[0.2em] uppercase transition-colors sm:gap-3 sm:px-5 sm:text-[10px] ${
                    justAddedId === activeDish.id
                      ? 'bg-[#C8A97E] text-black'
                      : 'bg-[#F5F0E8] text-black hover:bg-[#C8A97E]'
                  }`}
                >
                  <span>
                    {justAddedId === activeDish.id ? UI_COPY.added[language] : UI_COPY.addToOrder[language]}
                  </span>
                  {justAddedId === activeDish.id ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                </motion.button>
              </div>

              {/* Mobile-only compact Close-Up trigger */}
              <button
                type="button"
                onClick={() => onOpenCloseUp(activeDish)}
                className="inline-flex h-9 w-9 items-center justify-center border border-[#C8A97E]/35 text-[#C8A97E] sm:hidden"
                aria-label={UI_COPY.viewCloseUp[language]}
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Layer 4: Desktop Lower-Right VIEW CLOSE UP & Carousel Counter */}
      <div className="pointer-events-auto absolute right-8 bottom-[124px] z-30 hidden flex-col items-end gap-3.5 sm:flex lg:right-14 lg:bottom-[132px]">
        <button
          type="button"
          onClick={() => onOpenCloseUp(activeDish)}
          className="group inline-flex items-center gap-2 text-[9.5px] font-medium tracking-[0.24em] text-[#9E9589] uppercase transition-colors hover:text-[#F5F0E8]"
        >
          <span>{UI_COPY.viewCloseUp[language]}</span>
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#9E9589]/40 transition-colors group-hover:border-[#C8A97E] group-hover:text-[#C8A97E]">
            <ZoomIn className="h-2.5 w-2.5" />
          </span>
        </button>

        <div className="flex items-center gap-3 text-[11px] tabular-nums">
          <button
            type="button"
            onClick={() => onStepDish(-1)}
            className="p-1 text-[#9E9589] transition-colors hover:text-[#F5F0E8]"
            aria-label={language === 'ru' ? 'Предыдущее блюдо' : 'Previous dish'}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="tracking-[0.16em]">
            <span className="text-[#F5F0E8]">{activeDish.number}</span>
            <span className="mx-1 text-[#9E9589]/50">/</span>
            <span className="text-[#9E9589]/70">{String(total).padStart(2, '0')}</span>
          </span>
          <button
            type="button"
            onClick={() => onStepDish(1)}
            className="p-1 text-[#9E9589] transition-colors hover:text-[#F5F0E8]"
            aria-label={language === 'ru' ? 'Следующее блюдо' : 'Next dish'}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Layer 5: Horizontal Dish Selector Strip */}
      <div className="pointer-events-auto absolute inset-x-5 bottom-[50px] z-30 border-t border-[#F5F0E8]/10 pt-2.5 sm:inset-x-8 sm:bottom-[64px] sm:pt-3 lg:inset-x-12 lg:bottom-[68px]">
        <div className="no-scrollbar flex items-center gap-5 overflow-x-auto pb-1 sm:gap-7">
          {dishes.map((dish, idx) => {
            const isActive = idx === activeDishIndex;
            return (
              <button
                key={dish.id}
                type="button"
                onClick={() => onSelectDish(idx)}
                className={`group flex shrink-0 items-center gap-2 text-left transition-colors ${
                  isActive ? 'text-[#F5F0E8]' : 'text-[#9E9589]/55 hover:text-[#F5F0E8]/85'
                }`}
              >
                <span className="text-[9px] tracking-[0.16em] text-[#C8A97E]/80 tabular-nums">
                  {dish.number}
                </span>
                <span
                  className={`text-[11px] tracking-[0.04em] sm:text-[12px] ${
                    isActive ? 'font-medium text-[#F5F0E8]' : 'font-normal'
                  }`}
                >
                  {dish.name[language]}
                </span>
                {idx < dishes.length - 1 && (
                  <span className="ml-3 hidden h-[1px] w-4 bg-[#F5F0E8]/15 sm:inline-block" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
