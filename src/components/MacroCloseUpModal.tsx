import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Clock, Flame, Plus, Sparkles, Wine, X, ZoomIn, ZoomOut } from 'lucide-react';
import { Dish, Language } from '../types/menu';
import { ALLERGEN_LABELS, getDishById, getSlideById, UI_COPY } from '../data/menuData';
import { CulinaryEffects } from './CulinaryEffects';
import { soundEngine } from '../utils/sound';

interface MacroCloseUpModalProps {
  dish: Dish | null;
  language: Language;
  onClose: () => void;
  onAddCustomized: (dish: Dish, selectedOptionIds: string[], note?: string) => void;
}

export const MacroCloseUpModal: React.FC<MacroCloseUpModalProps> = ({
  dish,
  language,
  onClose,
  onAddCustomized,
}) => {
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [macroZoom, setMacroZoom] = useState(false);
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const [justAdded, setJustAdded] = useState(false);
  const [pairingAdded, setPairingAdded] = useState(false);

  const pairedDrink = useMemo(
    () => (dish?.pairingDishId ? getDishById(dish.pairingDishId) : undefined),
    [dish]
  );

  const slideLabel = useMemo(() => {
    if (!dish) return '';
    return getSlideById(dish.slideId)?.eyebrow[language] ?? dish.slideId;
  }, [dish, language]);

  useEffect(() => {
    if (!dish) return;
    setSelectedOptions([]);
    setNote('');
    setMacroZoom(false);
    setActiveHotspotId(dish.hotspots[0]?.id ?? null);
    setBurstKey(0);
    setJustAdded(false);
    setPairingAdded(false);
  }, [dish]);

  useEffect(() => {
    if (!dish) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dish, onClose]);

  const totalPrice = useMemo(() => {
    if (!dish) return 0;
    const extra = dish.customizations
      .filter((c) => selectedOptions.includes(c.id))
      .reduce((sum, c) => sum + c.priceDelta, 0);
    return Math.max(0, dish.price + extra);
  }, [dish, selectedOptions]);

  const toggleOption = (id: string, group?: string) => {
    soundEngine.playTick();
    setSelectedOptions((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (group === 'doneness' && dish) {
        const sameGroupIds = dish.customizations
          .filter((c) => c.group === 'doneness')
          .map((c) => c.id);
        return [...prev.filter((item) => !sameGroupIds.includes(item)), id];
      }
      return [...prev, id];
    });
  };

  const handleTriggerFinish = () => {
    soundEngine.playEffect();
    setBurstKey((k) => k + 1);
  };

  const handleAdd = () => {
    if (!dish) return;
    onAddCustomized(dish, selectedOptions, note);
    setJustAdded(true);
    window.setTimeout(() => {
      setJustAdded(false);
      onClose();
    }, 680);
  };

  const dishName = dish ? dish.name[language] : '';

  return (
    <AnimatePresence>
      {dish && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`${dishName} — ${UI_COPY.ingredientDecomp[language]}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-black/96 backdrop-blur-md lg:flex-row lg:overflow-hidden"
        >
          {/* Top Bar inside Close-Up */}
          <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
            <div className="flex items-center gap-3 text-[9.5px] font-medium tracking-[0.28em] text-[#C8A97E] uppercase">
              <span>{UI_COPY.ingredientDecomp[language]}</span>
              <span className="hidden h-[1px] w-10 bg-[#C8A97E]/40 sm:inline-block" />
              <span className="hidden text-[#9E9589] sm:inline">{dishName}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="pointer-events-auto inline-flex items-center gap-2 text-[10px] font-medium tracking-[0.24em] text-[#F5F0E8] uppercase transition-colors hover:text-[#C8A97E]"
            >
              <span>{UI_COPY.close[language]}</span>
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Left Stage: Interactive Macro Zoom Plate + Ingredient Callout Hotspots */}
          <div className="relative flex min-h-[54vh] flex-1 flex-col items-center justify-center px-5 pt-20 pb-8 lg:h-full lg:pt-16">
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-[0.07]">
              <span className="display-condensed whitespace-nowrap text-[18vw] text-[#F5F0E8]">
                {dishName.split(' ')[0]}
              </span>
            </div>

            <div className="relative z-10 flex items-center justify-center">
              <motion.div
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: macroZoom ? 1.24 : 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                className="relative h-[min(78vw,44vh)] w-[min(78vw,44vh)] sm:h-[min(56vh,520px)] sm:w-[min(56vh,520px)] lg:h-[min(68vh,600px)] lg:w-[min(68vh,600px)]"
              >
                <img
                  src={dish.image}
                  width={1024}
                  height={1024}
                  alt={dishName}
                  className="h-full w-full object-contain drop-shadow-[0_40px_80px_rgba(0,0,0,0.98)]"
                  draggable={false}
                />
                <CulinaryEffects effect={dish.effect} burstKey={burstKey} macro />

                {/* Interactive Ingredient Decomposition Hotspots */}
                {dish.hotspots.map((spot) => {
                  const isSelected = activeHotspotId === spot.id;
                  return (
                    <div
                      key={spot.id}
                      style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                      className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playTick();
                          setActiveHotspotId(spot.id);
                        }}
                        aria-label={spot.name[language]}
                        className="group relative flex h-7 w-7 items-center justify-center"
                      >
                        <span
                          className={`absolute inset-0 rounded-full border ${
                            isSelected ? 'border-[#C8A97E] animate-pulse-ring' : 'border-[#F5F0E8]/40'
                          }`}
                        />
                        <span
                          className={`h-2.5 w-2.5 rounded-full transition-transform duration-300 ${
                            isSelected
                              ? 'scale-125 bg-[#C8A97E] shadow-[0_0_12px_rgba(200,169,126,0.9)]'
                              : 'bg-[#F5F0E8] group-hover:scale-125 group-hover:bg-[#C8A97E]'
                          }`}
                        />
                      </button>

                      {/* Floating Editorial Callout Label with obsidian legibility backing */}
                      <AnimatePresence>
                        {isSelected && (
                          <motion.div
                            initial={{ opacity: 0, x: spot.align === 'right' ? -8 : 8 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.24 }}
                            className={`pointer-events-none absolute top-1/2 z-30 hidden w-56 -translate-y-1/2 bg-black/84 px-3.5 py-2.5 backdrop-blur-md sm:block ${
                              spot.align === 'right'
                                ? 'left-9 border-l border-[#C8A97E]/75 text-left'
                                : 'right-9 border-r border-[#C8A97E]/75 text-right'
                            }`}
                          >
                            <div className="text-[11.5px] font-medium tracking-[0.04em] text-[#F5F0E8]">
                              {spot.name[language]}
                            </div>
                            <p className="mt-1 text-[9px] tracking-[0.18em] text-[#C8A97E] uppercase">
                              {spot.origin[language]}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-[#F5F0E8]/75">
                              {spot.note[language]}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </motion.div>
            </div>

            {/* Interactive Controls Below Plate: Macro Zoom & Chef Finish Effect */}
            <div className="relative z-20 mt-6 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTick();
                  setMacroZoom((z) => !z);
                }}
                className="inline-flex items-center gap-2 border border-[#F5F0E8]/20 px-4 py-2 text-[9.5px] font-medium tracking-[0.22em] text-[#F5F0E8] uppercase transition-colors hover:border-[#C8A97E] hover:text-[#C8A97E]"
              >
                {macroZoom ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                <span>
                  {macroZoom
                    ? language === 'ru'
                      ? 'СБРОСИТЬ ЗУМ 1.0×'
                      : 'RESET ZOOM 1.0×'
                    : language === 'ru'
                    ? 'МАКРО ЗУМ 1.3×'
                    : 'MACRO ZOOM 1.3×'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleTriggerFinish}
                className="inline-flex items-center gap-2 border border-[#C8A97E]/50 px-4 py-2 text-[9.5px] font-medium tracking-[0.22em] text-[#C8A97E] uppercase transition-colors hover:bg-[#C8A97E] hover:text-black"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{dish.effectLabel[language]}</span>
              </button>
            </div>

            {/* Mobile Ingredient Callout Readout */}
            {activeHotspotId && (
              <div className="mt-4 text-center sm:hidden">
                {dish.hotspots
                  .filter((h) => h.id === activeHotspotId)
                  .map((h) => (
                    <div key={h.id}>
                      <div className="text-[12px] font-medium text-[#F5F0E8]">{h.name[language]}</div>
                      <div className="text-[10px] tracking-[0.18em] text-[#C8A97E] uppercase">
                        {h.origin[language]} · {h.note[language]}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Right Panel: Culinary Story, Allergens, Customizations & Live Pricing */}
          <div className="luxury-scroll relative z-20 flex w-full flex-col justify-between border-t border-[#F5F0E8]/10 bg-black/95 px-6 py-8 sm:px-10 lg:h-full lg:w-[440px] lg:overflow-y-auto lg:border-t-0 lg:border-l lg:pt-20 lg:pb-10 xl:w-[480px]">
            <div className="space-y-7">
              <div>
                <div className="text-[9.5px] tracking-[0.26em] text-[#C8A97E] uppercase">
                  {slideLabel} / {dish.number}
                </div>
                <h2 className="font-editorial mt-1.5 text-[32px] leading-[1.06] font-normal text-[#F5F0E8] sm:text-[38px]">
                  {dishName}
                </h2>
                <p className="mt-3 text-[13px] leading-[1.65] font-light text-[#9E9589]">
                  {dish.story[language]}
                </p>
              </div>

              {/* Culinary Telemetry Row */}
              <div className="grid grid-cols-3 gap-4 border-y border-[#F5F0E8]/10 py-4">
                <div>
                  <div className="flex items-center gap-1.5 text-[9px] tracking-[0.22em] text-[#9E9589] uppercase">
                    <Clock className="h-3 w-3 text-[#C8A97E]" />
                    <span>{UI_COPY.prepTime[language]}</span>
                  </div>
                  <div className="mt-1 text-[13px] text-[#F5F0E8] tabular-nums">
                    {dish.prepMinutes} {UI_COPY.min[language]}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-[9px] tracking-[0.22em] text-[#9E9589] uppercase">
                    <Flame className="h-3 w-3 text-[#C8A97E]" />
                    <span>{language === 'ru' ? 'Энергия' : 'Energy'}</span>
                  </div>
                  <div className="mt-1 text-[13px] text-[#F5F0E8] tabular-nums">
                    {dish.calories} {UI_COPY.kcal[language]}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-[9px] tracking-[0.22em] text-[#9E9589] uppercase">
                    <Wine className="h-3 w-3 text-[#C8A97E]" />
                    <span>{language === 'ru' ? 'Пара' : 'Pairing'}</span>
                  </div>
                  <div className="mt-1 text-[12px] leading-snug text-[#C8A97E]">
                    {dish.pairing[language]}
                  </div>
                  {pairedDrink && (
                    <button
                      type="button"
                      onClick={() => {
                        onAddCustomized(pairedDrink, []);
                        setPairingAdded(true);
                        window.setTimeout(() => setPairingAdded(false), 1400);
                      }}
                      className="mt-1.5 inline-flex items-center gap-1 text-[9px] font-medium tracking-[0.18em] text-[#F5F0E8]/80 uppercase underline decoration-[#C8A97E]/50 underline-offset-4 transition-colors hover:text-[#C8A97E]"
                    >
                      {pairingAdded ? (
                        <>
                          <Check className="h-2.5 w-2.5 text-[#C8A97E]" />
                          <span>{language === 'ru' ? 'Добавлено' : 'Paired'}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-2.5 w-2.5 text-[#C8A97E]" />
                          <span>
                            {language === 'ru'
                              ? `Добавить · €${pairedDrink.price}`
                              : `Add · €${pairedDrink.price}`}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Allergens */}
              <div>
                <h3 className="text-[9.5px] font-medium tracking-[0.26em] text-[#9E9589] uppercase">
                  {UI_COPY.allergens[language]}
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {dish.allergens.length === 0 ? (
                    <span className="text-[12px] text-[#9E9589]">{UI_COPY.allergenFree[language]}</span>
                  ) : (
                    dish.allergens.map((code) => (
                      <span
                        key={code}
                        className="border border-[#C8A97E]/30 px-2.5 py-1 text-[10px] tracking-[0.14em] text-[#F5F0E8]/85 uppercase"
                      >
                        {ALLERGEN_LABELS[code][language]}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* Interactive Customizations */}
              {dish.customizations.length > 0 && (
                <div>
                  <h3 className="text-[9.5px] font-medium tracking-[0.26em] text-[#9E9589] uppercase">
                    {UI_COPY.customization[language]}
                  </h3>
                  <div className="mt-3 divide-y divide-[#F5F0E8]/10 border-y border-[#F5F0E8]/10">
                    {dish.customizations.map((opt) => {
                      const active = selectedOptions.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleOption(opt.id, opt.group)}
                          className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:text-[#C8A97E]"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-4 w-4 items-center justify-center border transition-colors ${
                                active
                                  ? 'border-[#C8A97E] bg-[#C8A97E] text-black'
                                  : 'border-[#F5F0E8]/30 text-transparent'
                              }`}
                            >
                              <Check className="h-3 w-3" />
                            </span>
                            <span className={`text-[13px] ${active ? 'text-[#F5F0E8]' : 'text-[#9E9589]'}`}>
                              {opt.label[language]}
                            </span>
                          </div>
                          <span className="shrink-0 text-[12px] text-[#C8A97E] tabular-nums">
                            {opt.priceDelta === 0
                              ? language === 'ru'
                                ? 'Бесплатно'
                                : 'Complimentary'
                              : opt.priceDelta > 0
                              ? `+€${opt.priceDelta.toFixed(2)}`
                              : `-€${Math.abs(opt.priceDelta).toFixed(2)}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Chef Special Note */}
              <div>
                <label
                  htmlFor="chef-note"
                  className="block text-[9.5px] font-medium tracking-[0.26em] text-[#9E9589] uppercase"
                >
                  {language === 'ru' ? 'Пожелание для кухни' : 'Note for the Chef'}
                </label>
                <input
                  id="chef-note"
                  type="text"
                  maxLength={160}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    language === 'ru'
                      ? 'Например: без чеснока, аллергия на орехи...'
                      : 'e.g. No garlic, sauce on the side...'
                  }
                  className="mt-2 w-full border-b border-[#F5F0E8]/20 bg-transparent pb-2 text-[13px] text-[#F5F0E8] placeholder:text-[#9E9589]/45 focus:border-[#C8A97E] focus:outline-none"
                />
              </div>
            </div>

            {/* Bottom Sticky Add CTA */}
            <div className="mt-8 flex items-center justify-between gap-4 border-t border-[#F5F0E8]/15 pt-6">
              <div>
                <div className="text-[9px] tracking-[0.24em] text-[#9E9589] uppercase">
                  {language === 'ru' ? 'Итого за блюдо' : 'Dish Total'}
                </div>
                <div className="font-editorial mt-0.5 text-[30px] leading-none text-[#F5F0E8] tabular-nums">
                  €{totalPrice.toFixed(2)}
                </div>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleAdd}
                className={`inline-flex items-center gap-3 px-6 py-3.5 text-[10px] font-semibold tracking-[0.22em] uppercase transition-colors ${
                  justAdded
                    ? 'bg-[#C8A97E] text-black'
                    : 'bg-[#F5F0E8] text-black hover:bg-[#C8A97E]'
                }`}
              >
                <span>{justAdded ? UI_COPY.added[language] : UI_COPY.addToOrder[language]}</span>
                {justAdded ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              </motion.button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
