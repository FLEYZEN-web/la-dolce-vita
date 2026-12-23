import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, MapPin, Search, X } from 'lucide-react';
import { DietaryTag, Language } from '../types/menu';
import { SLIDES, UI_COPY } from '../data/menuData';

interface MenuOverlayProps {
  open: boolean;
  language: Language;
  onClose: () => void;
  onJumpToDish: (slideIndex: number, dishIndex: number) => void;
  onJumpToSlide: (slideIndex: number) => void;
  onOpenReservation: () => void;
}

const FILTERS: Array<{ id: 'all' | DietaryTag; en: string; ru: string }> = [
  { id: 'all', en: 'All Creations', ru: 'Все блюда' },
  { id: 'signature', en: 'Chef Signature', ru: 'От шефа' },
  { id: 'vegetarian', en: 'Vegetarian', ru: 'Вегетарианские' },
  { id: 'gluten-free', en: 'Gluten-Free', ru: 'Без глютена' },
  { id: 'spicy', en: 'Spicy', ru: 'Острые' },
];

export const MenuOverlay: React.FC<MenuOverlayProps> = ({
  open,
  language,
  onClose,
  onJumpToDish,
  onJumpToSlide,
  onOpenReservation,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | DietaryTag>('all');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SLIDES.filter((s) => s.dishes.length > 0)
      .map((slide) => {
        const matching = slide.dishes
          .map((dish, dishIdx) => ({ dish, dishIdx }))
          .filter(({ dish }) => {
            const tagOk = filter === 'all' || dish.tags.includes(filter);
            if (!tagOk) return false;
            if (!q) return true;
            return (
              dish.name.en.toLowerCase().includes(q) ||
              dish.name.ru.toLowerCase().includes(q) ||
              dish.subtitle.en.toLowerCase().includes(q) ||
              dish.subtitle.ru.toLowerCase().includes(q)
            );
          });
        return { slide, matching };
      })
      .filter((s) => s.matching.length > 0);
  }, [filter, query]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={language === 'ru' ? 'Полный каталог меню' : 'Full Menu Index'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
          className="fixed inset-0 z-50 flex flex-col bg-black/98 text-[#F5F0E8] backdrop-blur-md"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#F5F0E8]/10 px-6 py-6 sm:px-10 lg:px-14">
            <div>
              <div className="font-editorial text-[17px] tracking-[0.16em]">LA DOLCE VITA</div>
              <div className="text-[9px] tracking-[0.28em] text-[#C8A97E] uppercase">
                {language === 'ru' ? 'ПОЛНЫЙ КАТАЛОГ МЕНЮ' : 'COMPLETE CULINARY INDEX'}
              </div>
            </div>

            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReservation();
                }}
                className="hidden items-center gap-2 border border-[#C8A97E]/45 px-4 py-2 text-[9.5px] tracking-[0.22em] text-[#C8A97E] uppercase transition-colors hover:bg-[#C8A97E] hover:text-black sm:inline-flex"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>{UI_COPY.reserveTable[language]}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 text-[10px] tracking-[0.24em] text-[#F5F0E8] uppercase transition-colors hover:text-[#C8A97E]"
              >
                <span>{UI_COPY.close[language]}</span>
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Search & Dietary Filter Bar */}
          <div className="flex flex-col gap-4 border-b border-[#F5F0E8]/10 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-10 lg:px-14">
            <div className="relative flex max-w-sm flex-1 items-center">
              <Search className="h-4 w-4 text-[#9E9589]" />
              <input
                type="search"
                maxLength={80}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  language === 'ru'
                    ? 'Поиск по блюдам: трюфель, буррата, бароло...'
                    : 'Search dishes: truffle, burrata, barolo...'
                }
                aria-label={language === 'ru' ? 'Поиск по меню' : 'Search menu'}
                className="w-full bg-transparent pl-3 text-[13px] text-[#F5F0E8] placeholder:text-[#9E9589]/55 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:gap-5">
              {FILTERS.map((f) => {
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={`pb-0.5 text-[10px] tracking-[0.2em] uppercase transition-colors ${
                      active
                        ? 'border-b border-[#C8A97E] text-[#F5F0E8]'
                        : 'text-[#9E9589]/65 hover:text-[#F5F0E8]'
                    }`}
                  >
                    {f[language]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Menu Index Columns */}
          <div className="luxury-scroll flex-1 overflow-y-auto px-6 py-8 sm:px-10 lg:px-14">
            {filteredSections.length === 0 ? (
              <div className="py-20 text-center">
                <p className="font-editorial text-[26px] text-[#F5F0E8]">
                  {language === 'ru' ? 'Ничего не найдено' : 'No matching dishes'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setFilter('all');
                  }}
                  className="mt-4 text-[10px] tracking-[0.22em] text-[#C8A97E] uppercase underline underline-offset-4"
                >
                  {language === 'ru' ? 'Сбросить фильтры' : 'Reset filters'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-x-14 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
                {filteredSections.map(({ slide, matching }) => (
                  <div key={slide.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToSlide(slide.index);
                        onClose();
                      }}
                      className="group flex w-full items-baseline justify-between border-b border-[#C8A97E]/30 pb-2 text-left"
                    >
                      <span className="font-editorial text-[24px] text-[#F5F0E8] transition-colors group-hover:text-[#C8A97E]">
                        {slide.navLabel[language]}
                      </span>
                      <span className="text-[10px] tracking-[0.22em] text-[#C8A97E] tabular-nums">
                        {slide.number} / 07
                      </span>
                    </button>

                    <ul className="mt-4 divide-y divide-[#F5F0E8]/8">
                      {matching.map(({ dish, dishIdx }) => (
                        <li key={dish.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onJumpToDish(slide.index, dishIdx);
                              onClose();
                            }}
                            className="group flex w-full items-center gap-3.5 py-3 text-left transition-colors"
                          >
                            <img
                              src={dish.image}
                              width={48}
                              height={48}
                              alt={dish.name[language]}
                              className="h-12 w-12 shrink-0 object-contain transition-transform duration-300 group-hover:scale-110"
                              loading="lazy"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="font-editorial truncate text-[19px] text-[#F5F0E8] transition-colors group-hover:text-[#C8A97E]">
                                  {dish.name[language]}
                                </span>
                                <span className="font-editorial shrink-0 text-[17px] text-[#C8A97E] tabular-nums">
                                  €{dish.price.toFixed(0)}
                                </span>
                              </div>
                              <p className="truncate text-[11px] text-[#9E9589]">
                                {dish.subtitle[language]}
                              </p>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Editorial Footer Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#F5F0E8]/10 px-6 py-4 text-[10px] tracking-[0.22em] text-[#9E9589] uppercase sm:px-10 lg:px-14">
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-[#C8A97E]" />
              <span>{UI_COPY.addressFull[language]}</span>
            </div>
            <div className="hidden items-center gap-4 text-[9px] tracking-[0.2em] text-[#9E9589]/65 xl:flex">
              <span>↑↓ {language === 'ru' ? 'Курсы' : 'Courses'}</span>
              <span>·</span>
              <span>←→ {language === 'ru' ? 'Блюда' : 'Dishes'}</span>
              <span>·</span>
              <span>1–7 {language === 'ru' ? 'Разделы' : 'Jump'}</span>
              <span>·</span>
              <span>C {language === 'ru' ? 'Заказ' : 'Order'}</span>
            </div>
            <span>{language === 'ru' ? 'ВТ–ВС · 18:30 – 23:30' : 'TUE–SUN · 18:30 – 23:30'}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
