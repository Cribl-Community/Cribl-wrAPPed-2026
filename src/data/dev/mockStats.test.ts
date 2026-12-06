import { describe, expect, it } from 'vitest';
import { allFailed, availableCount, ok, STAT_KEYS } from '../types';
import { visibleStatSlides } from '../../rules/availability';
import { callouts } from '../../rules/callouts';
import { computeArchetype } from '../../rules/archetype';
import { products } from '../../rules/products';
import { mockStats } from './mockStats';
import { nudges } from '../../rules/nudges';
import { explore } from '../../rules/explore';

const MARKER = '__WRAPPED_DEV_MOCK__';
const markerCount = (kind: Parameters<typeof mockStats>[0]): number =>
  STAT_KEYS.filter((k) => {
    const x = mockStats(kind)[k];
    return !x.ok && x.reason === MARKER;
  }).length;

describe('mockStats', () => {
  it('full mock has every slide and >= 3 callouts', () => {
    const s = mockStats('full');
    expect(visibleStatSlides(s)).toHaveLength(8);
    expect(callouts(s).length).toBeGreaterThanOrEqual(3);
  });
  it('failed mock is allFailed', () => {
    expect(allFailed(mockStats('failed'))).toBe(true);
  });
  it('sparse mock is partly ok with some failures', () => {
    const s = mockStats('sparse');
    expect(availableCount(s)).toBeGreaterThan(0);
    expect(availableCount(s)).toBeLessThan(STAT_KEYS.length);
  });
  it('titan mock reaches the Titan rung', () => {
    expect(computeArchetype(mockStats('titan')).rung.id).toBe('titan');
  });
  it('every mock carries the dev marker on exactly one failed stat', () => {
    for (const k of ['full', 'sparse', 'failed', 'titan', 'nudges', 'fresh'] as const) expect(markerCount(k)).toBe(1);
  });
  it('nudges mock shows every nudge the spec defines, on its slide', () => {
    const s = mockStats('nudges');
    const shown = nudges(s, explore(s));
    expect(shown.map((n) => [n.id, n.slide]).sort()).toEqual(
      [['botbuddy', 'products'], ['hoarder', 'built'], ['packrat', 'built'], ['uinerd', 'search']],
    );
    expect(visibleStatSlides(s)).toEqual(expect.arrayContaining(['built', 'search', 'products']));
  });
  it('the marker stat in full and titan costs nothing visible', () => {
    for (const kind of ['full', 'titan'] as const) {
      const s = mockStats(kind);
      const marked = STAT_KEYS.filter((k) => !s[k].ok && (s[k] as { reason: string }).reason === MARKER);
      expect(marked).toEqual(['lakehouses']);
      const twin = { ...s, lakehouses: ok(2) };
      expect(visibleStatSlides(s)).toEqual(visibleStatSlides(twin));
      expect(callouts(s)).toEqual(callouts(twin));
      expect(products(s).map((p) => p.used)).toEqual(products(twin).map((p) => p.used));
      const a = computeArchetype(s);
      const b = computeArchetype(twin);
      expect([a.rung.id, a.level]).toEqual([b.rung.id, b.level]);
    }
  });
});
