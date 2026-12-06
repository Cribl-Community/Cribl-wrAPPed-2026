import { describe, expect, it } from 'vitest';
import { RUNGS, computeArchetype } from './archetype';
import { fail, ok } from '../data/types';
import type { AiUse, Usage, WrappedStats } from '../data/types';
import { failedStats, withStats } from '../../test/helpers/testStats';
import { YEAR_START } from '../config';

const W30 = { days: 30 };
const usage = (inBytes: number, outBytes: number, days = 340, firstDay = YEAR_START): WrappedStats['usage'] =>
  ok<Usage>({ inBytes, outBytes, firstDay, busiestDay: { t: firstDay, inBytes: 0 }, weeks: [] }, { days });
const ai = (conversations: number, days = 30): WrappedStats['aiUse'] =>
  ok<AiUse>({ conversations, requests: conversations, tokens: 0, assistants: [] }, { days });

/** Every archetype input read and confirmed at 0. */
const zeros = (patch: Partial<WrappedStats> = {}): WrappedStats => withStats({
  streamGroups: ok(1),
  usage: usage(0, 0),
  activeDestinations: ok(0, W30),
  pipelines: ok(0),
  packs: ok({ total: 0, bySource: { dispensary: 0, file: 0, built: 0, preinstalled: 0 } }),
  edgeNodes: ok(0),
  edgeFleets: ok(0),
  searchesRun: ok(0, W30),
  dashboards: ok(0),
  alerts: ok(0),
  aiUse: ai(0),
  aiSources: ok([], W30),
  appsOpened: ok([], W30),
  notebooks: ok(0),
  detect: ok(false),
  ...patch,
});
const packs = (total: number): WrappedStats['packs'] =>
  ok({ total, bySource: { dispensary: total, file: 0, built: 0, preinstalled: 0 } });

const rungOf = (s: WrappedStats) => computeArchetype(s).rung.id;
const keys = (s: WrappedStats) => computeArchetype(s).brightSpots.map((b) => b.key);

