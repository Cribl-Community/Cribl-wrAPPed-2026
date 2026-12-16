import type { CSSProperties } from 'react';
import Ian from './Ian';

/** The "?" marks around him: spot (% of the frame), size and float delay. */
const MARKS = [
  { x: 6, y: 18, s: 60, d: 0 },
  { x: 86, y: 10, s: 46, d: 850 },
  { x: 12, y: 60, s: 38, d: 1700 },
];

/**
 * The drumroll's mystery Ian (spec: "The drumroll and the reveal"): plain Ian, no costume, so the
 * outfit can't spoil the archetype. One fixed violet glow whatever the archetype, the image blacked
 * out and trembling, with "?" marks floating around him. Still under reduced motion; frozen on pause.
 */
export default function Silhouette({ label = 'A mystery silhouette of Ian the goat', className }: { label?: string; className?: string }) {
  return (
    <Ian
      costume="plain"
      label={label}
      variant="silhouette"
      className={className}
      floaters={MARKS.map((m) => (
        <span
          key={m.d}
          className="ian-q loop"
          style={{ left: `${m.x}%`, top: `${m.y}%`, fontSize: `${m.s}px`, '--d': `${m.d}ms` } as CSSProperties}
        >
          ?
        </span>
      ))}
    />
  );
}
