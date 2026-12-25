import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import * as m from 'motion/react-m';
import { SLIDES } from './data/menuData';
import { dishImage, dishSrcSet } from './data/dishImages';
import { Dish, Language } from './types/menu';
import { useRestaurantState } from './hooks/useCart';
import { useReducedMotion } from './hooks/useReducedMotion';
import { applySeo } from './lib/seo';
import { useStage } from './lib/stage';
import { useWheelSteps } from './lib/useWheelSteps';
import { soundEngine } from './utils/sound';
import { EditorialPreloader, shouldPreload } from './components/EditorialPreloader';
import { LuxuryCursor } from './components/LuxuryCursor';
import { HeaderChrome } from './components/HeaderChrome';
import { BottomNav } from './components/BottomNav';
import { IntroSlide } from './components/IntroSlide';
import { CategorySlideView } from './components/CategorySlideView';

const loadMacro = () => import('./components/MacroCloseUpModal');
const loadCart = () => import('./components/CartDrawer');
const loadMenu = () => import('./components/MenuOverlay');
const loadReservation = () => import('./components/ReservationModal');
const MacroCloseUpModal = lazy(() => loadMacro().then((x) => ({ default: x.MacroCloseUpModal })));
const CartDrawer = lazy(() => loadCart().then((x) => ({ default: x.CartDrawer })));
const MenuOverlay = lazy(() => loadMenu().then((x) => ({ default: x.MenuOverlay })));
const ReservationModal = lazy(() => loadReservation().then((x) => ({ default: x.ReservationModal })));

let dialogs: Promise<unknown> | null = null;
/** All dialogs at once. A failed request is forgotten, so the next attempt asks again. */
function loadDialogs(): Promise<unknown> {
  dialogs ??= Promise.all([loadMacro(), loadCart(), loadMenu(), loadReservation()]).catch((error) => {
    dialogs = null;
    throw error;
  });
  return dialogs;
}

const LANG_KEY = 'ldv_lang_v1';
const LAST = SLIDES.length - 1;

type DishIndices = Record<string, number>;
type Dialog = 'cart' | 'menu' | 'reservation' | null;

function detectInitialLanguage(): Language {
  try {
    const asked = new URLSearchParams(window.location.search).get('lang');
    if (asked === 'ru' || asked === 'en') return asked;
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'ru' || saved === 'en') return saved;
  } catch {
    // Storage can be blocked. Fall through to the browser setting.
  }
  return navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'ru';
}

/** Reads #slide/dish. Anything unknown falls back to the first screen. */
function parseRoute(): { slideIndex: number; dish: DishIndices } {
  const [slideId, dishId] = window.location.hash.slice(1, 81).split('/');
  const slide = SLIDES.find((s) => s.id === slideId);
  if (!slide) return { slideIndex: 0, dish: {} };
  const at = slide.dishes.findIndex((d) => d.id === dishId);
  return { slideIndex: slide.index, dish: at >= 0 ? { [slide.id]: at } : {} };
}

