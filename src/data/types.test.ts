import { describe, expect, it } from 'vitest';
import { failedStats, withStats } from '../../test/helpers/testStats';
import { STAT_KEYS, allFailed, availableCount, confirmed, fail, ok, reasonOf, val } from './types';

describe('Stat helpers', () => {
  it('ok/fail/val', () => {
    expect(val(ok(3))).toBe(3);
    expect(val(fail('403'))).toBeUndefined();
  });
  it('confirmed', () => {
    expect(confirmed(ok(0, { days: 7 }))).toBe(true);
    expect(confirmed(ok(0, { days: 6 }))).toBe(false);
    expect(confirmed(ok(3))).toBe(true);
    expect(confirmed(fail('403'))).toBe(false);
  });
});

describe('reasonOf', () => {
  it('maps errors to short codes', () => {
    expect(reasonOf({ status: 403 })).toBe('403');
    expect(reasonOf({ status: 0 })).toBe('deadline');
    expect(reasonOf({ kind: 'truncated' })).toBe('truncated');
    expect(reasonOf(new Error('x'))).toBe('error');
    expect(reasonOf(undefined)).toBe('error');
  });
});

describe('counts', () => {
  it('allFailed and availableCount', () => {
    const f = failedStats();
    expect(allFailed(f)).toBe(true);
    expect(availableCount(f)).toBe(0);
    const s = withStats({ lookups: ok(2), commits: ok(5) });
    expect(allFailed(s)).toBe(false);
    expect(availableCount(s)).toBe(2);
    expect(STAT_KEYS).not.toContain('year');
  });
});
