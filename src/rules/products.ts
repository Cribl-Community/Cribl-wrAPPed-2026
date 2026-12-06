import { and, gte, isZero, len, not, or } from './logic';
import type { Stat, WrappedStats } from '../data/types';

export type ProductName = 'Stream' | 'Edge' | 'Search' | 'Lake' | 'Insights' | 'Stream AI' | 'Guard' | 'Detect';

/** Stream AI in use: AI on and a Stream AI group. Assistant use never counts. Shared with callouts and explore. */
export const streamAiUsed = (s: WrappedStats): Stat<boolean> => and(s.aiEnabled, s.streamAiGroup);

// Windowed terms use not(isZero(x)): a zero on a short window fails (unknown), any positive value is a known true.
export function products(s: WrappedStats): { name: ProductName; used: Stat<boolean> }[] {
  return [
    { name: 'Stream', used: gte(s.streamGroups, 1) },
    { name: 'Edge', used: gte(s.edgeNodes, 1) },
    { name: 'Search', used: and(s.searchGroup, or(not(isZero(s.searchesRun)), gte(s.dashboards, 1))) },
    { name: 'Lake', used: or(gte(s.lakeDatasets, 1), gte(s.lakehouses, 1), not(isZero(len(s.lakehouseSearched)))) },
    { name: 'Insights', used: s.insights },
    { name: 'Stream AI', used: streamAiUsed(s) },
    { name: 'Guard', used: s.guard },
    { name: 'Detect', used: s.detect },
  ];
}
