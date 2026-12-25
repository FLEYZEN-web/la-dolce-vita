import React from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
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
  const ru = language === 'ru';

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 grid grid-cols-[auto_1fr] items-start gap-x-3 px-5 pt-[max(12px,env(safe-area-inset-top))] sm:px-8 sm:pt-5 lg:grid-cols-[1fr_auto_1fr] lg:px-12 lg:pt-6">
      <button
        type="button"
        onClick={onGoIntro}
        className="group pointer-events-auto -mt-1 -mb-1 min-h-[44px] justify-self-start text-left"
        aria-label={ru ? 'La Dolce Vita — вернуться на главный экран' : 'La Dolce Vita — back to the first screen'}
      >
        <span className="font-editorial block text-[16px] leading-[1.35] font-medium tracking-[0.12em] whitespace-nowrap text-ivory transition-colors group-hover:text-champagne sm:text-[19px]">
          LA DOLCE VITA
        </span>
        <span className="block text-[9px] font-medium tracking-[0.16em] whitespace-nowrap text-limestone max-[374px]:tracking-[0.06em] uppercase sm:text-[10px]">
          {UI_COPY.brandSub[language]}
        </span>
      </button>

      <div className="order-3 col-span-2 mt-1 h-6 overflow-hidden [@media(max-height:519px)]:hidden [@media(max-width:639px)_and_(max-height:719px)]:hidden lg:order-none lg:col-span-1 lg:mt-1.5 lg:text-center">
        <AnimatePresence mode="wait" initial={false}>
          <m.p
            key={`${currentSlide.id}-${language}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="font-editorial truncate text-[15px] max-[374px]:text-[13.5px] text-limestone italic lg:text-[17px]"
          >
            {currentSlide.tagline[language]}
          </m.p>
        </AnimatePresence>
      </div>

      <div className="pointer-events-auto -mr-1.5 flex items-center justify-self-end sm:gap-3">
        <button
          type="button"
          onClick={onToggleLanguage}
          className="header-button text-limestone"
          aria-label={ru ? 'Переключить язык на английский' : 'Switch language to Russian'}
        >
          <span className={ru ? '' : 'text-ivory'}>EN</span>
          <span aria-hidden="true" className="opacity-50">/</span>
          <span className={ru ? 'text-ivory' : ''}>RU</span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
          className="header-button hidden text-limestone sm:inline-flex"
          aria-label={ru ? 'Звук интерфейса' : 'Interface sound'}
        >
          {soundEnabled ? <Volume2 className="h-4 w-4 text-champagne" /> : <VolumeX className="h-4 w-4" />}
        </button>

        <button type="button" onClick={onOpenMenu} aria-haspopup="dialog" className="header-button group">
          {UI_COPY.menu[language]}
          <span aria-hidden="true" className="hidden w-4 flex-col gap-[4px] sm:flex">
            <span className="h-px w-full bg-current" />
            <span className="h-px w-full origin-right scale-x-60 bg-current transition-transform duration-300 group-hover:scale-x-100" />
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenCart}
          aria-haspopup="dialog"
          aria-label={`${UI_COPY.yourOrder[language]}: ${cartCount}`}
          className="header-button"
        >
          <span className="hidden sm:inline">{UI_COPY.yourOrder[language]}</span>
          <m.span
            key={cartPulseKey}
            initial={cartPulseKey > 0 ? { scale: 1.45 } : false}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 340, damping: 17 }}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full border text-[11px] tracking-normal tabular-nums transition-colors ${
              cartCount > 0 ? 'border-champagne bg-champagne text-black' : 'border-ivory/35 text-ivory'
            }`}
          >
            {cartCount}
          </m.span>
        </button>
      </div>
    </header>
  );
};
