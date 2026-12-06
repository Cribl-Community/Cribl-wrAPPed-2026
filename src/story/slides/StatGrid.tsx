import type { CSSProperties } from 'react';
import Scramble from '../motion/Scramble';
import { StatIcon } from '../../art/icons';
import type { IconName } from '../../art/icons';
import { at } from './slide';

export interface StatItem {
  label: string;
  sub?: string;
  value: number;
  icon: IconName;
}

/**
 * A grid of stats: a decorative icon, the number (Scramble, in the slide gradient), its name and an
 * optional sub-label. Stats start at `step` and stagger within it. Pass only stats whose read
 * succeeded: a failed one is left out, never shown as 0.
 */
export default function StatGrid({ items, step, className }: { items: StatItem[]; step: number; className?: string }) {
  // The longest number, in characters, caps the font so a long count never spills into its neighbor.
  const len = Math.max(1, ...items.map((x) => x.value.toLocaleString('en-US').length));
  return (
    <ul className={className ? `s-stats ${className}` : 's-stats'} style={{ '--len': len } as CSSProperties}>
      {items.map((x, i) => (
        <li key={x.label} className="s-stat s-rise" style={at(step, i)}>
          <StatIcon name={x.icon} className="s-icon" />
          <p className="s-stat-n"><Scramble value={x.value} gradient /></p>
          <p className="s-stat-l">{x.label}</p>
          {x.sub ? <p className="s-stat-sub">{x.sub}</p> : null}
        </li>
      ))}
    </ul>
  );
}
