import type { CSSProperties } from 'react';
import './backdrops.css';

/** The rocket's outline shapes, drawn twice: a blurred glow underneath, then the crisp line. */
function Body(p: { className: string }) {
  return (
    <>
      <path d="M200 40 C238 78 252 140 246 214 L154 214 C148 140 162 78 200 40 Z" className={p.className} />
      <path d="M154 170 L118 222 L122 250 L156 230 M246 170 L282 222 L278 250 L244 230" className={p.className} />
      <path d="M170 214 L176 240 L224 240 L230 214" className={p.className} />
      <circle cx="200" cy="128" r="22" className={p.className} />
    </>
  );
}

/** Faint star streaks passing behind the rocket, each on its own delay. */
const STREAKS = [
  { x: 40, y: 60, w: 70, d: 0 }, { x: 300, y: 30, w: 50, d: 700 }, { x: 330, y: 300, w: 80, d: 1300 },
  { x: 20, y: 250, w: 46, d: 1900 }, { x: 260, y: 360, w: 60, d: 400 }, { x: 90, y: 380, w: 40, d: 1600 },
];

/**
 * Still to explore (motion brief): an outline rocket (kumquat, cyan flame) low on the right, tilted
 * toward the top right, inside the art band (backdrops.css, ruling R30). It lifts in from below;
 * while the slide is shown it hovers, the flame flickers, exhaust puffs drift away and faint star
 * streaks pass by. Every moving part carries `.loop`, so pause freezes it and reduced motion keeps
 * it still. Illustrative, not data. Ported from the prototype.
 */
export default function Rocket() {
  return (
    <div className="backdrop backdrop-band backdrop-rocket loop" aria-hidden="true">
      <svg className="bd-rocket" viewBox="-40 -20 480 440" preserveAspectRatio="xMaxYMax meet" focusable="false">
        <g>
          {STREAKS.map((k, i) => (
            <line
              key={i}
              className="bd-rocket-streak loop"
              style={{ '--d': `${k.d}ms` } as CSSProperties}
              x1={k.x}
              y1={k.y}
              x2={k.x - k.w}
              y2={k.y + k.w}
            />
          ))}
        </g>
        <g transform="rotate(40 200 200)">
          <g className="bd-rocket-ship">
            <g className="bd-rocket-hover loop">
              <g className="bd-rocket-flame loop">
                <path d="M180 246 Q200 330 220 246 Z" className="bd-rocket-fire" />
                <path d="M190 246 Q200 292 210 246 Z" className="bd-rocket-core" />
              </g>
              {[0, 1, 2].map((i) => (
                <circle
                  key={i}
                  className="bd-rocket-puff loop"
                  style={{ '--i': i } as CSSProperties}
                  cx={200 + (i - 1) * 14}
                  cy="300"
                  r={9 + i * 2}
                />
              ))}
              <g><Body className="bd-rocket-line bd-rocket-glow" /></g>
              <g><Body className="bd-rocket-line" /></g>
              <circle cx="200" cy="128" r="10" className="bd-rocket-window" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
