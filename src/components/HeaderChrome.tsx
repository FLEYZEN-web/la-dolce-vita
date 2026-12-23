import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Volume2, VolumeX } from 'lucide-react';
import { CategorySlide, Language } from '../types/menu';
import { UI_COPY } from '../data/menuData';

interface HeaderChromeProps {
  currentSlide: CategorySlide;
  language: Language;
  onToggleLanguage: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  cartCount: number;
  cartPulseKey: number;
  onOpenMenu: () => void;
  onOpenCart: () => void;
  onGoIntro: () => void;
}

export const HeaderChrome: React.FC<HeaderChromeProps> = ({
  currentSlide,
  language,
  onToggleLanguage,
  soundEnabled,
  onToggleSound,
  cartCount,
  cartPulseKey,
  onOpenMenu,
  onOpenCart,
  onGoIntro,
}) => {
  const paddedCount = String(cartCount).padStart(2, '0');

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-4 sm:px-8 sm:pt-7 lg:px-12 lg:pt-8">
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Left Brand Lockup */}
        <div className="pointer-events-auto shrink-0">
          <button
            type="button"
            onClick={onGoIntro}
            className="group text-left focus-visible:outline-none"
            aria-label={
              language === 'ru'
                ? 'La Dolce Vita — Вернуться на главный экран'
                : 'La Dolce Vita — Return to Introduction'
            }
          >
            <div className="font-editorial text-[14px] font-medium tracking-[0.14em] text-[#F5F0E8] transition-colors group-hover:text-[#C8A97E] sm:text-[17px] sm:tracking-[0.16em]">
              LA DOLCE VITA
            </div>
            <div className="mt-0.5 text-[7.5px] font-medium tracking-[0.22em] text-[#9E9589] uppercase sm:text-[8.5px] sm:tracking-[0.26em]">
              {UI_COPY.brandSub[language]}
            </div>
          </button>
        </div>

        {/* Center Minimal Editorial Motto */}
        <div className="hidden pt-1 text-center md:block">
          <span className="text-[9px] font-medium tracking-[0.34em] text-[#9E9589]/75 uppercase">
            {UI_COPY.taglineCenter[language]}
          </span>
        </div>

        {/* Right Controls: Language, Audio, Menu, Your Order */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-3 pt-0.5 sm:gap-6">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="text-[9.5px] font-medium tracking-[0.18em] text-[#9E9589] uppercase transition-colors hover:text-[#F5F0E8] sm:text-[10px] sm:tracking-[0.22em]"
            aria-label={language === 'ru' ? 'Переключить язык на английский' : 'Switch language to Russian'}
          >
            <span className={language === 'en' ? 'text-[#F5F0E8]' : ''}>EN</span>
            <span className="mx-0.5 text-[#9E9589]/40 sm:mx-1">/</span>
            <span className={language === 'ru' ? 'text-[#F5F0E8]' : ''}>RU</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="hidden text-[#9E9589] transition-colors hover:text-[#C8A97E] sm:inline-flex"
            aria-label={
              language === 'ru'
                ? soundEnabled
                  ? 'Выключить звук интерфейса'
                  : 'Включить мягкий звук интерфейса'
                : soundEnabled
                ? 'Mute tactile sound'
                : 'Enable subtle tactile sound'
            }
            title={
              language === 'ru'
                ? soundEnabled
                  ? 'Звук включён'
                  : 'Звук выключен'
                : soundEnabled
                ? 'Sound On'
                : 'Sound Off'
            }
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 opacity-60" />}
          </button>

          <button
            type="button"
            onClick={onOpenMenu}
            className="group inline-flex items-center gap-2 text-[9.5px] font-medium tracking-[0.2em] text-[#F5F0E8] uppercase transition-colors hover:text-[#C8A97E] sm:gap-2.5 sm:text-[10px] sm:tracking-[0.24em]"
          >
            <span>{UI_COPY.menu[language]}</span>
            <span className="flex flex-col gap-[3.5px]">
              <span className="block h-[1px] w-3.5 bg-current transition-transform duration-300 group-hover:translate-x-0.5 sm:w-4" />
              <span className="block h-[1px] w-2 self-end bg-current transition-all duration-300 group-hover:w-3.5 sm:w-2.5 sm:group-hover:w-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`${UI_COPY.yourOrder[language]} (${paddedCount})`}
            className="group inline-flex items-center gap-2 text-[10px] font-medium tracking-[0.22em] text-[#F5F0E8] uppercase transition-colors hover:text-[#C8A97E] sm:gap-2.5"
          >
            <span className="hidden sm:inline">{UI_COPY.yourOrder[language]}</span>
            <motion.span
              key={cartPulseKey}
              initial={cartPulseKey > 0 ? { scale: 1.35, borderColor: '#C8A97E', color: '#C8A97E' } : false}
              animate={{ scale: 1, borderColor: cartCount > 0 ? '#C8A97E' : 'rgba(245,240,232,0.32)', color: '#F5F0E8' }}
              transition={{ type: 'spring', stiffness: 360, damping: 20 }}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full border text-[9px] font-medium tracking-normal tabular-nums"
            >
              {paddedCount}
            </motion.span>
          </button>
        </div>
      </div>

      {/* Dedicated second row for slide italic subtitle */}
      <div className="mt-2 h-5 overflow-hidden sm:mt-3">
        <AnimatePresence mode="wait">
          <motion.p
            key={`${currentSlide.id}-${language}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="font-editorial truncate text-[12.5px] italic tracking-[0.03em] text-[#9E9589]/85 sm:text-[14px]"
          >
            {currentSlide.tagline[language]}
          </motion.p>
        </AnimatePresence>
      </div>
    </header>
  );
};
