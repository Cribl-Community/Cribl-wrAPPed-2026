/**
 * Paged navigation: one deliberate gesture moves one slide. Pure and time-driven: every call is
 * given the current time `t` in ms, so it needs no timers and tests need no fake clock.
 *
 * Results: 1 / -1 move forward / back; 0 means handled but no move (the caller still stops the
 * native scroll); `null` (keys only) means not ours, leave the browser alone.
 */
export interface Pager {
  wheel(deltaY: number, deltaMode: number, t: number): -1 | 0 | 1;
  touch(dy: number, t: number): -1 | 0 | 1;
  /** `shift`: Shift+Space goes back. */
  key(key: string, t: number, focusOnControl: boolean, shift?: boolean): -1 | 0 | 1 | 'first' | 'last' | null;
}

export interface PagerOptions {
  /** px of wheel travel before a move (default 60). */
  threshold?: number;
  /** A gesture ends after this long with no wheel events (default 220 ms). */
  quietMs?: number;
  /** Minimum time between moves (default 750 ms). */
  lockMs?: number;
}

/** Default minimum time between moves; the Shell also uses it to bound a programmatic move. */
export const DEFAULT_LOCK_MS = 750;
/** Wheel deltaMode 1 counts lines; one line is about 16 px. */
const LINE_PX = 16;
/** A swipe must travel more than this to move. */
const TOUCH_PX = 50;

export function createPager(o: PagerOptions = {}): Pager {
  const threshold = o.threshold ?? 60;
  const quietMs = o.quietMs ?? 220;
  const lockMs = o.lockMs ?? DEFAULT_LOCK_MS;

  let acc = 0;
  let gestureUsed = false;
  let lastWheel = -Infinity;
  let lockedUntil = -Infinity;

  const step = (dir: -1 | 1, t: number): -1 | 1 => {
    lockedUntil = t + lockMs;
    return dir;
  };
  const locked = (t: number) => t < lockedUntil;

  return {
    wheel(deltaY, deltaMode, t) {
      if (t - lastWheel > quietMs) {
        acc = 0;
        gestureUsed = false;
      }
      lastWheel = t;
      // The rest of a used gesture (trackpad momentum) and anything inside the lock is ignored.
      if (gestureUsed || locked(t)) return 0;
      acc += deltaMode === 1 ? deltaY * LINE_PX : deltaY;
      if (Math.abs(acc) < threshold) return 0;
      const dir = acc > 0 ? 1 : -1;
      acc = 0;
      gestureUsed = true;
      return step(dir, t);
    },

    touch(dy, t) {
      if (Math.abs(dy) <= TOUCH_PX || locked(t)) return 0;
      return step(dy > 0 ? 1 : -1, t);
    },

    key(key, t, focusOnControl, shift = false) {
      if (key === 'Home') return 'first';
      if (key === 'End') return 'last';
      // Space and Page Down press a focused button or link instead.
      if ((key === ' ' || key === 'PageDown') && focusOnControl) return null;
      if (key === ' ' && shift) return locked(t) ? 0 : step(-1, t);
      if (key === 'ArrowDown' || key === 'PageDown' || key === ' ') return locked(t) ? 0 : step(1, t);
      if (key === 'ArrowUp' || key === 'PageUp') return locked(t) ? 0 : step(-1, t);
      return null;
    },
  };
}
