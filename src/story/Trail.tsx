import type { ArchetypeResult } from '../rules/archetype';
import { at } from './slides/slide';

interface TrailProps {
  trail: ArchetypeResult['trail'];
  /** The build step the trail takes on its slide. */
  step: number;
}

/**
 * The journey (spec "The trail"): the rungs reached, lit, then the next stop glowing faintly. A
 * skipped rung never appears, so nobody sees a gap. An empty trail renders nothing, not an empty
 * frame. Stops slide in one by one; the next stop's dot pulses (a `.loop`).
 */
export default function Trail({ trail, step }: TrailProps) {
  if (trail.length === 0) return null;
  return (
    <ol className="trail" aria-label="Your Cribl journey">
      {trail.map((t, i) => (
        <li key={t.stop} className={`trail-stop trail-${t.state} s-row`} style={at(step, i)}>
          <span className={t.state === 'next' ? 'trail-dot loop' : 'trail-dot'} aria-hidden="true" />
          <span className="trail-name">
            {t.stop}
            {t.state === 'next' ? <span className="sr-only"> (next stop)</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
