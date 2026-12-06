import type { CSSProperties, ReactNode } from 'react';
import { fill, solid, stroke } from './paint';
import type { Paint } from './paint';

/** One floating prop: drifts up and down on its own delay (`d`, ms). An idle loop. */
export function Float({ d, children }: { d: number; children: ReactNode }) {
  return <g className="ian-float loop" style={{ '--d': `${d}ms` } as CSSProperties}>{children}</g>;
}

/** The outline width around a glyph, as on Ian's other parts. */
const GLYPH_LINE = 3;

/**
 * "?" and "!" drawn as paths (ruling R39), so neither the screen nor the share card (an SVG image,
 * which can't load webfonts) depends on a font. Same box as the accent font's glyph at `size`:
 * centered on `x`, sitting on the baseline `y`. The stroke is the glyph's body in its color over a
 * wider dark-teal stroke, so it keeps the outlined look; the dot is an outlined circle.
 */
function GlyphMark({ x, y, size, c, mark }: { x: number; y: number; size: number; c: Paint; mark: '?' | '!' }) {
  const p = (dx: number, dy: number) => `${+(x + dx * size).toFixed(1)} ${+(y + dy * size).toFixed(1)}`;
  const body = mark === '?'
    ? `M${p(-0.19, -0.52)} Q${p(-0.19, -0.68)} ${p(0, -0.68)} Q${p(0.19, -0.68)} ${p(0.19, -0.5)} Q${p(0.19, -0.38)} ${p(0.04, -0.32)} Q${p(0, -0.3)} ${p(0, -0.2)}`
    : `M${p(0, -0.68)} L${p(0, -0.26)}`;
  const w = +(0.16 * size).toFixed(1);
  return (
    <g data-glyph={mark}>
      <path d={body} {...stroke('line', w + GLYPH_LINE * 2)} />
      <path d={body} {...stroke(c, w)} />
      <circle cx={x} cy={+(y - 0.05 * size).toFixed(1)} r={+(0.085 * size).toFixed(1)} {...fill(c, GLYPH_LINE)} />
    </g>
  );
}

/** A floating glyph: "?" and "!" as paths (GlyphMark); any other text (a word) in the accent font. */
export function Glyph({ x, y, size, c, children }: { x: number; y: number; size: number; c: Paint; children: string }) {
  if (children === '?' || children === '!') return <GlyphMark x={x} y={y} size={size} c={c} mark={children} />;
  return <text x={x} y={y} className={`ian-glyph ian-c-${c} ian-ln`} strokeWidth={GLYPH_LINE} style={{ fontSize: size }} textAnchor="middle" aria-hidden="true">{children}</text>;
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
