import { describe, expect, it } from 'vitest';
import { explore } from './explore';
import type { ExploreItem } from './explore';
import { fail, ok } from '../data/types';
import type { WrappedStats } from '../data/types';
import { failedStats, withStats } from '../../test/helpers/testStats';

const W = (days: number) => ({ days });
const none = (days = 30): Partial<WrappedStats> => ({
  searchesRun: ok(0, W(days)), dashboards: ok(0), edgeNodes: ok(0),
  lakeDatasets: ok(0), lakehouses: ok(0), lakehouseSearched: ok([], W(days)),
  appsOpened: ok([], W(days)), guard: ok(false), detect: ok(false),
  aiEnabled: ok(false), streamAiGroup: ok(false),
});
const ids = (s: WrappedStats) => explore(s).map((e) => e.id);
const ALL: ExploreItem['id'][] = ['search', 'edge', 'lake', 'apps', 'guard', 'detect', 'streamai'];

describe('explore', () => {
  it('all 7 show on confirmed none, in spec order', () => {
    expect(ids(withStats(none()))).toEqual(ALL);
  });
  it('each of 7 shows alone on confirmed none', () => {
    const blockers: Record<string, Partial<WrappedStats>> = {
      search: { dashboards: ok(1) }, edge: { edgeNodes: ok(1) }, lake: { lakehouses: ok(1) },
      apps: { appsOpened: ok(['x'], W(30)) }, guard: { guard: ok(true) }, detect: { detect: ok(true) },
      streamai: { aiEnabled: ok(true), streamAiGroup: ok(true) },
    };
    for (const id of ALL) {
      const others = Object.entries(blockers).filter(([k]) => k !== id).reduce((a, [, v]) => ({ ...a, ...v }), {});
      // Only checks a subset to keep overlapping keys sane: stream AI and search blockers do not overlap.
      expect(ids(withStats({ ...none(), ...others }))).toEqual([id]);
    }
  });
  it('hidden on failed read', () => {
    expect(explore(failedStats())).toEqual([]);
    expect(ids(withStats({ ...none(), dashboards: fail('x') }))).not.toContain('search');
    expect(ids(withStats({ ...none(), detect: fail('x') }))).not.toContain('detect');
    expect(ids(withStats({ ...none(), lakehouseSearched: fail('x') }))).not.toContain('lake');
  });
  it('a known use hides the item even if another input failed', () => {
    expect(ids(withStats({ ...none(), dashboards: ok(2), searchesRun: fail('x') }))).not.toContain('search');
    expect(ids(withStats({ ...none(), lakehouses: ok(2), lakehouseSearched: fail('x') }))).not.toContain('lake');
  });
  it('hidden on 6-day coverage', () => {
    const got = ids(withStats(none(6)));
    expect(got).toEqual(['edge', 'guard', 'detect', 'streamai']);
  });
  it('shown on 7-day coverage with windowDays 7', () => {
    const got = explore(withStats(none(7)));
    expect(got.map((e) => e.id)).toEqual(ALL);
    const by = Object.fromEntries(got.map((e) => [e.id, e.windowDays]));
    expect(by).toEqual({ search: 7, edge: undefined, lake: 7, apps: 7, guard: undefined, detect: undefined, streamai: undefined });
  });
  it('windowDays is the minimum across windowed inputs', () => {
    const s = withStats({ ...none(30), lakehouseSearched: ok([], W(12)) });
    expect(explore(s).find((e) => e.id === 'lake')!.windowDays).toBe(12);
    expect(explore(s).find((e) => e.id === 'search')!.windowDays).toBe(30);
  });
  it('carries names, lines and spec URLs', () => {
    const got = explore(withStats(none()));
    expect(got.map((e) => e.name)).toEqual(['Cribl Search', 'Cribl Edge', 'Cribl Lake and Lakehouse engines', 'Cribl Apps', 'Cribl Guard', 'Cribl Detect', 'Cribl Stream AI']);
    expect(got.find((e) => e.id === 'guard')).toMatchObject({ docs: 'https://docs.cribl.io/stream/guard-function/#guard', learn: 'https://cribl.io/resources/op/cribl-guard/' });
    expect(got.find((e) => e.id === 'streamai')).toMatchObject({ docs: 'https://docs.cribl.io/stream-ai/', learn: 'https://cribl.io/products/streamai/' });
    expect(got.every((e) => e.line.length > 0)).toBe(true);
  });
  it('Stream AI shows when AI is off even if the group read failed', () => {
    expect(ids(withStats({ ...none(), aiEnabled: ok(false), streamAiGroup: fail('x') }))).toContain('streamai');
    expect(ids(withStats({ ...none(), aiEnabled: ok(true), streamAiGroup: fail('x') }))).not.toContain('streamai');
  });
});
