import { gte, isTrue, len, map, or } from './logic';
import { streamAiUsed } from './products';
import type { WrappedStats } from '../data/types';

export type CalloutId = 'packrat' | 'inquisitor' | 'uinerd' | 'inspector' | 'edgelord' | 'bleating' | 'speedy' | 'conductor' | 'hoarder' | 'aiagent' | 'apps' | 'botbuddy';
export interface Callout { id: CalloutId; name: string; line: string }

const AI_APPS = ['ai-observability', 'ai-infrastructure'];

/** Earned only on a known true; a failed input is simply not earned. Spec table order. */
export function callouts(s: WrappedStats): Callout[] {
  const rules: [Callout, boolean][] = [
    [{ id: 'packrat', name: 'Pack Rat', line: 'Smart move: you scale your data work with packs instead of building it twice.' }, isTrue(gte(map(s.packs, (p) => p.total), 10))],
    [{ id: 'inquisitor', name: 'Inquisitor', line: 'You ask your data a lot of questions. It answers.' }, isTrue(gte(s.searchesRun, 30))],
    [{ id: 'uinerd', name: 'UI Nerd', line: 'If it can be charted, you charted it.' }, isTrue(gte(s.dashboards, 6))],
    [{ id: 'inspector', name: 'Inspector', line: 'You keep your investigations in notebooks, like a proper detective.' }, isTrue(gte(s.notebooks, 5))],
    [{ id: 'edgelord', name: 'Lord of the Edge', line: 'Your fleet reaches all the way to the edge.' }, isTrue(gte(s.edgeNodes, 11))],
    [{ id: 'bleating', name: 'Bleating Edge', line: "Baaa-rely out of beta and you're already running it." }, isTrue(or(s.detect, streamAiUsed(s)))],
    [{ id: 'speedy', name: 'Speedy Searcher', line: 'You gave your searches their own Lakehouse engine, and you use it.' }, isTrue(gte(len(s.lakehouseSearched), 1))],
    [{ id: 'conductor', name: 'Data Conductor', line: 'You send the right data to the right places.' }, isTrue(gte(s.activeDestinations, 4))],
    [{ id: 'hoarder', name: 'Data Hoarder', line: 'Full-fidelity copies land straight in storage, so you always have a compliance copy.' }, isTrue(s.hoarder)],
    [{ id: 'aiagent', name: 'AI Agent', line: 'You keep an eye on your AI, not just your servers.' }, isTrue(or(gte(len(s.aiSources), 1), map(s.appsOpened, (a) => a.some((id) => AI_APPS.includes(id)))))],
    [{ id: 'apps', name: 'App Enthusiast', line: "There's an app for that, and you opened it." }, isTrue(gte(len(s.appsOpened), 3))],
    [{ id: 'botbuddy', name: 'Bot Buddy', line: 'Your favorite coworker runs on tokens.' }, isTrue(gte(map(s.aiUse, (a) => a.conversations), 5))],
  ];
  return rules.filter(([, earned]) => earned).map(([c]) => c);
}
