import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { Calendar, MapPin, Search, X } from 'lucide-react';
import { DietaryTag, Language } from '../types/menu';
import { SLIDES, UI_COPY } from '../data/menuData';
import { dishImage } from '../data/dishImages';
import { formatPrice } from '../lib/format';
import { useDialog } from '../hooks/useDialog';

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

/** Search ignores case, accents and the ё/е difference. */
const fold = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const HAYSTACK = new Map(
  SLIDES.flatMap((slide) =>
    slide.dishes.map((d) => [
      d.id,
      fold(
        [d.name, d.subtitle, slide.navLabel, ...d.hotspots.map((h) => h.name)].map((t) => `${t.en} ${t.ru}`).join(' ')
      ),
    ])
  )
);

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

  const root = useRef<HTMLDivElement | null>(null);
  useDialog(open, root, onClose);

  const filteredSections = useMemo(() => {
    const q = fold(query.trim());
    return SLIDES.filter((s) => s.dishes.length > 0)
      .map((slide) => {
        const matching = slide.dishes
          .map((dish, dishIdx) => ({ dish, dishIdx }))
          .filter(({ dish }) => {
            const tagOk = filter === 'all' || dish.tags.includes(filter);
            if (!tagOk) return false;
            if (!q) return true;
            return HAYSTACK.get(dish.id)?.includes(q) ?? false;
          });
        return { slide, matching };
      })
      .filter((s) => s.matching.length > 0);
  }, [filter, query]);

  return (
    <AnimatePresence>
      {open && (
        <m.div
          ref={root}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={language === 'ru' ? 'Полный каталог меню' : 'Full Menu Index'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
          className="sheet fixed inset-0 z-50 flex flex-col bg-black text-ivory"
        >
          {/* Header */}
          <div className="sheet-head flex items-center justify-between border-b border-ivory/10 px-6 py-6 sm:px-10 lg:px-14">
            <div>
              <div className="font-editorial text-[17px] tracking-[0.14em]">LA DOLCE VITA</div>
              <div className="text-[11px] tracking-[0.08em] whitespace-nowrap text-champagne uppercase sm:tracking-[0.14em]">
                {language === 'ru' ? 'ПОЛНЫЙ КАТАЛОГ МЕНЮ' : 'COMPLETE CULINARY INDEX'}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-6">
              <button
                type="button"
                onClick={() => {
                  onOpenReservation();
                }}
                className="button-line max-sm:!px-3"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span className="max-sm:sr-only">{UI_COPY.reserveTable[language]}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="header-button !mt-0 -mr-2"
              >
                <span>{UI_COPY.close[language]}</span>
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Search & Dietary Filter Bar */}
          <div className="flex flex-col gap-4 border-b border-ivory/10 px-6 py-4 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:px-14 lg:py-5">
            <div className="relative flex items-center lg:max-w-sm lg:flex-1">
              <Search className="pointer-events-none absolute left-0 h-4 w-4 text-limestone" />
              <input
                type="search"
                maxLength={80}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  language === 'ru'
                    ? 'Трюфель, буррата, бароло…'
                    : 'Truffle, burrata, barolo…'
                }
                aria-label={language === 'ru' ? 'Поиск по меню' : 'Search menu'}
                data-autofocus={window.matchMedia('(pointer: fine)').matches || undefined}
                className="field pl-8"
              />
            </div>

            <div className="no-scrollbar -mx-6 flex items-center gap-5 overflow-x-auto px-6 sm:mx-0 sm:px-0">
              {FILTERS.map((f) => {
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    aria-pressed={active}
                    className={`min-h-[44px] shrink-0 text-[11px] tracking-[0.16em] whitespace-nowrap uppercase transition-colors ${
                      active
                        ? 'text-ivory underline decoration-champagne underline-offset-8'
                        : 'text-limestone hover:text-ivory'
                    }`}
                  >
                    {f[language]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Menu Index Columns */}
          <div className="sheet-body luxury-scroll flex-1 overflow-y-auto px-6 py-8 sm:px-10 lg:px-14">
            {filteredSections.length === 0 ? (
              <div className="py-20 text-center">
                <p className="font-editorial text-[26px] text-ivory">
                  {language === 'ru' ? 'Ничего не найдено' : 'No matching dishes'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setFilter('all');
                  }}
                  className="mt-4 text-[11px] tracking-[0.14em] text-champagne uppercase underline underline-offset-4"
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
                      className="group flex w-full items-baseline justify-between border-b border-champagne/30 pb-2 text-left"
                    >
                      <span className="font-editorial text-[24px] text-ivory transition-colors group-hover:text-champagne">
                        {slide.navLabel[language]}
                      </span>
                      <span className="text-[11px] tracking-[0.14em] text-champagne tabular-nums">
                        {slide.number} / 07
                      </span>
                    </button>

                    <ul className="mt-4 divide-y divide-ivory/8">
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
                              src={dishImage(dish.id, 160)}
                              width={48}
                              height={48}
                              alt=""
                              className="h-14 w-14 shrink-0 object-contain transition-transform duration-300 group-hover:scale-110"
                              loading="lazy"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="font-editorial text-[19px] leading-[1.15] text-ivory transition-colors group-hover:text-champagne">
                                  {dish.name[language]}
                                </span>
                                <span className="price shrink-0 text-[19px] !text-champagne">
                                  {formatPrice(dish.price)}
                                </span>
                              </div>
                              <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-[1.45] text-limestone">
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
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-ivory/10 px-6 py-3.5 text-[11px] tracking-[0.06em] sm:py-4 sm:tracking-[0.14em] text-limestone uppercase sm:px-10 lg:px-14">
            <div className="flex items-center gap-2">
              <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-champagne" />
              <span>{UI_COPY.addressFull[language]}</span>
            </div>
            <div className="hidden items-center gap-4 text-[11px] tracking-[0.2em] text-limestone 2xl:flex">
              <span>↑↓ {language === 'ru' ? 'Курсы' : 'Courses'}</span>
              <span>·</span>
              <span>←→ {language === 'ru' ? 'Блюда' : 'Dishes'}</span>
              <span>·</span>
              <span>1–7 {language === 'ru' ? 'Разделы' : 'Sections'}</span>
              <span>·</span>
              <span>C {language === 'ru' ? 'Заказ' : 'Order'}</span>
            </div>
            <span>{language === 'ru' ? 'ВТ–ВС · 18:30 – 23:30' : 'TUE–SUN · 18:30 – 23:30'}</span>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
};
