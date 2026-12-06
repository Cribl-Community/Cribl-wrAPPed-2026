import './backdrops.css';
import type { CSSProperties } from 'react';

/** One cloven hoofprint, toes up in its own box: two halves. */
function Hoof() {
  return (
    <svg viewBox="-20 -22 40 44" focusable="false">
      <path d="M-3,-19 C-6,-17 -12.5,-6 -12,5 C-11.6,12.5 -7.5,15.5 -4.6,13.6 C-2.6,12.2 -2.4,6 -2.6,-2 C-2.7,-9 -2.4,-15 -3,-19 Z" />
      <path d="M3,-19 C6,-17 12.5,-6 12,5 C11.6,12.5 7.5,15.5 4.6,13.6 C2.6,12.2 2.4,6 2.6,-2 C2.7,-9 2.4,-15 3,-19 Z" />
    </svg>
  );
}

/**
 * Your hoofprint: Ian's hoofprints walking left to right along the bottom, alternating feet, toes
 * facing the way he walks. Illustrative, not data (the stats are counts, not a series), so it never
 * looks like a chart. Older prints are fainter; the last one glows and pulses.
 */
export default function HoofTrail({ color = 'var(--c-cyan)', steps = 12 }: { color?: string; steps?: number }) {
  const prints = Array.from({ length: steps }, (_, i) => {
    const t = i / (steps - 1);
    const x = 3 + t * 88; // percent across
    // Low on the slide, below the stats: a slight climb with a gentle wander.
    const path = 76 - t * 12 + Math.sin(t * Math.PI * 2) * 4;
    const slope = -12 + Math.cos(t * Math.PI * 2) * 4 * Math.PI * 2;
    const foot = i % 2 === 0 ? -1 : 1;
    const y = path + foot * 4.5;
    const turn = 90 + Math.atan2(slope * 0.4, 88) * (180 / Math.PI) + foot * 4;
    return { x, y, turn, fade: 0.35 + 0.65 * t };
  });
  return (
    <div className="backdrop backdrop-trail loop" aria-hidden="true" style={{ '--tip': color, color } as CSSProperties}>
      {prints.map((p, i) => (
        <span
          key={i}
          className={i === steps - 1 ? 'bd-hoof bd-hoof-last loop' : 'bd-hoof'}
          style={{ left: `${p.x}%`, top: `${p.y}%`, '--turn': `${p.turn}deg`, '--i': i, '--fade': p.fade } as CSSProperties}
        >
          <Hoof />
        </span>
      ))}
    </div>
  );
}
