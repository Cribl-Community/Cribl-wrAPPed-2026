import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/** Build when a quarter of a slide shows, un-build under 8%, and call it active past 55%. */
const BUILD_AT = 0.25;
const UNBUILD_BELOW = 0.08;
const ACTIVE_ABOVE = 0.55;
/** motion.css `--build-budget`: every build has settled this long after `.in` lands. */
export const BUILD_BUDGET_MS = 2500;

/**
 * Toggles `.in` on each `[data-slide]` under `root` as it enters and leaves the viewport, so a
 * slide builds while the move is still happening and replays when you come back. The class is set
 * on the element directly, so the section's React className must stay static. Shell marks a slide
 * it pages away from with `.out`; that clears here once the slide has left. The slide it pages to
 * is `.arriving` until `.in` lands here. `.built` follows `.in` by BUILD_BUDGET_MS, once nothing
 * is still sliding in, so inner scrollers can unclip (slides.css) without a transient overflow.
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
    const timers = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        if (e.intersectionRatio >= BUILD_AT) {
          if (!el.classList.contains('in') && !timers.has(el)) {
            timers.set(el, setTimeout(() => {
              timers.delete(el);
              el.classList.add('built');
            }, BUILD_BUDGET_MS));
          }
          el.classList.add('in');
          el.classList.remove('arriving');
        } else if (e.intersectionRatio < UNBUILD_BELOW) {
          clearTimeout(timers.get(el));
          timers.delete(el);
          el.classList.remove('in', 'out', 'built');
          delete el.dataset.next;
        }
        const i = els.indexOf(el);
        if (e.intersectionRatio > ACTIVE_ABOVE && i >= 0) onActiveRef.current(i);
      }
    }, { threshold: [UNBUILD_BELOW, BUILD_AT, 0.6] });
    els.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, [root, slidesKey]);
}
