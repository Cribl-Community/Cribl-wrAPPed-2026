import './backdrops.css';
import type { CSSProperties } from 'react';
import { MIN_POINTS } from './graph';

interface RankBarsProps {
  /** Real volumes, biggest first. */
  values: number[];
  color?: string;
}

/**
 * Top 5: the real top-5 volumes as faint bars rising from the bottom right, biggest first. Heights
 * are linear in bytes, so small sources stay honest stubs; the tallest carries the pulsing end dot.
 * HTML, so nothing stretches.
 */
export default function RankBars({ values, color = 'var(--c-kumquat)' }: RankBarsProps) {
  if (values.length < MIN_POINTS) return null;
  const max = Math.max(...values, 1);
  return (
    <div className="backdrop backdrop-bars loop" aria-hidden="true" style={{ '--c': color } as CSSProperties}>
      <div className="bd-bars">
        {values.map((v, i) => (
          <div key={i} className="bd-bar" style={{ '--h': `${Math.max(1.5, (v / max) * 100)}%`, '--i': i } as CSSProperties}>
            {i === 0 ? <span className="bd-bar-tip loop" /> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
