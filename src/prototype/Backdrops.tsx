// Background visuals for stat slides (owner, 2026-12-05): simple, unlabeled shapes behind the big number.
// No axes, ticks, labels or numbers. The shape comes from the real data, but it's decoration, so it's
// hidden from assistive tech. Shared style: a glowing line that draws left to right, a soft gradient
// area under it, and a pulsing dot where the line ends.

import { useEffect, useId, useMemo, useRef, useState } from 'react';

const W = 1000;
const H = 420;
const PAD_TOP = 30;

/** Running total, scaled to 0..1. */
function cumulative(values: number[], max?: number): number[] {
  let run = 0;
  const out = values.map((v) => (run += Math.max(0, v)));
  const top = max ?? run;
  return out.map((v) => (top > 0 ? v / top : 0));
}

/** Points (0..1 values) to SVG coordinates. */
function toXY(vals: number[]): [number, number][] {
  const n = vals.length;
  // End at 95% width so the tip dot sits inside the soft right-edge fade.
  return vals.map((v, i) => [(i / Math.max(1, n - 1)) * W * 0.95, H - PAD_TOP - v * (H - PAD_TOP * 2)]);
}

/** Smooth curve through the points (Catmull-Rom to cubic Bézier). */
function smooth(pts: [number, number][]): string {
  if (!pts.length) return '';
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** The reversed path of a smooth line, for closing a band between two lines. */
function reversed(pts: [number, number][]): string {
  const r = [...pts].reverse();
  return smooth(r).replace(/^M/, 'L');
}

/** A glowing dot at an SVG point, placed in percent so it stays round. */
function Tip({ at, color, faint }: { at?: [number, number]; color: string; faint?: boolean }) {
  if (!at) return null;
  return <span className={`bd-tip${faint ? ' bd-tip-faint' : ''}`} style={{ left: `${(at[0] / W) * 100}%`, top: `${(at[1] / H) * 100}%`, ['--tip' as string]: color }} />;
}

/** Slide 2: total data ingested climbing up and to the right. */
export function GrowthGraph({ values, color }: { values: number[]; color: string }) {
  const id = useId().replace(/:/g, '');
  const pts = toXY(cumulative(values));
  const line = smooth(pts);
  const area = `${line} L${W * 0.95},${H} L0,${H} Z`;
  const tip = pts[pts.length - 1];
  return (
    <>
    <svg className="bd-graph" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`l${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={color} stopOpacity="0.15" />
          <stop offset="0.6" stopColor={color} stopOpacity="0.85" />
          <stop offset="1" stopColor="#FFFFFF" />
        </linearGradient>
        <clipPath id={`c${id}`}>
          <rect className="bd-wipe" x="0" y="0" width={W} height={H} />
        </clipPath>
      </defs>
      <path className="bd-area" d={area} fill={`url(#a${id})`} clipPath={`url(#c${id})`} />
      <g clipPath={`url(#c${id})`}>
        <path className="bd-glow" d={line} stroke={color} />
        <path className="bd-line" d={line} stroke={`url(#l${id})`} />
      </g>
    </svg>
    <Tip at={tip} color={color} />
    </>
  );
}

/**
 * Slide 3: data in and data out, both as running totals. The widening band between them is
 * the data saved. The upper line (in) is faint; the lower line (out) is the bright one.
 */
export function SavedGraph({ inValues, outValues, color, inColor }: { inValues: number[]; outValues: number[]; color: string; inColor: string }) {
  const id = useId().replace(/:/g, '');
  const total = inValues.reduce((a, v) => a + Math.max(0, v), 0);
  const inPts = toXY(cumulative(inValues, total));
  const outPts = toXY(cumulative(outValues, total));
  const inLine = smooth(inPts);
  const outLine = smooth(outPts);
  const band = `${inLine} ${reversed(outPts)} Z`;
  const under = `${outLine} L${W * 0.95},${H} L0,${H} Z`;
  const tipIn = inPts[inPts.length - 1];
  const tipOut = outPts[outPts.length - 1];
  return (
    <>
    <svg className="bd-graph" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={color} stopOpacity="0.18" />
          <stop offset="1" stopColor={color} stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id={`u${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={inColor} stopOpacity="0.1" />
          <stop offset="1" stopColor={inColor} stopOpacity="0" />
        </linearGradient>
        <clipPath id={`c${id}`}>
          <rect className="bd-wipe" x="0" y="0" width={W} height={H} />
        </clipPath>
      </defs>
      <path className="bd-area" d={under} fill={`url(#u${id})`} clipPath={`url(#c${id})`} />
      <path className="bd-area bd-band" d={band} fill={`url(#b${id})`} clipPath={`url(#c${id})`} />
      <g clipPath={`url(#c${id})`}>
        <path className="bd-line bd-faint" d={inLine} stroke="#FFFFFF" />
        <path className="bd-glow" d={outLine} stroke={inColor} />
        <path className="bd-line" d={outLine} stroke={inColor} />
      </g>
    </svg>
    <Tip at={tipIn} color={color} faint />
    <Tip at={tipOut} color={inColor} />
    </>
  );
}

/** One cloven goat hoofprint, toe pointing up in its own box (two halves and two small dewclaw marks). */
function Hoof() {
  return (
    <svg viewBox="-20 -22 40 44" aria-hidden="true" focusable="false">
      <path d="M-3,-19 C-6,-17 -12.5,-6 -12,5 C-11.6,12.5 -7.5,15.5 -4.6,13.6 C-2.6,12.2 -2.4,6 -2.6,-2 C-2.7,-9 -2.4,-15 -3,-19 Z" />
      <path d="M3,-19 C6,-17 12.5,-6 12,5 C11.6,12.5 7.5,15.5 4.6,13.6 C2.6,12.2 2.4,6 2.6,-2 C2.7,-9 2.4,-15 3,-19 Z" />
    </svg>
  );
}

/**
 * Footprint slide: Ian's hoofprints walking left to right across the lower part of the slide.
 * Illustrative, not data-driven: the footprint stats are counts, not a series, so there's no real
 * shape to draw. Same quiet style: brand color, soft glow, revealed left to right, last print pulses.
 */
export function HoofTrail({ color, steps = 12 }: { color: string; steps?: number }) {
  const prints = Array.from({ length: steps }, (_, i) => {
    const t = i / (steps - 1);
    const x = 3 + t * 88; // percent across
    // Stay in the lower part of the slide, below the stats: a slight climb with a gentle wander.
    const path = 76 - t * 12 + Math.sin(t * Math.PI * 2) * 4;
    const slope = -12 + Math.cos(t * Math.PI * 2) * 4 * Math.PI * 2; // d(path)/dt, for facing
    const foot = i % 2 === 0 ? -1 : 1; // left and right feet, offset across the line of travel
    const y = path + foot * 4.5;
    const turn = 90 + Math.atan2(slope * 0.4, 88) * (180 / Math.PI) + foot * 4; // toes face the direction of travel
    return { x, y, turn, i, fade: 0.35 + 0.65 * t };
  });
  return (
    <div className="bd-trail" style={{ ['--tip' as string]: color, color }}>
      {prints.map((p) => (
        <span
          key={p.i}
          className={`bd-hoof${p.i === steps - 1 ? ' bd-hoof-last' : ''}`}
          style={{ left: `${p.x}%`, top: `${p.y}%`, ['--turn' as string]: `${p.turn}deg`, ['--i' as string]: p.i, ['--fade' as string]: p.fade }}
        >
          <Hoof />
        </span>
      ))}
    </div>
  );
}

/** A spur gear outline centred on 0,0: z teeth on pitch radius m·z/2, with a hub hole. */
function gearPath(z: number, m: number): string {
  const r = (m * z) / 2;
  const ro = r + m * 0.9; // tip
  const rr = r - m * 1.1; // root
  const pitch = (Math.PI * 2) / z;
  const pt = (a: number, rad: number) => `${(Math.cos(a) * rad).toFixed(2)},${(Math.sin(a) * rad).toFixed(2)}`;
  let d = '';
  for (let k = 0; k < z; k++) {
    const a = k * pitch;
    // root → flank up → flat tip → flank down (tooth centred on angle a)
    const pts = [
      pt(a - pitch * 0.5, rr),
      pt(a - pitch * 0.27, rr),
      pt(a - pitch * 0.16, ro),
      pt(a + pitch * 0.16, ro),
      pt(a + pitch * 0.27, rr),
    ];
    d += (k === 0 ? `M${pts[0]}` : ` L${pts[0]}`) + pts.slice(1).map((p) => ` L${p}`).join('');
  }
  const hole = r * 0.28;
  return `${d} Z M${hole},0 A${hole},${hole} 0 1 0 ${-hole},0 A${hole},${hole} 0 1 0 ${hole},0 Z`;
}

type GearSpec = { z: number; x: number; y: number; rot: number; dir: 1 | -1 };

/** Lay out a meshing train: each gear sits on the previous one at the given angle (degrees), phased so teeth interleave. */
function gearTrain(m: number, first: { z: number; x: number; y: number }, chain: { z: number; angle: number }[]): GearSpec[] {
  const out: GearSpec[] = [{ ...first, rot: 0, dir: 1 }];
  for (const next of chain) {
    const prev = out[out.length - 1];
    const dist = (m * (prev.z + next.z)) / 2;
    const th = (next.angle * Math.PI) / 180;
    const x = prev.x + Math.cos(th) * dist;
    const y = prev.y + Math.sin(th) * dist;
    // Where the previous gear's nearest tooth sits relative to the contact line, carried over to this gear.
    const pitchPrev = 360 / prev.z;
    const off = ((((next.angle - prev.rot) % pitchPrev) + pitchPrev) % pitchPrev);
    // A tooth of the previous gear sits `off` degrees behind the contact line; the matching gap on this
    // gear sits off·(z_prev/z_next) degrees past its own contact direction (angle + 180).
    const rot = next.angle + 180 + off * (prev.z / next.z) - 180 / next.z;
    out.push({ z: next.z, x, y, rot, dir: (prev.dir * -1) as 1 | -1 });
  }
  return out;
}

/**
 * What you built: a small train of meshing gears that turn slowly the whole time the slide is shown.
 * Illustrative, not data-driven. Same quiet style: outlined in the slide color with a soft glow and a
 * faint fill. Speeds follow the tooth counts, so the train looks mechanically right.
 */
export function GearTrain({ color }: { color: string }) {
  const id = useId().replace(/:/g, '');
  const m = 14;
  const gears = gearTrain(m, { z: 24, x: 0, y: 0 }, [
    { z: 14, angle: -38 },
    { z: 20, angle: -100 },
    { z: 10, angle: 10 },
  ]);
  const pad = m * 2;
  const xs = gears.flatMap((g) => [g.x - (m * g.z) / 2 - pad, g.x + (m * g.z) / 2 + pad]);
  const ys = gears.flatMap((g) => [g.y - (m * g.z) / 2 - pad, g.y + (m * g.z) / 2 + pad]);
  const vb = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  const secondsPerTooth = 2.6; // a 24-tooth gear turns once a minute
  return (
    <svg className="bd-gears" viewBox={vb.map((v) => v.toFixed(1)).join(' ')} preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`g${id}`}>
          <stop offset="0.3" stopColor={color} stopOpacity="0.02" />
          <stop offset="1" stopColor={color} stopOpacity="0.2" />
        </radialGradient>
      </defs>
      {gears.map((g, i) => (
        <g key={i} transform={`translate(${g.x.toFixed(1)} ${g.y.toFixed(1)}) rotate(${g.rot.toFixed(2)})`}>
          <g className="bd-gear" style={{ ['--spin' as string]: `${(g.z * secondsPerTooth).toFixed(1)}s`, ['--dir' as string]: g.dir === 1 ? 'normal' : 'reverse', ['--i' as string]: i }}>
            <path className="bd-gear-glow" d={gearPath(g.z, m)} stroke={color} />
            <path className="bd-gear-body" d={gearPath(g.z, m)} fill={`url(#g${id})`} stroke={color} />
          </g>
        </g>
      ))}
    </svg>
  );
}

/** Small seeded random, so the background pattern is the same on every render. */
function seeded(seed: number) {
  let x = seed;
  return () => ((x = (x * 16807) % 2147483647) / 2147483647);
}

/**
 * Search & Lake: a magnifying glass gliding slowly over faint rows of "log lines". Inside the lens the
 * lines are bigger and brighter, and a few hidden ones light up in the find color. Illustrative.
 * Moves only while its slide is on screen; still under reduced motion.
 */
export function Magnifier({ color, found }: { color: string; found: string }) {
  const id = useId().replace(/:/g, '');
  const VW = 1000;
  const VH = 320;
  const rows = useMemo(() => {
    const rnd = seeded(7);
    const out: { x: number; y: number; w: number; hit: boolean }[] = [];
    for (let r = 0; r < 4; r++) {
      let x = rnd() * 30;
      const y = 172 + r * 40;
      while (x < VW) {
        const w = 18 + rnd() * 80;
        out.push({ x, y, w, hit: rnd() < 0.09 });
        x += w + 12 + rnd() * 10;
      }
    }
    return out;
  }, []);
  const R = 58;
  const ZOOM = 1.6;
  const svgRef = useRef<SVGSVGElement>(null);
  const [pos, setPos] = useState({ x: 260, y: 232 });
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    let raf = 0;
    let t0 = performance.now();
    let elapsed = 0;
    const tick = (now: number) => {
      const shown = !!svgRef.current?.closest('.slide')?.classList.contains('in');
      if (shown) elapsed += now - t0;
      t0 = now;
      if (shown) {
        const t = elapsed / 1000;
        // A slow figure-eight-ish glide across the band: 16 s across and back, gentle bob.
        const x = 160 + 680 * (0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / 16));
        const y = 232 + Math.sin((t * 2 * Math.PI) / 5.5) * 22;
        setPos({ x, y });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const lines = (zoomed: boolean) =>
    rows.map((d, i) => (
      <line
        key={i}
        x1={d.x}
        y1={d.y}
        x2={d.x + d.w}
        y2={d.y}
        stroke={zoomed && d.hit ? found : '#FFFFFF'}
        strokeOpacity={zoomed ? (d.hit ? 1 : 0.55) : 0.1}
        strokeWidth={zoomed && d.hit ? 8 : 6}
        strokeLinecap="round"
      />
    ));
  const hx = pos.x + R * Math.cos(Math.PI / 4);
  const hy = pos.y + R * Math.sin(Math.PI / 4);
  return (
    <svg ref={svgRef} className="bd-mag" viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`lens${id}`}>
          <circle cx={pos.x} cy={pos.y} r={R - 4} />
        </clipPath>
        <radialGradient id={`glass${id}`}>
          <stop offset="0.6" stopColor={color} stopOpacity="0.04" />
          <stop offset="1" stopColor={color} stopOpacity="0.22" />
        </radialGradient>
      </defs>
      <g className="bd-mag-rows">{lines(false)}</g>
      <g clipPath={`url(#lens${id})`}>
        <circle cx={pos.x} cy={pos.y} r={R} fill="#020E1B" fillOpacity="0.55" />
        <g transform={`translate(${pos.x} ${pos.y}) scale(${ZOOM}) translate(${-pos.x} ${-pos.y})`}>{lines(true)}</g>
        <circle cx={pos.x} cy={pos.y} r={R} fill={`url(#glass${id})`} />
      </g>
      <g className="bd-mag-glass">
        <line x1={hx + 5} y1={hy + 5} x2={hx + 66} y2={hy + 66} stroke={color} strokeOpacity="0.12" strokeWidth="24" strokeLinecap="round" className="bd-mag-glow" />
        <line x1={hx + 5} y1={hy + 5} x2={hx + 66} y2={hy + 66} stroke={color} strokeOpacity="0.8" strokeWidth="12" strokeLinecap="round" />
        <circle cx={pos.x} cy={pos.y} r={R} fill="none" stroke={color} strokeOpacity="0.16" strokeWidth="18" className="bd-mag-glow" />
        <circle cx={pos.x} cy={pos.y} r={R} fill="none" stroke={color} strokeOpacity="0.85" strokeWidth="5" />
        <path d={`M${pos.x - R * 0.55},${pos.y - R * 0.3} A${R * 0.62},${R * 0.62} 0 0 1 ${pos.x - R * 0.2},${pos.y - R * 0.6}`} fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/**
 * AI slide (owner, 2026-12-05): a friendly outline robot low on the right, in the gear style.
 * It pops in, then (only while the slide is shown) bobs, blinks, waves and "types" in a chat bubble.
 * Illustrative, not data. Uses `meet` so circles stay round.
 */
export function Robot({ color, accent }: { color: string; accent: string }) {
  const stroke = { fill: 'none', stroke: color, strokeWidth: 5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const glow = { ...stroke, strokeWidth: 18, className: 'bd-robot-glow' };
  const body = (s: typeof stroke) => (
    <>
      <line x1="200" y1="62" x2="200" y2="96" {...s} />
      <rect x="128" y="96" width="144" height="112" rx="34" {...s} />
      <rect x="146" y="226" width="108" height="96" rx="24" {...s} />
      <line x1="184" y1="208" x2="184" y2="226" {...s} />
      <line x1="216" y1="208" x2="216" y2="226" {...s} />
      <path d="M112 142 h16 M272 142 h16" {...s} />
    </>
  );
  return (
    <svg className="bd-robot" viewBox="0 0 520 360" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">
      <g className="bd-robot-bubble">
        <rect x="318" y="34" width="150" height="70" rx="26" fill="#020E1B" fillOpacity="0.4" stroke={accent} strokeWidth="4" />
        <path d="M336 104 l-14 24 l32 -24" fill="#020E1B" fillOpacity="0.4" stroke={accent} strokeWidth="4" strokeLinejoin="round" />
        {[0, 1, 2].map((i) => (
          <circle key={i} className="bd-robot-dot" style={{ ['--i' as string]: i }} cx={360 + i * 33} cy="69" r="8" fill={accent} />
        ))}
      </g>
      <g className="bd-robot-bot"><g className="bd-robot-float">
        <g>{body(glow as typeof stroke)}</g>
        <g>{body(stroke)}</g>
        <circle className="bd-robot-tip" cx="200" cy="52" r="10" fill={accent} />
        <g className="bd-robot-eyes">
          <circle cx="172" cy="146" r="13" fill={color} />
          <circle cx="228" cy="146" r="13" fill={color} />
        </g>
        <path d="M176 178 q24 16 48 0" {...stroke} />
        <circle cx="200" cy="270" r="14" {...stroke} stroke={accent} />
        <g className="bd-robot-arm-l"><path d="M146 246 q-40 10 -44 54" {...stroke} /></g>
        <g className="bd-robot-arm-r"><path d="M254 246 q40 -14 52 -62" {...stroke} /><circle cx="306" cy="176" r="9" {...stroke} /></g>
      </g></g>
    </svg>
  );
}

/**
 * Top 5 (owner, 2026-12-05): the real top-5 volumes as faint bars rising from the bottom right, biggest first.
 * Heights are linear in bytes (real shapes), so tiny sources show as honest stubs. HTML, so nothing stretches.
 */
export function RankBars({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(...values, 1);
  return (
    <div className="bd-bars" style={{ ['--c' as string]: color }}>
      {values.map((v, i) => (
        <div key={i} className="bd-bar" style={{ ['--h' as string]: `${Math.max(1.5, (v / max) * 100)}%`, ['--i' as string]: i }}>
          {i === 0 && <span className="bd-bar-tip" />}
        </div>
      ))}
    </div>
  );
}

/**
 * Still to explore (owner, 2026-12-05): an outline rocket low on the right, tilted toward the top right.
 * It lifts in, then (only while the slide is shown) hovers with a flickering flame, passing star streaks and puffs.
 * Illustrative. `meet` keeps circles round.
 */
export function Rocket({ color, flame }: { color: string; flame: string }) {
  const s = { fill: 'none', stroke: color, strokeWidth: 5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const body = (p: Record<string, unknown>) => (
    <>
      <path d="M200 40 C238 78 252 140 246 214 L154 214 C148 140 162 78 200 40 Z" {...p} />
      <path d="M154 170 L118 222 L122 250 L156 230 M246 170 L282 222 L278 250 L244 230" {...p} />
      <path d="M170 214 L176 240 L224 240 L230 214" {...p} />
      <circle cx="200" cy="128" r="22" {...p} />
    </>
  );
  const streaks = [
    { x: 40, y: 60, w: 70, d: 0 }, { x: 300, y: 30, w: 50, d: 0.7 }, { x: 330, y: 300, w: 80, d: 1.3 },
    { x: 20, y: 250, w: 46, d: 1.9 }, { x: 260, y: 360, w: 60, d: 0.4 }, { x: 90, y: 380, w: 40, d: 1.6 },
  ];
  return (
    <svg className="bd-rocket" viewBox="-40 -20 480 440" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">
      <g className="bd-rocket-streaks">
        {streaks.map((k, i) => (
          <line key={i} className="bd-rocket-streak" style={{ ['--d' as string]: `${k.d}s` }} x1={k.x} y1={k.y} x2={k.x - k.w} y2={k.y + k.w} stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
        ))}
      </g>
      <g transform="rotate(40 200 200)">
        <g className="bd-rocket-ship">
          <g className="bd-rocket-hover">
            <g className="bd-rocket-flame">
              <path d="M180 246 Q200 330 220 246 Z" fill={flame} fillOpacity="0.85" />
              <path d="M190 246 Q200 292 210 246 Z" fill="#FFFFFF" fillOpacity="0.7" />
            </g>
            {[0, 1, 2].map((i) => (
              <circle key={i} className="bd-rocket-puff" style={{ ['--i' as string]: i }} cx={200 + (i - 1) * 14} cy="300" r={9 + i * 2} fill={flame} fillOpacity="0.35" />
            ))}
            <g className="bd-rocket-glow">{body({ ...s, strokeWidth: 18 })}</g>
            <g>{body(s)}</g>
            <circle cx="200" cy="128" r="10" fill={flame} fillOpacity="0.8" />
          </g>
        </g>
      </g>
    </svg>
  );
}
