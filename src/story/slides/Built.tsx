import GearTrain from '../backdrops/GearTrain';
import { map } from '../../rules/logic';
import { Nudges } from '../Nudge';
import type { PackSource, Stat } from '../../data/types';
import type { IconName } from '../../art/icons';
import StatGrid from './StatGrid';
import type { StatItem } from './StatGrid';
import { at } from './slide';
import type { SlideProps } from './slide';
import { lastWindow } from './window';
import './slides.css';

/** Where packs came from, in the spec's order and wording. */
const PACK_SOURCES: [PackSource, string][] = [
  ['dispensary', 'from Dispensary'],
  ['file', 'Uploaded'],
  ['built', 'Built'],
  ['preinstalled', 'Preinstalled'],
];

/** "6 from Dispensary, 2 Uploaded, 1 Preinstalled": only the sources with packs; undefined when none. */
function packBreakdown(bySource: Record<PackSource, number>): string | undefined {
  const parts = PACK_SOURCES.filter(([k]) => bySource[k] > 0).map(([k, t]) => `${bySource[k]} ${t}`);
  return parts.length > 0 ? parts.join(', ') : undefined;
}

/**
 * Slide 6: what you built. Each stat is a name with a smaller sub-label (spec, owner 2026-12-05),
 * in the spec's order; a stat whose read failed is left out, never shown as 0. Slowly turning gears
 * sit behind; Pack Rat and Data Hoarder nudges come last.
 */
export default function Built({ story, headingId }: SlideProps) {
  const s = story.stats;
  const packs = s.packs.ok ? s.packs.value : undefined;
  const all: { label: string; sub?: string; icon: IconName; stat: Stat<number> }[] = [
    { label: 'Sources', sub: `Ingesting within ${lastWindow(s.activeSources)}`, icon: 'sources', stat: s.activeSources },
    { label: 'Destinations', sub: `Receiving within ${lastWindow(s.activeDestinations)}`, icon: 'destinations', stat: s.activeDestinations },
    { label: 'Pipelines', icon: 'pipelines', stat: s.pipelines },
    { label: 'Routes', icon: 'routes', stat: s.routes },
    { label: 'Collectors', icon: 'collectors', stat: s.collectors },
    {
      label: 'Packs',
      sub: packs ? packBreakdown(packs.bySource) : undefined,
      icon: 'packs',
      stat: map(s.packs, (p) => p.total),
    },
    { label: 'Lookup files', icon: 'lookups', stat: s.lookups },
    { label: 'Commits', sub: 'All time', icon: 'commits', stat: s.commits },
  ];
  const shown: StatItem[] = all.flatMap(({ stat, ...x }) => (stat.ok ? [{ ...x, value: stat.value }] : []));
  return (
    <div className="s s-built s-art">
      <GearTrain />
      <div className="s-inner s-inner-wide s-scroll">
        <h2 id={headingId} className="eyebrow s-rise" style={at(0)}>What you built</h2>
        <StatGrid items={shown} step={1} className="s-stats-many" />
        <Nudges nudges={story.nudges} slide="built" step={2} />
      </div>
    </div>
  );
}
