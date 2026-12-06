import type { CSSProperties } from 'react';
import Scramble from '../motion/Scramble';
import HoofTrail from '../backdrops/HoofTrail';
import type { Stat } from '../../data/types';
import { at } from './slide';
import type { SlideProps } from './slide';
import './slides.css';

/**
 * Slide 5: Stream worker groups, Edge fleets, Stream workers and Edge nodes (connected now), as
 * four extra-large numbers across the full width, with Ian's hoofprints walking behind them. A
 * count whose read failed is left out, never shown as 0.
 */
export default function Hoofprint({ story, headingId }: SlideProps) {
  const s = story.stats;
  const all: { label: string; sub?: string; stat: Stat<number> }[] = [
    { label: 'Stream worker groups', stat: s.streamGroups },
    { label: 'Edge fleets', stat: s.edgeFleets },
    { label: 'Stream workers', stat: s.streamWorkers },
    { label: 'Edge nodes', sub: 'connected now', stat: s.edgeNodes },
  ];
  const shown = all.flatMap((x) => (x.stat.ok ? [{ ...x, value: x.stat.value }] : []));
  // The longest number, in characters, caps the font so a 4-digit count never spills into its neighbor.
  const len = Math.max(1, ...shown.map((x) => x.value.toLocaleString('en-US').length));
  return (
    <div className="s s-hoofprint">
      <HoofTrail />
      <div className="s-inner s-inner-wide">
        <h2 id={headingId} className="eyebrow s-rise" style={at(0)}>Your hoofprint</h2>
        <ul className="s-stats" style={{ '--len': len } as CSSProperties}>
          {shown.map((x, i) => (
            <li key={x.label} className="s-stat s-rise" style={at(1, i)}>
              <p className="s-stat-n"><Scramble value={x.value} gradient /></p>
              <p className="s-stat-l">{x.label}</p>
              {x.sub ? <p className="s-stat-sub">{x.sub}</p> : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
