import Magnifier from '../backdrops/Magnifier';
import { Nudges } from '../Nudge';
import type { Stat } from '../../data/types';
import StatGrid from './StatGrid';
import type { StatItem } from './StatGrid';
import { at } from './slide';
import type { SlideProps } from './slide';
import { lastWindow } from './window';
import './slides.css';

/**
 * Slide 7: Search & Lake, in the owner's order (2026-12-05), each with a short sub-label. A stat
 * whose read failed is left out, never shown as 0. A magnifying glass glides over faint log lines
 * behind; the UI Nerd nudge comes last.
 */
export default function Search({ story, headingId }: SlideProps) {
  const s = story.stats;
  const all: { label: string; sub: string; stat: Stat<number> }[] = [
    { label: 'Searches run', sub: `By people, within ${lastWindow(s.searchesRun)}`, stat: s.searchesRun },
    { label: 'Lakehouse engines', sub: 'Fast search on Cribl Lake', stat: s.engines },
    { label: 'Dashboards', sub: 'Built in Cribl Search', stat: s.dashboards },
    { label: 'Alerts', sub: 'Saved searches that notify someone', stat: s.alerts },
    { label: 'Notebooks', sub: 'For investigations', stat: s.notebooks },
    { label: 'Saved searches', sub: "Not counting Cribl's examples", stat: s.savedSearches },
    { label: 'Search datasets', sub: 'Not counting built-ins', stat: s.searchDatasets },
    { label: 'Lake datasets', sub: 'Not counting built-ins', stat: s.lakeDatasets },
  ];
  const shown: StatItem[] = all.flatMap(({ stat, ...x }) => (stat.ok ? [{ ...x, value: stat.value }] : []));
  return (
    <div className="s s-search">
      <Magnifier />
      <div className="s-inner s-inner-wide s-scroll">
        <h2 id={headingId} className="eyebrow s-rise" style={at(0)}>Search &amp; Lake</h2>
        <StatGrid items={shown} step={1} className="s-stats-many" />
        <Nudges nudges={story.nudges} slide="search" step={2} />
      </div>
    </div>
  );
}
