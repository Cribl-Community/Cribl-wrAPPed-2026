import HoofTrail from '../backdrops/HoofTrail';
import type { Stat } from '../../data/types';
import type { IconName } from '../../art/icons';
import StatGrid from './StatGrid';
import type { StatItem } from './StatGrid';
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
  const all: { label: string; sub?: string; icon: IconName; stat: Stat<number> }[] = [
    { label: 'Stream worker groups', icon: 'streamGroups', stat: s.streamGroups },
    { label: 'Edge fleets', icon: 'edgeFleets', stat: s.edgeFleets },
    { label: 'Stream workers', icon: 'streamWorkers', stat: s.streamWorkers },
    { label: 'Edge nodes', sub: 'connected now', icon: 'edgeNodes', stat: s.edgeNodes },
  ];
  const shown: StatItem[] = all.flatMap(({ stat, ...x }) => (stat.ok ? [{ ...x, value: stat.value }] : []));
  return (
    <div className="s s-hoofprint">
      <HoofTrail />
      <div className="s-inner s-inner-wide">
        <h2 id={headingId} className="eyebrow s-rise" style={at(0)}>Your hoofprint</h2>
        <StatGrid items={shown} step={1} />
      </div>
    </div>
  );
}
