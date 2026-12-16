import type { Costume } from './costume';
import { IAN_ART, IAN_MOTION } from './ianArt';
import { vars } from './vars';
import './ian.css';

export type { Costume } from './costume';

interface IanProps {
  costume: Costume;
  /** The accessible name; the whole picture is one image. */
  label: string;
  className?: string;
}

/**
 * The sparkle burst when he lands: where each one flies to, in hundredths of Ian's width from his
 * chest (`--x`, `--y`), its size and its shape. The recap scales the distance (ian.css).
 */
const BURST = [
  { x: -46, y: -30, s: 18, star: true },
  { x: 44, y: -38, s: 14, star: false },
  { x: -56, y: 8, s: 12, star: false },
  { x: 54, y: 4, s: 20, star: true },
  { x: -30, y: -56, s: 10, star: false },
  { x: 24, y: -60, s: 16, star: true },
  { x: -40, y: 40, s: 14, star: true },
  { x: 42, y: 42, s: 10, star: false },
];

/** The sparkles that keep drifting around him while the slide shows: spot (% of the frame), size, delay. */
const DRIFT = [
  { x: 10, y: 22, s: 14, d: 0 },
  { x: 88, y: 16, s: 12, d: 900 },
  { x: 6, y: 62, s: 10, d: 1700 },
  { x: 92, y: 56, s: 16, d: 2500 },
];

/** Speedy Searcher's speed streaks: where each sits (% of the frame's height). */
const STREAKS = [38, 50, 62];

/**
 * Ian the goat (spec "Art plan"): the design team's image for the costume, as delivered, inside
 * motion wrappers. `.ian` carries the entrance and exit; `.ian-idle` the bounce; `.ian-big` the
 * periodic big move (`data-move`, from IAN_MOTION); ground art (`data-ground`) never moves
 * vertically. Sparkles in the slide's color pop when he lands and a few keep drifting.
 *
 * Motion (ian.css, spec "Motion (approach A)"): idle layers carry `.loop`, so pause freezes them
 * and reduced motion keeps him still. No ids (two Ians cross-fade on screen) and no background
 * behind him; the sparkles are small shapes, never a box.
 */
export default function Ian({ costume, label, className }: IanProps) {
  const { ground, move } = IAN_MOTION[costume];
  const art = (
    <img
      className="ian-art"
      src={IAN_ART[costume]}
      alt=""
      draggable={false}
      // The cover's plain Ian decodes before his entrance; the rest load normally.
      fetchPriority={costume === 'plain' ? 'high' : undefined}
    />
  );
  return (
    <div
      className={['ian', className ?? ''].filter(Boolean).join(' ')}
      role="img"
      aria-label={label}
      data-costume={costume}
      data-move={move}
      data-ground={ground ? '' : undefined}
    >
      <div className="ian-sparkles" aria-hidden="true">
        {BURST.map((b, i) => (
          <span key={`b${i}`} className={`ian-burst ${b.star ? 'ian-spark-star' : 'ian-spark-dot'}`} style={vars({ '--x': b.x, '--y': b.y, '--sz': `${b.s}px` })} />
        ))}
        {DRIFT.map((d, i) => (
          <span
            key={`d${i}`}
            className={`ian-spark-drift loop ${i % 2 ? 'ian-spark-dot' : 'ian-spark-star'}`}
            style={vars({ left: `${d.x}%`, top: `${d.y}%`, '--sz': `${d.s}px`, '--d': `${d.d}ms` })}
          />
        ))}
        {move === 'dash' &&
          STREAKS.map((y, i) => <span key={`s${i}`} className="ian-streak loop" style={vars({ '--y': `${y}%` })} />)}
      </div>
      <div className="ian-idle loop"><div className="ian-big loop">{art}</div></div>
    </div>
  );
}
