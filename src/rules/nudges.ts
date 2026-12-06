import { and, gte, isTrue, isZero, map, not } from './logic';
import type { ExploreItem } from './explore';
import type { WrappedStats } from '../data/types';

export interface Nudge {
  id: 'packrat' | 'botbuddy' | 'hoarder' | 'uinerd';
  slide: 'built' | 'products' | 'search';
  text: string;
  href: string;
}

// A nudge is dropped when the explore item it would repeat shows. Pack Rat and Bot Buddy are never dropped.
const DROPPED_BY: Partial<Record<Nudge['id'], ExploreItem['id']>> = { uinerd: 'search', hoarder: 'lake' };

export function nudges(s: WrappedStats, explore: ExploreItem[]): Nudge[] {
  const rules: [Nudge, boolean][] = [
    [{ id: 'packrat', slide: 'built', text: 'No packs yet? Browse the Packs Dispensary', href: 'https://marketplace.cribl.io/' }, isTrue(isZero(map(s.packs, (p) => p.total)))],
    [{ id: 'botbuddy', slide: 'products', text: 'Your AI assistant is on. Say hi to it', href: 'https://docs.cribl.io/stream-ai/' }, isTrue(and(s.aiEnabled, isZero(map(s.aiUse, (a) => a.conversations))))],
    [{ id: 'hoarder', slide: 'built', text: 'Want a full-fidelity copy? Send a source straight to storage', href: 'https://docs.cribl.io/lake/' }, isTrue(not(s.hoarder))],
    [{ id: 'uinerd', slide: 'search', text: 'Turn a favorite search into a dashboard', href: 'https://docs.cribl.io/search/' }, isTrue(and(isZero(s.dashboards), gte(s.searchesRun, 1)))],
  ];
  const shown = new Set(explore.map((e) => e.id));
  return rules
    .filter(([n, show]) => show && !shown.has(DROPPED_BY[n.id] as ExploreItem['id']))
    .map(([n]) => n);
}
