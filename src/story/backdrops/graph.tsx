/**
 * Shared geometry for the graph backdrops (ported from the prototype's Backdrops.tsx). Graphs draw in
 * a stretched viewBox; dots are HTML placed in percent over it, so they stay round.
 */
export const W = 1000;
export const H = 420;
const PAD = 30;
/** End at 95% width so the end dot sits inside the soft right-edge fade. */
export const END_X = W * 0.95;
/** A graph needs at least this many points to draw (brief: "Hidden when there's too little data"). */
export const MIN_POINTS = 3;

export type Pt = [number, number];

/** Running total, scaled to 0..1 of `max` (default: the total itself). */
export function cumulative(values: number[], max?: number): number[] {
  let run = 0;
  const out = values.map((v) => (run += Math.max(0, v)));
  const top = max ?? run;
  return out.map((v) => (top > 0 ? v / top : 0));
}

/** 0..1 values to viewBox points, left to right. */
export function toXY(vals: number[]): Pt[] {
  const n = vals.length;
  return vals.map((v, i) => [(i / Math.max(1, n - 1)) * END_X, H - PAD - v * (H - PAD * 2)]);
}

const f = (n: number) => n.toFixed(1);

/** A smooth curve through the points (Catmull-Rom as cubic Béziers). */
export function smooth(pts: Pt[]): string {
  if (pts.length === 0) return '';
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
  }
  return d;
}

/** The reversed curve, as a continuation (`L…`), for closing a band between two lines. */
export function reversed(pts: Pt[]): string {
  return smooth([...pts].reverse()).replace(/^M/, 'L');
}

/** A safe id for `url(#…)` references. */
export const svgId = (raw: string) => raw.replace(/[^\w-]/g, '');
