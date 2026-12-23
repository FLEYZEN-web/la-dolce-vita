import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Language } from '../types/menu';
import { UI_COPY } from '../data/menuData';
import { useReducedMotion } from '../hooks/useReducedMotion';

const SESSION_KEY = 'ldv_preloader_seen_v1';

interface EditorialPreloaderProps {
  language: Language;
}

export const EditorialPreloader: React.FC<EditorialPreloaderProps> = ({ language }) => {
  const reducedMotion = useReducedMotion();
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
      return !sessionStorage.getItem(SESSION_KEY);
    } catch {
      return false;
    }
  });
  const [progress, setProgress] = useState(14);

  useEffect(() => {
    if (!visible || reducedMotion) {
      setVisible(false);
      return;
    }

    const assets = ['/dishes/intro-hero.webp', '/dishes/antipasti-burrata.webp'];
    assets.forEach((src) => {
      const img = new Image();
      img.src = src;
    });

    const t1 = window.setTimeout(() => setProgress(68), 160);
    const t2 = window.setTimeout(() => setProgress(100), 540);
    const t3 = window.setTimeout(() => {
      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      setVisible(false);
    }, 920);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [visible, reducedMotion]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          aria-hidden="true"
          initial={{ y: 0, opacity: 1 }}
          exit={{ y: '-100%', opacity: 1 }}
          transition={{ duration: 0.72, ease: [0.76, 0, 0.24, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black px-6"
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center text-center"
          >
            <span className="text-[9px] font-medium tracking-[0.42em] text-[#C8A97E] uppercase">
              {UI_COPY.cityStamp[language]}
            </span>
            <div className="font-editorial mt-3 text-[34px] font-normal tracking-[0.22em] text-[#F5F0E8] sm:text-[44px]">
              LA DOLCE VITA
            </div>
            <div className="mt-1.5 text-[9px] tracking-[0.34em] text-[#9E9589] uppercase">
              {UI_COPY.brandSub[language]}
            </div>

            <div className="mt-8 h-[1px] w-44 overflow-hidden bg-[#F5F0E8]/15">
              <motion.div
                className="h-full bg-[#C8A97E]"
                initial={{ width: '0%' }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
