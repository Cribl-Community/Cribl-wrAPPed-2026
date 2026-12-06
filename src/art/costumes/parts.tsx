import type { CSSProperties, ReactNode } from 'react';
import { fill, solid, stroke } from './paint';
import type { Paint } from './paint';

/** One floating prop: drifts up and down on its own delay (`d`, ms). An idle loop. */
export function Float({ d, children }: { d: number; children: ReactNode }) {
  return <g className="ian-float loop" style={{ '--d': `${d}ms` } as CSSProperties}>{children}</g>;
}

/** A floating glyph ("?", "!") in the accent font. */
export function Glyph({ x, y, size, c, children }: { x: number; y: number; size: number; c: Paint; children: string }) {
  return <text x={x} y={y} className={`ian-glyph ian-c-${c} ian-ln`} strokeWidth={3} style={{ fontSize: size }} textAnchor="middle">{children}</text>;
}

/** A four-point sparkle centered on (x, y). */
export function Sparkle({ x, y, r, c }: { x: number; y: number; r: number; c: Paint }) {
  const k = r * 0.28;
  return <path d={`M${x} ${y - r} Q${x + k} ${y - k} ${x + r} ${y} Q${x + k} ${y + k} ${x} ${y + r} Q${x - k} ${y + k} ${x - r} ${y} Q${x - k} ${y - k} ${x} ${y - r} Z`} {...fill(c, 3)} />;
}

/** A gear centered on (x, y): a toothed ring (dashed stroke) around a hub. */
export function Gear({ x, y, r, c }: { x: number; y: number; r: number; c: Paint }) {
  const teeth = 2 * Math.PI * r / 16;
  return (
    <g>
      <circle cx={x} cy={y} r={r} {...stroke(c, r * 0.5)} strokeDasharray={`${teeth / 2} ${teeth / 2}`} strokeLinecap="butt" />
      <circle cx={x} cy={y} r={r * 0.85} {...fill(c, 3)} />
      <circle cx={x} cy={y} r={r * 0.28} {...solid('line')} />
    </g>
  );
}

/** A glowing token coin centered on (x, y): a soft halo, then the coin. */
export function Token({ x, y, r, c }: { x: number; y: number; r: number; c: Paint }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r * 1.7} {...solid(c)} opacity={0.28} />
      <circle cx={x} cy={y} r={r} {...fill(c, 3)} />
      <circle cx={x} cy={y} r={r * 0.5} {...stroke('line', 2.5)} />
    </g>
  );
}
