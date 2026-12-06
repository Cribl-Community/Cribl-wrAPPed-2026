import { useId } from 'react';
import type { CSSProperties } from 'react';
import './backdrops.css';

/** The view box: a wide strip (13.3 : 1), so `meet` fits it to the band by width (backdrops.css). */
const MAG_VIEW = { x: 0, y: 140, w: 2400, h: 180 };
/** The lens: its resting centre, radius and zoom. */
const CX = 160;
const CY = 232;
const R = 58;
const MAG_ZOOM = 1.6;
/** The glide: from CX + X0 to CX + X1 and back (16 s), with a ±BOB bob. */
const X0 = 100;
const X1 = MAG_VIEW.w - 2 * CX;
const BOB = 22;

/** Small seeded random, so the pattern is the same on every render. */
function seeded(seed: number) {
  let x = seed;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
}

/** Four rows of faint dashes: the "log lines". A few are hidden finds that light up in the lens. */
const ROWS = (() => {
  const rnd = seeded(7);
  const out: { x: number; y: number; w: number; hit: boolean }[] = [];
  for (let r = 0; r < 4; r++) {
    let x = rnd() * 30;
    const y = 172 + r * 40;
    while (x < MAG_VIEW.w) {
      const w = 18 + rnd() * 80;
      out.push({ x, y, w, hit: rnd() < 0.09 });
      x += w + 12 + rnd() * 10;
    }
  }
  return out;
})();

function Lines({ zoomed }: { zoomed: boolean }) {
  return ROWS.map((d, i) => (
    <line
      key={i}
      x1={d.x}
      y1={d.y}
      x2={d.x + d.w}
      y2={d.y}
      className={zoomed ? (d.hit ? 'bd-mag-line bd-mag-hit' : 'bd-mag-line bd-mag-near') : 'bd-mag-line bd-mag-far'}
    />
  ));
}

/**
 * Search & Lake (motion brief): a cyan magnifying glass gliding slowly back and forth over faint log
 * lines (16 s across and back, gentle bob), inside the art band. Inside the lens the lines are
 * bigger and brighter, and a few hidden ones light up in kumquat ("found it"). Illustrative.
 *
 * The motion is CSS only, so pause and reduced motion stop it like any `.loop`. The glass and its
 * clip move by d (nested x and y groups); inside the clip, the zoomed copy moves by −zoom·d, so on
 * screen it moves by (1 − zoom)·d: exactly a zoom centred on the moving lens. The glide range and
 * the zoom reach the keyframes as custom properties set here, so they have one source.
 */
export default function Magnifier() {
  const id = useId().replace(/[^\w-]/g, '');
  const lens = `ml${id}`;
  const glass = `mg${id}`;
  const vars = { '--mag-x0': `${X0}px`, '--mag-x1': `${X1}px`, '--mag-bob': `${BOB}px`, '--mag-zoom': MAG_ZOOM } as CSSProperties;
  return (
    <div className="backdrop backdrop-band backdrop-mag loop" aria-hidden="true">
      <svg
        className="bd-mag"
        viewBox={`${MAG_VIEW.x} ${MAG_VIEW.y} ${MAG_VIEW.w} ${MAG_VIEW.h}`}
        preserveAspectRatio="xMidYMax meet"
        focusable="false"
        style={vars}
      >
        <defs>
          <clipPath id={lens}>
            <circle cx={CX} cy={CY} r={R - 4} />
          </clipPath>
          <radialGradient id={glass}>
            <stop className="bd-mag-stop" offset="0.6" stopOpacity="0.04" />
            <stop className="bd-mag-stop" offset="1" stopOpacity="0.22" />
          </radialGradient>
        </defs>
        <g><Lines zoomed={false} /></g>
        <g className="bd-mag-x loop">
          <g className="bd-mag-y loop">
            <g clipPath={`url(#${lens})`}>
              <circle cx={CX} cy={CY} r={R} className="bd-mag-shade" />
              <g className="bd-mag-x bd-mag-counter loop">
                <g className="bd-mag-y bd-mag-counter loop">
                  <g transform={`translate(${CX} ${CY}) scale(${MAG_ZOOM}) translate(${-CX} ${-CY})`}><Lines zoomed /></g>
                </g>
              </g>
              <circle cx={CX} cy={CY} r={R} fill={`url(#${glass})`} />
            </g>
            <Glass />
          </g>
        </g>
      </svg>
    </div>
  );
}

/** The ring, handle and glint, at the resting centre. The handle is short, so it stays in the box. */
function Glass() {
  const hx = CX + R * Math.cos(Math.PI / 4);
  const hy = CY + R * Math.sin(Math.PI / 4);
  return (
    <g className="bd-mag-glass">
      <line x1={hx + 5} y1={hy + 5} x2={hx + 40} y2={hy + 40} className="bd-mag-handle bd-mag-glow" />
      <line x1={hx + 5} y1={hy + 5} x2={hx + 40} y2={hy + 40} className="bd-mag-handle" />
      <circle cx={CX} cy={CY} r={R} className="bd-mag-ring bd-mag-glow" />
      <circle cx={CX} cy={CY} r={R} className="bd-mag-ring" />
      <path
        d={`M${CX - R * 0.55},${CY - R * 0.3} A${R * 0.62},${R * 0.62} 0 0 1 ${CX - R * 0.2},${CY - R * 0.6}`}
        className="bd-mag-glint"
      />
    </g>
  );
}