export function App() {
  const reducedMotion = useReducedMotion();
  const stage = useStage();
  const [language, setLanguage] = useState<Language>(detectInitialLanguage);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [loading, setLoading] = useState(shouldPreload);

  const [route] = useState(parseRoute);
  const [view, setView] = useState({ index: route.slideIndex, dir: 1 });
  const [dishIndices, setDishIndices] = useState<DishIndices>(route.dish);

  const [closeUp, setCloseUp] = useState<{ dish: Dish; from: DOMRect | null } | null>(null);
  const [lifted, setLifted] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dialogsReady, setDialogsReady] = useState(false);
  const [cartPulseKey, setCartPulseKey] = useState(0);
  const [liveStatus, setLiveStatus] = useState('');

  const cart = useRestaurantState();
  const { addToCart } = cart;

  const slide = SLIDES[view.index];
  const dishIndex = dishIndices[slide.id] ?? 0;
  const activeDish: Dish | undefined = slide.dishes[dishIndex];
  const modalOpen = Boolean(closeUp || dialog);

  /** Opens a dialog only once its code has arrived: until then the page stays usable. */
  const withDialogs = useCallback(
    (show: () => void) => {
      if (dialogsReady) {
        show();
        return;
      }
      loadDialogs().then(
        () => {
          setDialogsReady(true);
          show();
        },
        () => {
          // Offline or mid-release. public/recover.js reloads the page if that would help.
        }
      );
    },
    [dialogsReady]
  );

  const goToSlide = useCallback((next: number) => {
    setView((prev) => {
      const index = Math.max(0, Math.min(LAST, next));
      return index === prev.index ? prev : { index, dir: index > prev.index ? 1 : -1 };
    });
  }, []);

  const stepSlide = useCallback((delta: number) => {
    setView((prev) => {
      const index = Math.max(0, Math.min(LAST, prev.index + delta));
      return index === prev.index ? prev : { index, dir: delta > 0 ? 1 : -1 };
    });
  }, []);

  const selectDish = useCallback(
    (next: number | ((current: number) => number)) => {
      const n = slide.dishes.length;
      if (n === 0) return;
      soundEngine.playTick();
      setDishIndices((prev) => {
        const wanted = typeof next === 'function' ? next(prev[slide.id] ?? 0) : next;
        return { ...prev, [slide.id]: ((wanted % n) + n) % n };
      });
    },
    [slide]
  );

  const stepDish = useCallback((delta: number) => selectDish((i) => i + delta), [selectDish]);

  const jumpToDish = useCallback(
    (slideIndex: number, at: number) => {
      setDishIndices((prev) => ({ ...prev, [SLIDES[slideIndex].id]: at }));
      goToSlide(slideIndex);
    },
    [goToSlide]
  );

  const firstView = useRef(true);
  useEffect(() => {
    if (firstView.current) firstView.current = false;
    else soundEngine.playSlide();
  }, [view.index]);

  // Language, title, description and address bar follow what is on screen.
  useEffect(() => {
    try {
      localStorage.setItem(LANG_KEY, language);
    } catch {
      // The choice simply will not be remembered.
    }
  }, [language]);

  useEffect(() => {
    applySeo(slide, activeDish, language);
    const hash = activeDish ? `#${slide.id}/${activeDish.id}` : `#${slide.id}`;
    const bare = slide.id === 'intro' && !window.location.hash;
    if (!bare && window.location.hash !== hash) window.history.replaceState(null, '', hash);
    if (activeDish) setLiveStatus(`${slide.navLabel[language]}: ${activeDish.name[language]}`);
  }, [slide, activeDish, language]);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseRoute();
      setDishIndices((prev) => ({ ...prev, ...next.dish }));
      goToSlide(next.slideIndex);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [goToSlide]);

  // Warm up what the guest is likely to open next, once the current view is done.
  useEffect(() => {
    if (loading) return;
    const timer = window.setTimeout(() => {
      const next: (string | undefined)[] = [];
      for (const near of [SLIDES[view.index + 1], SLIDES[view.index - 1]]) {
        if (near) next.push(near.dishes[dishIndices[near.id] ?? 0]?.id);
      }
      next.forEach((slug) => {
        if (!slug) return;
        const image = new Image();
        image.sizes = `${Math.round(stage.plate)}px`;
        image.srcset = dishSrcSet(slug);
        image.src = dishImage(slug, 640);
      });
      if (!dialogsReady) {
        loadDialogs().then(
          () => setDialogsReady(true),
          () => {
            // They will be requested again when one is opened.
          }
        );
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [view.index, dishIndices, dialogsReady, loading, stage.plate]);

  useWheelSteps({ enabled: !modalOpen && !loading, onVertical: stepSlide, onHorizontal: stepDish });

  useEffect(() => {
    if (modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.matches('input, textarea, select')) return;
      const actions: Record<string, () => void> = {
        ArrowDown: () => stepSlide(1),
        PageDown: () => stepSlide(1),
        ArrowUp: () => stepSlide(-1),
        PageUp: () => stepSlide(-1),
        ArrowRight: () => stepDish(1),
        ArrowLeft: () => stepDish(-1),
        Home: () => goToSlide(0),
        End: () => goToSlide(LAST),
        // Physical keys, so that the shortcuts also work in the Russian layout.
        KeyM: () => withDialogs(() => setDialog('menu')),
        KeyC: () => withDialogs(() => setDialog('cart')),
      };
      const digit = /^(?:Digit|Numpad)([1-7])$/.exec(e.code);
      const action = digit ? () => goToSlide(Number(digit[1]) - 1) : actions[e.key] ?? actions[e.code];
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, goToSlide, stepDish, stepSlide, withDialogs]);

  const touch = useRef<{ x: number; y: number; t: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const p = e.touches[0];
    touch.current = e.touches.length === 1 ? { x: p.clientX, y: p.clientY, t: e.timeStamp } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const from = touch.current;
    touch.current = null;
    if (!from || modalOpen) return;
    const dx = e.changedTouches[0].clientX - from.x;
    const dy = e.changedTouches[0].clientY - from.y;
    const speed = Math.abs(dy) / Math.max(1, e.timeStamp - from.t);
    if (Math.abs(dy) > Math.abs(dx) * 1.2 && (Math.abs(dy) > 60 || (Math.abs(dy) > 24 && speed > 0.45))) {
      stepSlide(dy < 0 ? 1 : -1);
    }
  };

  const addDish = useCallback(
    (dish: Dish, optionIds: string[] = [], note?: string) => {
      addToCart(dish, optionIds, note);
      soundEngine.playAdd();
      setCartPulseKey((k) => k + 1);
      setLiveStatus(language === 'ru' ? `${dish.name.ru}: добавлено в заказ` : `${dish.name.en}: added to order`);
    },
    [addToCart, language]
  );

  const inspect = useCallback((dish: Dish, from: DOMRect | null) => {
    soundEngine.playTick();
    withDialogs(() => setCloseUp({ dish, from }));
  }, [withDialogs]);

  const open = (next: Dialog) => {
    soundEngine.playTick();
    withDialogs(() => setDialog(next));
  };

  const onLoaded = useCallback(() => setLoading(false), []);
  const motionCustom = { dir: view.dir, h: stage.h };

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <EditorialPreloader language={language} active={loading} onDone={onLoaded} />
        <LuxuryCursor />

        <h1 className="sr-only">
          {[slide.backdropWord[language], slide.backdropSub?.[language]].filter(Boolean).join(' ')}
        </h1>
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveStatus}
        </div>

        <div
          inert={modalOpen || loading}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          className="relative h-dvh w-full touch-none overflow-hidden bg-black text-ivory select-none"
        >
          <HeaderChrome
            currentSlide={slide}
            language={language}
            onToggleLanguage={() => {
              soundEngine.playTick();
              setLanguage((l) => (l === 'en' ? 'ru' : 'en'));
            }}
            soundEnabled={soundEnabled}
            onToggleSound={() => {
              soundEngine.setEnabled(!soundEnabled);
              setSoundEnabled(!soundEnabled);
            }}
            cartCount={cart.totalCount}
            cartPulseKey={cartPulseKey}
            onOpenMenu={() => open('menu')}
            onOpenCart={() => open('cart')}
            onGoIntro={() => goToSlide(0)}
          />

          <main className="absolute inset-0">
            <AnimatePresence custom={motionCustom}>
              <Slide key={slide.id} custom={motionCustom} waiting={loading} still={reducedMotion}>
                {slide.id === 'intro' ? (
                  <IntroSlide
                    language={language}
                    stage={stage}
                    direction={view.dir}
                    onExplore={() => goToSlide(1)}
                    onReserve={() => open('reservation')}
                  />
                ) : (
                  <CategorySlideView
                    slide={slide}
                    activeDishIndex={dishIndex}
                    direction={view.dir}
                    language={language}
                    stage={stage}
                    lifted={lifted}
                    onSelectDish={selectDish}
                    onStepDish={stepDish}
                    onAddToOrder={addDish}
                    onInspect={inspect}
                  />
                )}
              </Slide>
            </AnimatePresence>
          </main>

          <BottomNav
            activeSlideIndex={view.index}
            language={language}
            onSelectSlide={goToSlide}
            onNextSlide={() => stepSlide(1)}
          />
        </div>

        {dialogsReady && (
          <Suspense fallback={null}>
            <MacroCloseUpModal
              dish={closeUp?.dish ?? null}
              from={closeUp?.from ?? null}
              language={language}
              onLift={setLifted}
              onClose={() => setCloseUp(null)}
              onAdd={addDish}
            />
            <CartDrawer
              open={dialog === 'cart'}
              language={language}
              items={cart.items}
              orders={cart.orders}
              subtotal={cart.subtotal}
              onClose={() => setDialog(null)}
              onAddQuickDish={addDish}
              onUpdateQuantity={cart.updateQuantity}
              onRemoveItem={cart.removeItem}
              onClearCart={cart.clearCart}
              onPlaceOrder={cart.placeOrder}
              onAdvanceOrderStatus={cart.advanceOrderStatus}
            />
            <MenuOverlay
              open={dialog === 'menu'}
              language={language}
              onClose={() => setDialog(null)}
              onJumpToDish={jumpToDish}
              onJumpToSlide={goToSlide}
              onOpenReservation={() => setDialog('reservation')}
            />
            <ReservationModal
              open={dialog === 'reservation'}
              language={language}
              reservations={cart.reservations}
              onClose={() => setDialog(null)}
              onCreateReservation={cart.createReservation}
            />
          </Suspense>
        )}
      </MotionConfig>
    </LazyMotion>
  );
}

interface SlideProps {
  custom: { dir: number; h: number };
  waiting: boolean;
  still: boolean;
  children: React.ReactNode;
}

/** Holds one screen. Its parts read `enter`, `center` and `exit` from here and move on their own. */
const Slide: React.FC<SlideProps> = ({ custom, waiting, still, children }) => (
  <m.div
    custom={custom}
    initial="enter"
    animate={waiting ? 'enter' : 'center'}
    exit="exit"
    variants={still ? { enter: { opacity: 0 }, center: { opacity: 1 }, exit: { opacity: 0 } } : undefined}
    className="absolute inset-0"
  >
    {children}
  </m.div>
);

export default App;
