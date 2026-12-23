import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { SLIDES } from './data/menuData';
import { Dish, Language } from './types/menu';
import { useRestaurantState } from './hooks/useCart';
import { useReducedMotion } from './hooks/useReducedMotion';
import { soundEngine } from './utils/sound';
import { EditorialPreloader } from './components/EditorialPreloader';
import { LuxuryCursor } from './components/LuxuryCursor';
import { HeaderChrome } from './components/HeaderChrome';
import { BottomNav } from './components/BottomNav';
import { IntroSlide } from './components/IntroSlide';
import { CategorySlideView } from './components/CategorySlideView';
import { MacroCloseUpModal } from './components/MacroCloseUpModal';
import { CartDrawer } from './components/CartDrawer';
import { MenuOverlay } from './components/MenuOverlay';
import { ReservationModal } from './components/ReservationModal';

const LANG_KEY = 'ldv_lang_v1';

function detectInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'ru' || saved === 'en') return saved;
    if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ru')) {
      return 'ru';
    }
  } catch {
    // Ignore storage errors
  }
  return 'ru';
}

function parseInitialRoute(): { slideIndex: number; dishIndices: Record<string, number> } {
  const defaults: Record<string, number> = {
    antipasti: 0,
    pasta: 0,
    secondi: 0,
    pizza: 0,
    dolci: 0,
    bevande: 0,
  };
  if (typeof window === 'undefined') return { slideIndex: 0, dishIndices: defaults };
  const raw = window.location.hash.replace(/^#/, '').trim();
  if (!raw || raw.length > 80) return { slideIndex: 0, dishIndices: defaults };
  const [slideSlug, dishSlug] = raw.split('/');
  const foundSlide = SLIDES.find((s) => s.id === slideSlug);
  if (!foundSlide) return { slideIndex: 0, dishIndices: defaults };

  if (dishSlug && foundSlide.dishes.length > 0) {
    const foundDishIdx = foundSlide.dishes.findIndex((d) => d.id === dishSlug);
    if (foundDishIdx >= 0) {
      defaults[foundSlide.id] = foundDishIdx;
    }
  }
  return { slideIndex: foundSlide.index, dishIndices: defaults };
}

export function App() {
  const reducedMotion = useReducedMotion();
  const [language, setLanguage] = useState<Language>(detectInitialLanguage);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const initialRoute = useRef(parseInitialRoute());
  const [slideIndex, setSlideIndex] = useState(initialRoute.current.slideIndex);
  const [slideDirection, setSlideDirection] = useState(1);
  const [dishIndices, setDishIndices] = useState<Record<string, number>>(
    initialRoute.current.dishIndices
  );
  const [dishDirection, setDishDirection] = useState(1);

  const [closeUpDish, setCloseUpDish] = useState<Dish | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reservationOpen, setReservationOpen] = useState(false);
  const [cartPulseKey, setCartPulseKey] = useState(0);
  const [liveStatus, setLiveStatus] = useState('');

  const {
    items,
    orders,
    reservations,
    totalCount,
    subtotal,
    addToCart,
    updateQuantity,
    removeItem,
    clearCart,
    placeOrder,
    advanceOrderStatus,
    createReservation,
  } = useRestaurantState();

  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const rafPointerRef = useRef<number | null>(null);
  const wheelLockUntilRef = useRef<number>(0);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const anyModalOpen = Boolean(closeUpDish || cartOpen || menuOpen || reservationOpen);
  const currentSlide = SLIDES[slideIndex];

  // Sync <html lang>, dynamic SEO <title>, and <meta name="description"> with active slide + language
  useEffect(() => {
    try {
      localStorage.setItem(LANG_KEY, language);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.lang = language;

    const activeDish = currentSlide.dishes[dishIndices[currentSlide.id] ?? 0];
    if (currentSlide.id === 'intro') {
      document.title =
        language === 'ru'
          ? 'LA DOLCE VITA — Итальянский ресторан высокой кухни | Милан'
          : 'LA DOLCE VITA — Ristorante Italiano | Fine Dining Milano';
    } else {
      const courseLabel = currentSlide.navLabel[language];
      const dishLabel = activeDish ? ` · ${activeDish.name[language]}` : '';
      document.title = `${courseLabel}${dishLabel} — LA DOLCE VITA`;
    }

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        language === 'ru'
          ? 'LA DOLCE VITA — итальянский ресторан с двумя звёздами Мишлен в Милане. 6 курсов и 25 авторских блюд с интерактивной подачей и живым заказом.'
          : 'LA DOLCE VITA — Two-Michelin-Star Italian Fine Gastronomy in Milan. Explore 6 courses and 25 artisanal creations with live kitchen ordering.'
      );
    }
  }, [language, currentSlide, dishIndices]);

  // Sync active slide & dish to URL hash cleanly
  useEffect(() => {
    const activeDish = currentSlide.dishes[dishIndices[currentSlide.id] ?? 0];
    const nextHash = activeDish ? `#${currentSlide.id}/${activeDish.id}` : `#${currentSlide.id}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, [currentSlide, dishIndices]);

  // Listen for manual URL hash changes / browser back-forward navigation
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseInitialRoute();
      setSlideIndex((prev) => {
        if (parsed.slideIndex !== prev) {
          setSlideDirection(parsed.slideIndex > prev ? 1 : -1);
        }
        return parsed.slideIndex;
      });
      setDishIndices((prev) => ({ ...prev, ...parsed.dishIndices }));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const goToSlide = useCallback((nextIndex: number) => {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, nextIndex));
    setSlideIndex((prev) => {
      if (prev === clamped) return prev;
      setSlideDirection(clamped > prev ? 1 : -1);
      soundEngine.playSlide();
      return clamped;
    });
  }, []);

  const stepSlide = useCallback((delta: number) => {
    setSlideIndex((prev) => {
      const next = Math.max(0, Math.min(SLIDES.length - 1, prev + delta));
      if (next === prev) return prev;
      setSlideDirection(delta > 0 ? 1 : -1);
      soundEngine.playSlide();
      return next;
    });
  }, []);

  const selectDishOnCurrent = useCallback(
    (dishIdx: number) => {
      const slide = SLIDES[slideIndex];
      if (!slide || slide.dishes.length === 0) return;
      soundEngine.playTick();
      setDishIndices((prev) => {
        const curr = prev[slide.id] ?? 0;
        const normalized = ((dishIdx % slide.dishes.length) + slide.dishes.length) % slide.dishes.length;
        if (normalized !== curr) {
          setDishDirection(normalized > curr ? 1 : -1);
        }
        return {
          ...prev,
          [slide.id]: normalized,
        };
      });
    },
    [slideIndex]
  );

  const stepDishOnCurrent = useCallback(
    (delta: number) => {
      const slide = SLIDES[slideIndex];
      if (!slide || slide.dishes.length === 0) return;
      soundEngine.playTick();
      setDishDirection(delta >= 0 ? 1 : -1);
      setDishIndices((prev) => {
        const curr = prev[slide.id] ?? 0;
        const len = slide.dishes.length;
        return {
          ...prev,
          [slide.id]: ((curr + delta) % len + len) % len,
        };
      });
    },
    [slideIndex]
  );

  const handleJumpToDish = useCallback(
    (targetSlideIndex: number, targetDishIndex: number) => {
      const targetSlide = SLIDES[targetSlideIndex];
      if (!targetSlide) return;
      setDishDirection(1);
      setDishIndices((prev) => ({ ...prev, [targetSlide.id]: targetDishIndex }));
      goToSlide(targetSlideIndex);
    },
    [goToSlide]
  );

  const handleQuickAdd = useCallback(
    (dish: Dish) => {
      addToCart(dish);
      soundEngine.playAdd();
      setCartPulseKey((k) => k + 1);
      setLiveStatus(
        language === 'ru'
          ? `${dish.name.ru} добавлено в заказ`
          : `${dish.name.en} added to order`
      );
    },
    [addToCart, language]
  );

  const handleCustomizedAdd = useCallback(
    (dish: Dish, selectedOptionIds: string[], note?: string) => {
      addToCart(dish, selectedOptionIds, note);
      soundEngine.playAdd();
      setCartPulseKey((k) => k + 1);
      setLiveStatus(
        language === 'ru'
          ? `${dish.name.ru} добавлено в заказ`
          : `${dish.name.en} added to order`
      );
    },
    [addToCart, language]
  );

  // Preload adjacent slide images
  useEffect(() => {
    const preloadSlide = (idx: number) => {
      const s = SLIDES[idx];
      if (!s) return;
      s.dishes.forEach((d) => {
        const img = new Image();
        img.src = d.image;
      });
    };
    preloadSlide(slideIndex);
    if (slideIndex + 1 < SLIDES.length) preloadSlide(slideIndex + 1);
    if (slideIndex - 1 >= 0) preloadSlide(slideIndex - 1);
  }, [slideIndex]);

  // Smooth cursor parallax
  useEffect(() => {
    if (reducedMotion) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      if (rafPointerRef.current !== null) cancelAnimationFrame(rafPointerRef.current);
      rafPointerRef.current = requestAnimationFrame(() => {
        setPointer({ x: nx, y: ny });
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (rafPointerRef.current !== null) cancelAnimationFrame(rafPointerRef.current);
    };
  }, [reducedMotion]);

  // Smart wheel scroll handler with inertia gating
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (anyModalOpen) return;
      const now = Date.now();
      if (now < wheelLockUntilRef.current) return;

      const absY = Math.abs(e.deltaY);
      const absX = Math.abs(e.deltaX);

      if (absX > absY && absX > 36 && currentSlide.dishes.length > 1) {
        wheelLockUntilRef.current = now + 520;
        stepDishOnCurrent(e.deltaX > 0 ? 1 : -1);
        return;
      }

      if (absY > 28) {
        wheelLockUntilRef.current = now + 760;
        stepSlide(e.deltaY > 0 ? 1 : -1);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [anyModalOpen, currentSlide.dishes.length, stepDishOnCurrent, stepSlide]);

  // Full keyboard navigation suite
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (isInput || anyModalOpen) return;

      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        stepSlide(1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        stepSlide(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepDishOnCurrent(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepDishOnCurrent(-1);
      } else if (e.key >= '1' && e.key <= '7') {
        goToSlide(Number(e.key) - 1);
      } else if (e.key.toLowerCase() === 'm') {
        setMenuOpen(true);
      } else if (e.key.toLowerCase() === 'c') {
        setCartOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anyModalOpen, goToSlide, stepDishOnCurrent, stepSlide]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (anyModalOpen) return;
    touchStartYRef.current = e.touches[0].clientY;
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (anyModalOpen || touchStartYRef.current === null || touchStartXRef.current === null) return;
    const dy = e.changedTouches[0].clientY - touchStartYRef.current;
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartYRef.current = null;
    touchStartXRef.current = null;

    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 54) {
      stepSlide(dy < 0 ? 1 : -1);
    }
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEngine.setEnabled(next);
  };

  return (
    <MotionConfig reducedMotion="user">
      <EditorialPreloader language={language} />
      <LuxuryCursor />

      <main
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative h-dvh w-screen overflow-hidden bg-black text-[#F5F0E8] select-none"
      >
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveStatus}
        </div>

        {/* Minimal Persistent Luxury Top Chrome */}
        <HeaderChrome
          currentSlide={currentSlide}
          language={language}
          onToggleLanguage={() => {
            soundEngine.playTick();
            setLanguage((l) => (l === 'en' ? 'ru' : 'en'));
          }}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          cartCount={totalCount}
          cartPulseKey={cartPulseKey}
          onOpenMenu={() => {
            soundEngine.playTick();
            setMenuOpen(true);
          }}
          onOpenCart={() => {
            soundEngine.playTick();
            setCartOpen(true);
          }}
          onGoIntro={() => goToSlide(0)}
        />

        {/* Whisper-Minimal Vertical 7-Slide Progress Rail (Desktop Right Edge) */}
        <aside
          aria-label={language === 'ru' ? 'Навигация по курсам' : 'Course progress'}
          className="fixed top-1/2 right-4 z-40 hidden -translate-y-1/2 flex-col items-center gap-2.5 xl:flex"
        >
          {SLIDES.map((s) => {
            const active = s.index === slideIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => goToSlide(s.index)}
                aria-label={`${s.number} ${s.navLabel[language]}`}
                title={`${s.number} · ${s.navLabel[language]}`}
                className="group flex h-4 w-4 items-center justify-center"
              >
                <span
                  className={`block transition-all duration-300 ${
                    active
                      ? 'h-4 w-[2px] bg-[#C8A97E]'
                      : 'h-1.5 w-[1.5px] bg-[#F5F0E8]/25 group-hover:h-3 group-hover:bg-[#F5F0E8]/70'
                  }`}
                />
              </button>
            );
          })}
        </aside>

        {/* 7 Fullscreen Slides Stage */}
        <div className="relative h-full w-full">
          <AnimatePresence mode="wait" custom={slideDirection} initial={false}>
            <motion.div
              key={currentSlide.id}
              custom={slideDirection}
              initial={
                reducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: slideDirection > 0 ? 44 : -44, scale: 0.985 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                reducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: slideDirection > 0 ? -36 : 36, scale: 0.985 }
              }
              transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
              className="h-full w-full"
            >
              {currentSlide.id === 'intro' ? (
                <IntroSlide
                  language={language}
                  pointer={pointer}
                  onExplore={() => goToSlide(1)}
                  onReserve={() => {
                    soundEngine.playTick();
                    setReservationOpen(true);
                  }}
                />
              ) : (
                <CategorySlideView
                  slide={currentSlide}
                  activeDishIndex={dishIndices[currentSlide.id] ?? 0}
                  dishDirection={dishDirection}
                  language={language}
                  pointer={pointer}
                  onSelectDish={selectDishOnCurrent}
                  onStepDish={stepDishOnCurrent}
                  onAddToOrder={handleQuickAdd}
                  onOpenCloseUp={(dish) => {
                    soundEngine.playTick();
                    setCloseUpDish(dish);
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bottom 7-Slide Direct Category Selector */}
        <BottomNav
          activeSlideIndex={slideIndex}
          language={language}
          onSelectSlide={goToSlide}
          onNextSlide={() => stepSlide(1)}
        />

        {/* Interactive Overlays */}
        <MacroCloseUpModal
          dish={closeUpDish}
          language={language}
          onClose={() => setCloseUpDish(null)}
          onAddCustomized={handleCustomizedAdd}
        />

        <CartDrawer
          open={cartOpen}
          language={language}
          items={items}
          orders={orders}
          subtotal={subtotal}
          onClose={() => setCartOpen(false)}
          onAddQuickDish={handleQuickAdd}
          onUpdateQuantity={updateQuantity}
          onRemoveItem={removeItem}
          onClearCart={clearCart}
          onPlaceOrder={placeOrder}
          onAdvanceOrderStatus={advanceOrderStatus}
        />

        <MenuOverlay
          open={menuOpen}
          language={language}
          onClose={() => setMenuOpen(false)}
          onJumpToDish={handleJumpToDish}
          onJumpToSlide={goToSlide}
          onOpenReservation={() => setReservationOpen(true)}
        />

        <ReservationModal
          open={reservationOpen}
          language={language}
          reservations={reservations}
          onClose={() => setReservationOpen(false)}
          onCreateReservation={createReservation}
        />
      </main>
    </MotionConfig>
  );
}

export default App;