describe('computeArchetype', () => {
  it('rungs: names, stops and lines in ladder order', () => {
    expect(RUNGS.map((r) => [r.id, r.name, r.stop])).toEqual([
      ['pipelinepro', 'Pipeline Pro', 'Stream'],
      ['edgeranger', 'Edge Ranger', 'Edge'],
      ['datasleuth', 'Data Sleuth', 'Search'],
      ['tokentamer', 'Token Tamer', 'AI'],
      ['titan', 'Telemetry Titan', 'Detect'],
    ]);
    expect(RUNGS[2]!.line).toBe("You don't guess. You search.");
  });

  it('Stream + Search, no Edge is a Data Sleuth with Edge absent from trail', () => {
    const r = computeArchetype(zeros({ searchesRun: ok(50, W30), dashboards: ok(2) }));
    expect(r.rung.id).toBe('datasleuth');
    expect(r.trail).toEqual([
      { stop: 'Stream', state: 'reached' },
      { stop: 'Search', state: 'reached' },
      { stop: 'AI', state: 'next' },
    ]);
    expect(r.next).toEqual(RUNGS[3]);
  });

  it('Stream + Edge is an Edge Ranger', () => {
    const r = computeArchetype(zeros({ edgeNodes: ok(3), searchesRun: ok(2, W30) }));
    expect(r.rung.id).toBe('edgeranger');
    expect(r.trail).toEqual([
      { stop: 'Stream', state: 'reached' },
      { stop: 'Edge', state: 'reached' },
      { stop: 'Search', state: 'next' },
    ]);
    expect(r.next).toEqual(RUNGS[2]);
  });

  it('each entry bar at threshold', () => {
    expect(rungOf(zeros())).toBe('pipelinepro');
    expect(rungOf(zeros({ edgeNodes: ok(1) }))).toBe('edgeranger');
    expect(rungOf(zeros({ searchesRun: ok(10, W30) }))).toBe('datasleuth');
    expect(rungOf(zeros({ searchesRun: ok(9, W30) }))).toBe('pipelinepro');
    expect(rungOf(zeros({ dashboards: ok(1) }))).toBe('datasleuth');
    expect(rungOf(zeros({ aiUse: ai(1) }))).toBe('tokentamer');
    expect(rungOf(zeros({ aiSources: ok(['s'], W30) }))).toBe('tokentamer');
    expect(rungOf(zeros({ appsOpened: ok(['other_app'], W30) }))).toBe('tokentamer');
    expect(rungOf(zeros({ detect: ok(true), notebooks: ok(1) }))).toBe('titan');
    expect(rungOf(zeros({ detect: ok(true), searchesRun: ok(10, W30) }))).toBe('titan');
    expect(rungOf(zeros({ detect: ok(true) }))).toBe('pipelinepro');
  });

  it('Titan needs Detect on; Detect unknown never counts', () => {
    const base = { notebooks: ok(5), searchesRun: ok(100, W30), aiUse: ai(3) };
    expect(rungOf(zeros({ ...base, detect: ok(false) }))).toBe('tokentamer');
    expect(computeArchetype(zeros({ ...base, detect: ok(false) })).next).toEqual(RUNGS[4]);
    const unknown = computeArchetype(zeros({ ...base, detect: fail('x') }));
    expect(unknown.rung.id).toBe('tokentamer');
    expect(unknown.next).toBeUndefined();
    expect(rungOf(zeros({ ...base, detect: ok(true) }))).toBe('titan');
  });

  it('6-day coverage cannot promote', () => {
    const r = computeArchetype(zeros({ searchesRun: ok(500, { days: 6 }) }));
    expect(r.rung.id).toBe('pipelinepro');
    expect(rungOf(zeros({ aiUse: ai(9, 6) }))).toBe('pipelinepro');
    expect(rungOf(zeros({ detect: ok(true), searchesRun: ok(500, { days: 6 }), dashboards: ok(1) }))).toBe('datasleuth');
    // still a bright spot, with its real window
    expect(r.brightSpots[0]).toMatchObject({ key: 'searches', value: '500', window: '6 days' });
  });

  it('level averages every rung reached and drops weakest of 4+', () => {
    const pro = {
      usage: usage(10e12, 7e12), // 10 TB (3), 30% (3)
      activeDestinations: ok(4, W30), // 3
      pipelines: ok(15), // 3
      packs: packs(0), // 0, dropped
    };
    expect(computeArchetype(zeros(pro)).level).toBe(3);
    // + Sleuth at step 5 x3: [3,3,3,3,5,5,5] -> 3.86 -> 4
    const sleuth = zeros({ ...pro, searchesRun: ok(5000, W30), dashboards: ok(25), alerts: ok(25) });
    expect(rungOf(sleuth)).toBe('datasleuth');
    expect(computeArchetype(sleuth).level).toBe(4);
    // a shared stat counts once: Edge adds nodes and fleets only (ingested already counted)
    const edge = zeros({ ...pro, edgeNodes: ok(1000), edgeFleets: ok(16) }); // [3,3,3,3,5,5] -> 3.67 -> 4
    expect(computeArchetype(edge).level).toBe(4);
    // floor 1: a tiny value above 0
    expect(computeArchetype(zeros({ pipelines: ok(0), usage: usage(1e9, 1e9) })).level).toBe(1);
  });

  it('opening one app never lowers the level', () => {
    const before = zeros({ usage: usage(10e12, 7e12), activeDestinations: ok(4, W30), pipelines: ok(15),
      searchesRun: ok(5000, W30), dashboards: ok(25), alerts: ok(25) });
    const after = { ...before, appsOpened: ok(['other_app'], W30) };
    expect(rungOf(after)).toBe('tokentamer');
    expect(computeArchetype(after).level!).toBeGreaterThanOrEqual(computeArchetype(before).level!);
  });

  it('failed reads left out, never 0', () => {
    // only ingested read on Pipeline Pro: 10 TB -> level 3, not dragged down by failed stats
    const s = withStats({ usage: usage(10e12, 10e12) });
    const r = computeArchetype(s);
    expect(r.rung.id).toBe('pipelinepro');
    expect(r.level).toBe(3);
    expect(r.brightSpots.map((b) => b.key)).toEqual(['ingested']);
    // every stat on the reached rungs failed: no level
    const none = computeArchetype(withStats({ searchesRun: ok(5, W30) }));
    expect(none.level).toBeUndefined();
    // all failed
    const all = computeArchetype(failedStats());
    expect(all.rung.id).toBe('pipelinepro');
    expect(all.level).toBeUndefined();
    expect(all.brightSpots).toEqual([]);
    expect(all.next).toBeUndefined();
  });

  it('every value 0: Pipeline Pro, no level, no bright spots, no next', () => {
    const r = computeArchetype(zeros());
    expect(r.rung.id).toBe('pipelinepro');
    expect(r.level).toBeUndefined();
    expect(r.brightSpots).toEqual([]);
    expect(r.next).toBeUndefined();
    expect(r.trail).toEqual([{ stop: 'Stream', state: 'reached' }]);
  });

  it('bright spots: step 3+ ranked by value ÷ step-3 bar, then fill by value ÷ step-1 bar, max 3, never 0 or failed, Reduced never ≤ 0', () => {
    // strong: searches 1000/200 = 5, ingested 20 TB/10 TB = 2, dashboards 6/6 = 1; pipelines (step 1) left out
    const a = zeros({ usage: usage(20e12, 22e12), searchesRun: ok(1000, W30), dashboards: ok(6), pipelines: ok(2), packs: fail('x') });
    const spots = computeArchetype(a).brightSpots;
    expect(spots.map((b) => b.key)).toEqual(['searches', 'ingested', 'dashboards']);
    expect(spots[0]).toEqual({ key: 'searches', value: '1,000', label: 'searches', window: '30 days' });
    expect(spots[1]).toEqual({ key: 'ingested', value: '20.0', unit: 'TB', label: 'ingested' });
    // one strong, then fill by value ÷ step-1 bar: pipelines 4/1 = 4, dashboards 2/1 = 2, notebooks 1/1 = 1
    const b = zeros({ usage: usage(0, 0), searchesRun: ok(1000, W30), pipelines: ok(4), dashboards: ok(2), notebooks: ok(1) });
    expect(keys(b)).toEqual(['searches', 'pipelines', 'dashboards']);
    // fewer than 3 candidates: no padding with zeros or failed reads
    expect(keys(withStats({ pipelines: ok(2), alerts: ok(0), packs: fail('x') }))).toEqual(['pipelines']);
    // negative reduction never shows
    expect(keys(zeros({ usage: usage(1e9, 2e9) }))).toEqual(['ingested']);
  });

  it('bright spot window label shows real short window', () => {
    const r = computeArchetype(withStats({ searchesRun: ok(48, { days: 12 }), pipelines: ok(3), aiSources: ok(['a', 'b'], W30) }));
    const by = Object.fromEntries(r.brightSpots.map((b) => [b.key, b]));
    expect(by.searches).toEqual({ key: 'searches', value: '48', label: 'searches', window: '12 days' });
    expect(by.pipelines!.window).toBeUndefined();
    expect(by.aiSources!.window).toBe('30 days');
  });

  it('year stats: a mid-year start is labelled "since <Mon D>" (R15)', () => {
    const jun1 = Date.UTC(2026, 5, 1);
    const spots = computeArchetype(withStats({ usage: usage(2e12, 1e12, 189, jun1) })).brightSpots;
    expect(spots.find((b) => b.key === 'ingested')!.window).toBe('since Jun 1');
    expect(spots.find((b) => b.key === 'reduced')!.window).toBe('since Jun 1');
    // decided by the first day, not the row count: a short row count from Jan 1 is still the year
    const fromJan1 = computeArchetype(withStats({ usage: usage(2e12, 1e12, 12, YEAR_START) })).brightSpots;
    expect(fromJan1.find((b) => b.key === 'ingested')!.window).toBeUndefined();
    expect(fromJan1.find((b) => b.key === 'reduced')!.window).toBeUndefined();
  });

  it('Stream known unused leaves Pipeline Pro out of the level (R16)', () => {
    const search = { searchesRun: ok(5000, W30), dashboards: ok(25), alerts: ok(25) };
    const off = computeArchetype(zeros({ ...search, streamGroups: ok(0) }));
    expect(off.rung.id).toBe('datasleuth');
    expect(off.level).toBe(5);
    // Stream unknown: old behaviour, Pipeline Pro zeros count ([0,0,0,0,5,5,5] -> 2)
    expect(computeArchetype(zeros({ ...search, streamGroups: fail('x') })).level).toBe(2);
    // Pipeline Pro the only rung reached: its stats still count
    expect(computeArchetype(zeros({ streamGroups: ok(0), pipelines: ok(15) })).level).toBe(1);
    expect(computeArchetype(zeros({ streamGroups: ok(0), usage: usage(10e12, 7e12), activeDestinations: ok(4, W30), pipelines: ok(15) })).level).toBe(3);
  });

  it("next stop hidden when rung above unconfirmed; Titan gets 'done'", () => {
    const sleuth = { searchesRun: ok(50, W30) };
    const failedAi = computeArchetype(zeros({ ...sleuth, aiUse: fail('x'), aiSources: fail('x') }));
    expect(failedAi.rung.id).toBe('datasleuth');
    expect(failedAi.next).toBeUndefined();
    expect(failedAi.trail.some((t) => t.state === 'next')).toBe(false);
    // a zero on a short window cannot rule the rung out either
    expect(computeArchetype(zeros({ ...sleuth, aiSources: ok([], { days: 3 }) })).next).toBeUndefined();
    // a failed search read: an Edge Ranger is never invited to Search
    expect(computeArchetype(zeros({ edgeNodes: ok(2), searchesRun: fail('x') })).next).toBeUndefined();
    const titan = computeArchetype(zeros({ detect: ok(true), notebooks: ok(2) }));
    expect(titan.rung.id).toBe('titan');
    expect(titan.next).toBe('done');
    expect(titan.trail).toEqual([
      { stop: 'Stream', state: 'reached' },
      { stop: 'Detect', state: 'reached' },
    ]);
  });

  it('trail starts at Search when Stream unused', () => {
    const r = computeArchetype(zeros({ streamGroups: ok(0), searchesRun: ok(50, W30) }));
    expect(r.trail).toEqual([{ stop: 'Search', state: 'reached' }, { stop: 'AI', state: 'next' }]);
  });

  it('and when Stream use is unknown', () => {
    const r = computeArchetype(zeros({ streamGroups: fail('x'), searchesRun: ok(50, W30) }));
    expect(r.trail).toEqual([{ stop: 'Search', state: 'reached' }, { stop: 'AI', state: 'next' }]);
  });

  it('reduced 0.4% is never a bright spot', () => {
    expect(keys(withStats({ usage: usage(1000, 996) }))).toEqual(['ingested']);
    const at = computeArchetype(withStats({ usage: usage(1000, 995) })).brightSpots;
    expect(at.find((b) => b.key === 'reduced')).toEqual({ key: 'reduced', value: '1', unit: '%', label: 'reduced' });
  });
});
