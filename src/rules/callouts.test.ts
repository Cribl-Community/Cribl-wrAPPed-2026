import { describe, expect, it } from 'vitest';
import { callouts } from './callouts';
import type { CalloutId } from './callouts';
import { fail, ok } from '../data/types';
import type { WrappedStats } from '../data/types';
import { failedStats, withStats } from '../../test/helpers/testStats';

const W = { days: 30 };
const packs = (total: number) => ok({ total, bySource: { dispensary: 0, file: 0, built: 0, preinstalled: 0 } });
const ai = (conversations: number) => ok({ conversations, requests: 0, tokens: 0, assistants: [] }, W);
const apps = (n: number) => ok(Array.from({ length: n }, (_, i) => `app${i}`), W);
const ids = (s: WrappedStats) => callouts(s).map((c) => c.id);

const cases: [CalloutId, Partial<WrappedStats>, Partial<WrappedStats>][] = [
  ['packrat', { packs: packs(10) }, { packs: packs(9) }],
  ['inquisitor', { searchesRun: ok(30, W) }, { searchesRun: ok(29, W) }],
  ['uinerd', { dashboards: ok(6) }, { dashboards: ok(5) }],
  ['inspector', { notebooks: ok(5) }, { notebooks: ok(4) }],
  ['edgelord', { edgeNodes: ok(11) }, { edgeNodes: ok(10) }],
  ['bleating', { detect: ok(true) }, { detect: ok(false) }],
  ['bleating', { aiEnabled: ok(true), streamAiGroup: ok(true) }, { aiEnabled: ok(true), streamAiGroup: ok(false) }],
  ['speedy', { lakehouseSearched: ok(['d'], W) }, { lakehouseSearched: ok([], W) }],
  ['conductor', { activeDestinations: ok(4, W) }, { activeDestinations: ok(3, W) }],
  ['hoarder', { hoarder: ok(true) }, { hoarder: ok(false) }],
  ['aiagent', { aiSources: ok(['openai:x'], W) }, { aiSources: ok([], W) }],
  ['aiagent', { appsOpened: ok(['ai-observability'], W) }, { appsOpened: ok(['other'], W) }],
  ['aiagent', { appsOpened: ok(['ai-infrastructure'], W) }, { appsOpened: ok(['ai-infra'], W) }],
  ['apps', { appsOpened: apps(3) }, { appsOpened: apps(2) }],
  ['botbuddy', { aiUse: ai(5) }, { aiUse: ai(4) }],
];

describe('callouts', () => {
  for (const [id, at, below] of cases) {
    it(`${id} at threshold and just below`, () => {
      expect(ids(withStats(at))).toContain(id);
      expect(ids(withStats(below))).not.toContain(id);
    });
  }
  it('a failed read never earns', () => {
    expect(callouts(failedStats())).toEqual([]);
    expect(ids(withStats({ detect: fail('x'), aiEnabled: ok(true), streamAiGroup: fail('x') }))).not.toContain('bleating');
  });
  it('Bleating Edge earns on Detect even when the Stream AI read failed', () => {
    expect(ids(withStats({ detect: ok(true), streamAiGroup: fail('x') }))).toContain('bleating');
  });
  it('spec table order, names and lines', () => {
    const s = withStats({
      packs: packs(10), searchesRun: ok(30, W), dashboards: ok(6), notebooks: ok(5), edgeNodes: ok(11),
      detect: ok(true), lakehouseSearched: ok(['d'], W), activeDestinations: ok(4, W), hoarder: ok(true),
      aiSources: ok(['openai:x'], W), appsOpened: apps(3), aiUse: ai(5),
    });
    const got = callouts(s);
    expect(got.map((c) => c.id)).toEqual(['packrat', 'inquisitor', 'uinerd', 'inspector', 'edgelord', 'bleating', 'speedy', 'conductor', 'hoarder', 'aiagent', 'apps', 'botbuddy']);
    expect(got.map((c) => c.name)).toEqual(['Pack Rat', 'Inquisitor', 'UI Nerd', 'Inspector', 'Lord of the Edge', 'Bleating Edge', 'Speedy Searcher', 'Data Conductor', 'Data Hoarder', 'AI Agent', 'App Enthusiast', 'Bot Buddy']);
    expect(got.every((c) => c.line.length > 0 && !('evidence' in c))).toBe(true);
  });
});
