import { useCallback, useState, useSyncExternalStore } from 'react';

const REDUCED = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void): () => void {
  const mql = window.matchMedia(REDUCED);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

const reducedNow = () => window.matchMedia(REDUCED).matches;

/**
 * Motion preferences: `reduced` follows prefers-reduced-motion live; `paused` is the pause control.
 * Pause lives in memory only (no browser storage), so a reload starts with motion on.
 */
export function useMotionPrefs(): { reduced: boolean; paused: boolean; togglePause(): void } {
  const reduced = useSyncExternalStore(subscribe, reducedNow, () => false);
  const [paused, setPaused] = useState(false);
  const togglePause = useCallback(() => setPaused((p) => !p), []);
  return { reduced, paused, togglePause };
}
