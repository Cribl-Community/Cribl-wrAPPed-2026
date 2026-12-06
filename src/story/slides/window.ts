import { formatWindow } from '../../data/format';
import type { Stat } from '../../data/types';
import type { ExploreItem } from '../../rules/explore';

/** "the last 30 days", or the real shorter coverage ("the last 12 days", "the last 24 hours"). */
export function lastWindow(s: Stat<unknown>): string {
  return `the last ${(s.ok ? formatWindow(s.window) : undefined) ?? '30 days'}`;
}

/** Still to explore: "(last 12 days)" when an item's rule rests on a window under 30 days; otherwise nothing. */
export function exploreWindow(item: ExploreItem): string | undefined {
  const w = item.windowDays === undefined ? undefined : formatWindow({ days: item.windowDays });
  return w ? `(last ${w})` : undefined;
}
