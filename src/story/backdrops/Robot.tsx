import type { CSSProperties } from 'react';
import './backdrops.css';

/** The robot's outline shapes, drawn twice: a blurred glow underneath, then the crisp line. */
function Body(p: { className: string }) {
  return (
    <>
      <line x1="200" y1="62" x2="200" y2="96" className={p.className} />
      <rect x="128" y="96" width="144" height="112" rx="34" className={p.className} />
      <rect x="146" y="226" width="108" height="96" rx="24" className={p.className} />
      <line x1="184" y1="208" x2="184" y2="226" className={p.className} />
      <line x1="216" y1="208" x2="216" y2="226" className={p.className} />
      <path d="M112 142 h16 M272 142 h16" className={p.className} />
    </>
  );
}

/**
 * AI assistant (motion brief): a friendly outline robot (lime, teal antenna) low on the right with a
 * chat bubble, low on the right at the prototype's size (backdrops.css). It pops up; while the slide is shown it bobs, blinks, waves, and three dots "type" in
 * the bubble. Illustrative, not data. Uses `meet`, so circles stay round.
 */
export default function Robot() {
  return (
    <div className="backdrop backdrop-robot loop" aria-hidden="true">
      <svg className="bd-robot" viewBox="0 0 520 360" preserveAspectRatio="xMaxYMax meet" focusable="false">
        <g className="bd-robot-bubble">
          <rect x="318" y="34" width="150" height="70" rx="26" className="bd-robot-balloon" />
          <path d="M336 104 l-14 24 l32 -24" className="bd-robot-balloon" />
          {[0, 1, 2].map((i) => (
            <circle key={i} className="bd-robot-dot loop" style={{ '--i': i } as CSSProperties} cx={360 + i * 33} cy="69" r="8" />
          ))}
        </g>
        <g className="bd-robot-bot">
          <g className="bd-robot-float loop">
            <g><Body className="bd-robot-line bd-robot-glow" /></g>
            <g><Body className="bd-robot-line" /></g>
            <circle className="bd-robot-tip loop" cx="200" cy="52" r="10" />
            <g className="bd-robot-eyes loop">
              <circle cx="172" cy="146" r="13" />
              <circle cx="228" cy="146" r="13" />
            </g>
            <path d="M176 178 q24 16 48 0" className="bd-robot-line" />
            <circle cx="200" cy="270" r="14" className="bd-robot-line bd-robot-accent" />
            <path d="M146 246 q-40 10 -44 54" className="bd-robot-line" />
            <g className="bd-robot-arm loop">
              <path d="M254 246 q40 -14 52 -62" className="bd-robot-line" />
              <circle cx="306" cy="176" r="9" className="bd-robot-line" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
