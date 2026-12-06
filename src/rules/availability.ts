import { products } from './products';
import { reductionPercent } from '../data/usage';
import type { Stat, WrappedStats } from '../data/types';

export type StatSlideId = 'ingested' | 'reduced' | 'top' | 'hoofprint' | 'built' | 'search' | 'ai' | 'products';

/** Reduced shows from this percent: at least 0.5% rounds to at least 1%, so it never says "0%". */
export const MIN_REDUCTION_PERCENT = 0.5;

const anyOk = (...xs: Stat<unknown>[]): boolean => xs.some((x) => x.ok);

/** The stat slides that have something to show, in story order. */
export function visibleStatSlides(s: WrappedStats): StatSlideId[] {
  const out: StatSlideId[] = [];
  const u = s.usage;
  if (u.ok) out.push('ingested');
  if (u.ok && reductionPercent(u.value) >= MIN_REDUCTION_PERCENT) out.push('reduced');
  if (s.top.ok) {
    const t = s.top.value;
    if ((t.failedSide !== 'sources' && t.sources.length > 0) || (t.failedSide !== 'destinations' && t.destinations.length > 0)) {
      out.push('top');
    }
  }
  if (anyOk(s.streamGroups, s.edgeFleets, s.streamWorkers, s.edgeNodes)) out.push('hoofprint');
  if (anyOk(s.activeSources, s.activeDestinations, s.pipelines, s.routes, s.collectors, s.packs, s.lookups, s.commits)) {
    out.push('built');
  }
  if (anyOk(s.searchesRun, s.engines, s.dashboards, s.alerts, s.notebooks, s.savedSearches, s.searchDatasets, s.lakeDatasets)) {
    out.push('search');
  }
  if (s.aiUse.ok && s.aiUse.value.conversations > 0) out.push('ai');
  if (products(s).some((p) => p.used.ok)) out.push('products');
  return out;
}
