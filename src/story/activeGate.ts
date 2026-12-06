import { DEFAULT_LOCK_MS } from './pager';

/** How long the active-slide gate may last when `scrollend` never fires. */
export const GATE_FALLBACK_MS = Math.max(DEFAULT_LOCK_MS, 2000);

/**
 * The section whose top is nearest the viewport top. On a tie (or no layout, as in jsdom) the
 * current slide wins.
 */
export function nearestTop(els: ArrayLike<HTMLElement>, current: number): number {
  let best = Math.max(0, Math.min(els.length - 1, current));
  let bestDist = Math.abs(els[best].getBoundingClientRect().top);
  for (let i = 0; i < els.length; i++) {
    const d = Math.abs(els[i].getBoundingClientRect().top);
    if (d < bestDist) {
      best = i;
      bestDist = d;
    }
  }
  return best;
}
