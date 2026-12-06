import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/** Build when a quarter of a slide shows, un-build under 8%, and call it active past 55%. */
const BUILD_AT = 0.25;
const UNBUILD_BELOW = 0.08;
const ACTIVE_ABOVE = 0.55;

/**
 * Toggles `.in` on each `[data-slide]` under `root` as it enters and leaves the viewport, so a
 * slide builds while the move is still happening and replays when you come back. The class is set
 * on the element directly, so the section's React className must stay static. Shell marks a slide
 * it pages away from with `.out`; that clears here once the slide has left. The slide it pages to
 * is `.arriving` until `.in` lands here.
 */
export function useBuild(root: RefObject<HTMLElement | null>, slidesKey: unknown, onActive: (index: number) => void): void {
  const onActiveRef = useRef(onActive);
  useEffect(() => {
    onActiveRef.current = onActive;
  }, [onActive]);

  useEffect(() => {
    const host = root.current;
    if (!host) return;
    const els = [...host.querySelectorAll<HTMLElement>('[data-slide]')];
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        if (e.intersectionRatio >= BUILD_AT) {
          el.classList.add('in');
          el.classList.remove('arriving');
        } else if (e.intersectionRatio < UNBUILD_BELOW) {
          el.classList.remove('in', 'out');
          delete el.dataset.next;
        }
        const i = els.indexOf(el);
        if (e.intersectionRatio > ACTIVE_ABOVE && i >= 0) onActiveRef.current(i);
      }
    }, { threshold: [UNBUILD_BELOW, BUILD_AT, 0.6] });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [root, slidesKey]);
}
