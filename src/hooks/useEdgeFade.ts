import { RefObject, useEffect } from 'react';

/**
 * Marks a scrolling row with data-before / data-after while there is more to see on that side.
 * The `edge-fade` class turns the marks into a soft edge, so no word is cut through a letter.
 */
export function useEdgeFade(ref: RefObject<HTMLElement | null>, onResize?: () => void) {
  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    const update = () => {
      const rest = row.scrollWidth - row.clientWidth - row.scrollLeft;
      row.toggleAttribute('data-before', row.scrollLeft > 2);
      row.toggleAttribute('data-after', rest > 2);
    };
    // Fonts, the language and the window all change where the items sit.
    const observer = new ResizeObserver(() => {
      onResize?.();
      update();
    });
    observer.observe(row);
    for (const item of row.children) observer.observe(item);
    row.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      row.removeEventListener('scroll', update);
    };
  }, [ref, onResize]);
}
