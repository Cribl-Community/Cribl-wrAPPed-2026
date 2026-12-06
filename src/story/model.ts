import { computeArchetype } from '../rules/archetype';
import type { ArchetypeResult } from '../rules/archetype';
import { visibleStatSlides } from '../rules/availability';
import type { StatSlideId } from '../rules/availability';
import { callouts } from '../rules/callouts';
import type { Callout, CalloutId } from '../rules/callouts';
import { explore } from '../rules/explore';
import type { ExploreItem } from '../rules/explore';
import { nudges } from '../rules/nudges';
import type { Nudge } from '../rules/nudges';
import { allFailed } from '../data/types';
import type { WrappedStats } from '../data/types';
import { ARCHETYPE_PALETTE } from '../bg/palette';
import type { Palette } from '../bg/shader';

/** Every slide may name its background palette; otherwise `slidePalette` picks one (src/bg/palette.ts). */
export type SlideSpec = { palette?: Palette } & (
  | { id: 'cover' }
  | { id: StatSlideId }
  | { id: `callout-${CalloutId}`; callout: Callout }
  | { id: 'explore'; items: ExploreItem[] }
  | { id: 'drumroll' }
  | { id: 'recap' }
);

export type Story =
  | { kind: 'not-enough'; permissionsNote: boolean }
  | {
    kind: 'story';
    slides: SlideSpec[];
    archetype: ArchetypeResult;
    callouts: Callout[];
    nudges: Nudge[];
    stats: WrappedStats;
    staleDays?: number;
  };

/**
 * Whether a slide shows Ian (or the drumroll's silhouette): the cover, callouts, the drumroll and
 * the recap. Shell marks these, so a slide paging to one hands Ian over with the slow-start exit
 * (ruling R37, ian.css).
 */
export function showsIan(s: SlideSpec): boolean {
  return s.id === 'cover' || s.id === 'drumroll' || s.id === 'recap' || 'callout' in s;
}

/** Fewer stat slides than this shows the "not enough data yet" screen instead of the story. */
const MIN_STAT_SLIDES = 3;

/**
 * The story for these stats: cover, the visible stat slides in spec order, one page per callout,
 * explore (only with items), drumroll, recap. Too few stat slides is `not-enough`, with the
 * Permissions note when every read failed.
 */
export function buildStory(stats: WrappedStats, staleDays?: number): Story {
  const statSlides = visibleStatSlides(stats);
  if (statSlides.length < MIN_STAT_SLIDES) return { kind: 'not-enough', permissionsNote: allFailed(stats) };

  const earned = callouts(stats);
  const toExplore = explore(stats);
  const archetype = computeArchetype(stats);
  const slides: SlideSpec[] = [
    { id: 'cover' },
    ...statSlides.map((id): SlideSpec => ({ id })),
    ...earned.map((c): SlideSpec => ({ id: `callout-${c.id}`, callout: c })),
    ...(toExplore.length > 0 ? [{ id: 'explore', items: toExplore } as const] : []),
    { id: 'drumroll' },
    // The recap glows in the archetype's own color.
    { id: 'recap', palette: ARCHETYPE_PALETTE[archetype.rung.id] },
  ];
  const story: Story = {
    kind: 'story',
    slides,
    archetype,
    callouts: earned,
    nudges: nudges(stats, toExplore),
    stats,
  };
  if (staleDays !== undefined) story.staleDays = staleDays;
  return story;
}
