import type { Nudge as NudgeSpec } from '../rules/nudges';
import { at } from './slides/slide';

/**
 * A nudge (spec "Nudges"): a small, friendly Kumquat note on its stat slide, never red, linking out
 * in a new tab. It shows only when a successful read found none (rules/nudges.ts).
 */
export default function Nudge({ nudge }: { nudge: NudgeSpec }) {
  return (
    <p className="nudge">
      <a href={nudge.href} target="_blank" rel="noopener">
        <span className="nudge-text">{nudge.text}</span>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      <span className="nudge-arrow" aria-hidden="true">→</span>
    </p>
  );
}

/** This slide's nudges, as the slide's last step. Nothing when there are none. */
export function Nudges({ nudges, slide, step }: { nudges: NudgeSpec[]; slide: NudgeSpec['slide']; step: number }) {
  const mine = nudges.filter((n) => n.slide === slide);
  if (mine.length === 0) return null;
  return (
    <div className="nudges s-rise" style={at(step)}>
      {mine.map((n) => <Nudge key={n.id} nudge={n} />)}
    </div>
  );
}
