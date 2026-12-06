import { describe, expect, it } from 'vitest';
import { allFailed, availableCount, STAT_KEYS } from '../types';
import { visibleStatSlides } from '../../rules/availability';
import { callouts } from '../../rules/callouts';
import { computeArchetype } from '../../rules/archetype';
import { mockStats } from './mockStats';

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
    for (const k of ['full', 'sparse', 'failed', 'titan'] as const) expect(markerCount(k)).toBe(1);
  });
});
