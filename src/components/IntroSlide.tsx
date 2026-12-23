import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { motion } from 'motion/react';
import { ArrowDownRight, Calendar } from 'lucide-react';
import { Language } from '../types/menu';
import { SLIDES, UI_COPY } from '../data/menuData';
import { CulinaryEffects } from './CulinaryEffects';
import { useReducedMotion } from '../hooks/useReducedMotion';

interface IntroSlideProps {
  language: Language;
  pointer: { x: number; y: number };
  onExplore: () => void;
  onReserve: () => void;
}

export const IntroSlide: React.FC<IntroSlideProps> = ({
  language,
  pointer,
  onExplore,
  onReserve,
}) => {
  const reducedMotion = useReducedMotion();
  const titleRef = useRef<HTMLDivElement | null>(null);
  const copyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (reducedMotion) return;
    const ctx = gsap.context(() => {
      if (titleRef.current) {
        gsap.fromTo(
          titleRef.current,
          { opacity: 0, y: 40, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 1.05, ease: 'power3.out' }
        );
      }
      if (copyRef.current) {
        gsap.fromTo(
          copyRef.current.children,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.85, stagger: 0.08, delay: 0.16, ease: 'power3.out' }
        );
      }
    });
    return () => ctx.revert();
  }, [reducedMotion]);

  const txType = reducedMotion ? 0 : -pointer.x * 18;
  const tyType = reducedMotion ? 0 : -pointer.y * 10;
  const txPlate = reducedMotion ? 0 : pointer.x * 22;
  const tyPlate = reducedMotion ? 0 : pointer.y * 14;
  const rxPlate = reducedMotion ? 0 : -pointer.y * 4.5;
  const ryPlate = reducedMotion ? 0 : pointer.x * 5.5;

  const introBackdrop = SLIDES[0].backdropWord[language];

  return (
    <section
      aria-label={language === 'ru' ? 'Вступление — Ла Дольче Вита' : 'Introduction — La Dolce Vita'}
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black px-5 sm:px-8 lg:px-12"
    >
      {/* Layer 1: Colossal Vertically Condensed Backdrop Typography (Primary Semantic H1) */}
      <div
        ref={titleRef}
        className="pointer-events-none absolute inset-x-0 top-[35%] z-10 flex -translate-y-1/2 items-center justify-center sm:top-[48%]"
        style={{
          transform: `translate3d(${txType}px, calc(-50% + ${tyType}px), 0)`,
          transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <h1 className="display-condensed whitespace-nowrap text-center text-[18.5vw] text-[#F5F0E8] sm:text-[18vw] lg:text-[17vw]">
          {introBackdrop}
        </h1>
      </div>

      {/* Layer 2: Floating Centerpiece Matte Black Plate Overlapping Typography with 3D Tilt */}
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, scale: 0.84, rotate: -10 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.08 }}
        className="relative z-20 -translate-y-[12vh] sm:translate-y-0"
        style={{ perspective: '1200px' }}
      >
        <div
          onClick={onExplore}
          role="button"
          tabIndex={0}
          data-cursor={language === 'ru' ? 'МЕНЮ' : 'EXPLORE'}
          onKeyDown={(e) => e.key === 'Enter' && onExplore()}
          aria-label={UI_COPY.exploreMenu[language]}
          className="group relative h-[min(64vw,35vh)] w-[min(64vw,35vh)] cursor-pointer sm:h-[min(56vh,520px)] sm:w-[min(56vh,520px)] lg:h-[min(64vh,600px)] lg:w-[min(64vh,600px)]"
          style={{
            transform: `translate3d(${txPlate}px, ${tyPlate}px, 0) rotateX(${rxPlate}deg) rotateY(${ryPlate}deg)`,
            transition: 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <img
            src="/dishes/intro-hero.webp"
            width={1024}
            height={1024}
            fetchPriority="high"
            decoding="async"
            alt={
              language === 'ru'
                ? 'Фирменные тальолини с шафраном, чёрным трюфелем из Норчи и сусальным золотом 24К'
                : 'Signature saffron-egg tagliolini with shaved black Norcia truffle and 24k edible gold leaf'
            }
            className="h-full w-full object-contain drop-shadow-[0_36px_70px_rgba(0,0,0,0.96)] transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            draggable={false}
          />
          <CulinaryEffects effect="steam" />
        </div>
      </motion.div>

      {/* Layer 3: Editorial Lower-Left Manifesto & Primary Actions */}
      <div
        ref={copyRef}
        className="absolute inset-x-5 bottom-[64px] z-30 max-w-md sm:inset-x-auto sm:bottom-20 sm:left-8 lg:bottom-24 lg:left-12"
      >
        <div className="flex items-center gap-3 text-[9.5px] font-medium tracking-[0.26em] text-[#C8A97E] uppercase sm:text-[10px]">
          <span>{UI_COPY.cityStamp[language]}</span>
          <span className="h-[1px] w-7 bg-[#C8A97E]/45 sm:w-8" />
          <span className="text-[#9E9589]">{UI_COPY.michelin[language]}</span>
        </div>

        <p className="font-editorial mt-2.5 text-[24px] leading-[1.12] font-normal text-[#F5F0E8] sm:mt-3 sm:text-[32px] lg:text-[36px]">
          {language === 'ru'
            ? 'Искусство высокой итальянской кухни в абсолютной чистоте вкуса.'
            : 'The art of Italian gastronomy, distilled to pure essence.'}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3 sm:mt-6 sm:gap-4">
          <button
            type="button"
            onClick={onExplore}
            className="group inline-flex items-center gap-3 bg-[#F5F0E8] px-5 py-2.5 text-[9.5px] font-semibold tracking-[0.22em] text-black uppercase transition-all hover:bg-[#C8A97E] sm:px-6 sm:py-3 sm:text-[10px]"
          >
            <span>{UI_COPY.exploreMenu[language]}</span>
            <ArrowDownRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
          </button>

          <button
            type="button"
            onClick={onReserve}
            className="inline-flex items-center gap-2 border border-[#C8A97E]/40 px-4 py-2.5 text-[9.5px] font-medium tracking-[0.22em] text-[#F5F0E8] uppercase transition-colors hover:border-[#C8A97E] hover:text-[#C8A97E] sm:px-5 sm:py-3 sm:text-[10px]"
          >
            <Calendar className="h-3.5 w-3.5 text-[#C8A97E]" />
            <span>{UI_COPY.reserveTable[language]}</span>
          </button>
        </div>
      </div>

      {/* Layer 4: Minimal Right Column Tasting Index */}
      <div className="pointer-events-none absolute right-14 bottom-24 z-30 hidden flex-col items-end gap-2 text-right lg:flex">
        <span className="text-[9px] tracking-[0.28em] text-[#9E9589]/75 uppercase">
          {language === 'ru' ? 'СЕЗОННАЯ ДЕГУСТАЦИЯ' : 'AUTUMN · WINTER COLLECTION'}
        </span>
        <span className="font-editorial text-[16px] italic text-[#C8A97E]">
          {language === 'ru' ? '6 курсов · 25 авторских блюд' : '6 Courses · 25 Artisanal Creations'}
        </span>
        <span className="mt-1 text-[9px] tracking-[0.24em] text-[#9E9589]/60 uppercase">
          {UI_COPY.addressShort[language]}
        </span>
      </div>
    </section>
  );
};
