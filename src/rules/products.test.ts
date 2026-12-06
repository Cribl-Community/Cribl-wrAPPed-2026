import { describe, expect, it } from 'vitest';
import { products } from './products';
import { explore } from './explore';
import { fail, ok } from '../data/types';
import { failedStats, withStats } from '../../test/helpers/testStats';

const used = (s: ReturnType<typeof failedStats>, name: string) =>
  products(s).find((p) => p.name === name)!.used;

describe('products', () => {
  it('all 8 in fixed order', () => {
    expect(products(failedStats()).map((p) => p.name)).toEqual(
      ['Stream', 'Edge', 'Search', 'Lake', 'Insights', 'Stream AI', 'Guard', 'Detect']);
  });
  it('Stream AI only from a Stream AI group (assistant use alone does not count)', () => {
    const s = withStats({ aiEnabled: ok(true), streamAiGroup: ok(false), aiUse: ok({ conversations: 9, requests: 1, tokens: 1, assistants: ['a'] }, { days: 30 }) });
    expect(used(s, 'Stream AI')).toEqual(ok(false));
    expect(used(withStats({ aiEnabled: ok(true), streamAiGroup: ok(true) }), 'Stream AI')).toEqual(ok(true));
  });
  it('Stream AI not used when AI is off even if group read failed', () => {
    expect(used(withStats({ aiEnabled: ok(false), streamAiGroup: fail('403') }), 'Stream AI')).toEqual(ok(false));
    expect(used(withStats({ aiEnabled: ok(true), streamAiGroup: fail('403') }), 'Stream AI').ok).toBe(false);
  });
  it('Edge in use and Edge explore never both apply', () => {
    for (const edgeNodes of [ok(0), ok(1), fail('x')]) {
      const s = withStats({ edgeNodes });
      const inUse = used(s, 'Edge');
      const shows = explore(s).some((e) => e.id === 'edge');
      expect(inUse.ok && inUse.value && shows).toBe(false);
    }
  });
  it('Stream, Edge, Insights, Guard, Detect', () => {
    expect(used(withStats({ streamGroups: ok(1) }), 'Stream')).toEqual(ok(true));
    expect(used(withStats({ streamGroups: ok(0) }), 'Stream')).toEqual(ok(false));
    expect(used(withStats({ edgeNodes: ok(1) }), 'Edge')).toEqual(ok(true));
    expect(used(withStats({ insights: ok(true) }), 'Insights')).toEqual(ok(true));
    expect(used(withStats({ guard: ok(false) }), 'Guard')).toEqual(ok(false));
    expect(used(withStats({ detect: fail('x') }), 'Detect').ok).toBe(false);
  });
  it('Search needs the group and a search or a dashboard', () => {
    const base = { searchGroup: ok(true), searchesRun: ok(0, { days: 30 }), dashboards: ok(0) };
    expect(used(withStats(base), 'Search')).toEqual(ok(false));
    expect(used(withStats({ ...base, dashboards: ok(1) }), 'Search')).toEqual(ok(true));
    expect(used(withStats({ ...base, searchesRun: ok(1, { days: 30 }) }), 'Search')).toEqual(ok(true));
    expect(used(withStats({ ...base, searchGroup: ok(false), dashboards: ok(1) }), 'Search')).toEqual(ok(false));
    expect(used(withStats({ searchGroup: ok(true), dashboards: ok(1) }), 'Search')).toEqual(ok(true));
    expect(used(withStats({ searchGroup: ok(true), dashboards: ok(0) }), 'Search').ok).toBe(false);
  });
  it('Lake from datasets, lakehouses or lakehouse searches', () => {
    expect(used(withStats({ lakeDatasets: ok(1) }), 'Lake')).toEqual(ok(true));
    expect(used(withStats({ lakehouses: ok(1) }), 'Lake')).toEqual(ok(true));
    expect(used(withStats({ lakehouseSearched: ok(['d'], { days: 30 }) }), 'Lake')).toEqual(ok(true));
    expect(used(withStats({ lakeDatasets: ok(0), lakehouses: ok(0), lakehouseSearched: ok([], { days: 30 }) }), 'Lake')).toEqual(ok(false));
    expect(used(withStats({ lakeDatasets: ok(0) }), 'Lake').ok).toBe(false);
  });
  it('short-window zeros are unknown, short-window use is known', () => {
    const short = (n: number) => ok(n, { days: 3 });
    const search = { searchGroup: ok(true), dashboards: ok(0) };
    expect(used(withStats({ ...search, searchesRun: short(0) }), 'Search').ok).toBe(false);
    expect(used(withStats({ ...search, searchesRun: short(5) }), 'Search')).toEqual(ok(true));
    const lake = { lakeDatasets: ok(0), lakehouses: ok(0) };
    expect(used(withStats({ ...lake, lakehouseSearched: ok([], { days: 3 }) }), 'Lake').ok).toBe(false);
    expect(used(withStats({ ...lake, lakehouseSearched: ok(['d'], { days: 3 }) }), 'Lake')).toEqual(ok(true));
  });
});
