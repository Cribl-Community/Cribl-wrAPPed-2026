import { describe, expect, it } from 'vitest';
import { frozen, lockActive, planBoot, shouldPublish, staleDays } from './policy';
import type { CacheRecord } from './record';
import { DAY, FRESH_MS, LOCK_MS, STATS_VERSION, YEAR_END, YEAR_START } from '../config';
import { activityRange } from '../data/lake';
import { availableCount, ok } from '../data/types';
import type { Usage, WrappedStats } from '../data/types';
import { visibleStatSlides } from '../rules/availability';
import { withStats } from '../../test/helpers/testStats';

const NOW = Date.UTC(2026, 11, 6, 12);
const usage: Usage = { inBytes: 100, outBytes: 50, firstDay: 0, busiestDay: { t: 0, inBytes: 0 }, weeks: [] };
/** 7 slides, 6 stats. */
const healthy = (): WrappedStats => withStats({
  usage: ok(usage), streamGroups: ok(2), pipelines: ok(5), dashboards: ok(1), insights: ok(true),
  aiUse: ok({ conversations: 2, requests: 1, tokens: 1, assistants: [] }, { days: 30 }),
});
/** 5 slides, 3 stats. */
const worse = (): WrappedStats => withStats({ usage: ok(usage), streamGroups: ok(2), pipelines: ok(5) });
/** 2 slides. */
const tooFew = (): WrappedStats => withStats({ usage: ok(usage) });
const rec = (computedAt: number, stats = healthy()): CacheRecord => ({ version: STATS_VERSION, year: 2026, computedAt, stats });

describe('fixtures', () => {
  it('slide and stat counts', () => {
    expect([visibleStatSlides(healthy()).length, availableCount(healthy())]).toEqual([7, 6]);
    expect([visibleStatSlides(worse()).length, availableCount(worse())]).toEqual([5, 3]);
    expect(visibleStatSlides(tooFew()).length).toBe(2);
  });
});

describe('frozen', () => {
  it('from YEAR_END on', () => {
    expect(frozen(YEAR_END - 1)).toBe(false);
    expect(frozen(YEAR_END)).toBe(true);
  });
});

describe('lockActive', () => {
  it('unfinished and under 4 minutes old', () => {
    expect(lockActive(undefined, NOW)).toBe(false);
    expect(lockActive({ startedAt: NOW - LOCK_MS + 1 }, NOW)).toBe(true);
    expect(lockActive({ startedAt: NOW - LOCK_MS }, NOW)).toBe(false);
    expect(lockActive({ startedAt: NOW - 1000, finishedAt: NOW - 10 }, NOW)).toBe(false);
  });

  it('a lock started more than a minute in the future (clock skew) is no lock', () => {
    expect(lockActive({ startedAt: NOW + 60_000 }, NOW)).toBe(true);
    expect(lockActive({ startedAt: NOW + 60_001 }, NOW)).toBe(false);
    expect(lockActive({ startedAt: NOW + 3 * 3600_000 }, NOW)).toBe(false);
  });
});

describe('planBoot', () => {
  it('› fresh under 24h shows without refresh', () => {
    const record = rec(NOW - FRESH_MS + 1);
    expect(planBoot({ record, now: NOW })).toEqual({ kind: 'show', record, refresh: false });
  });
  it('› stale shows and refreshes', () => {
    const record = rec(NOW - FRESH_MS);
    expect(planBoot({ record, now: NOW })).toEqual({ kind: 'show', record, refresh: true });
    expect(planBoot({ record, lock: { startedAt: NOW - 5000, finishedAt: NOW - 1000 }, now: NOW }))
      .toEqual({ kind: 'show', record, refresh: true });
  });
  it('› missing computes and saves', () => {
    expect(planBoot({ now: NOW })).toEqual({ kind: 'compute', save: true });
    expect(planBoot({ lock: { startedAt: NOW - LOCK_MS }, now: NOW })).toEqual({ kind: 'compute', save: true });
  });
  it('› refresh in progress under 4 min not duplicated', () => {
    const lock = { startedAt: NOW - LOCK_MS + 1000 };
    const record = rec(NOW - 3 * DAY);
    expect(planBoot({ record, lock, now: NOW })).toEqual({ kind: 'show', record, refresh: false });
    expect(planBoot({ lock, now: NOW })).toEqual({ kind: 'wait' });
  });
  it('› after Dec 31 2026 nothing refreshed or saved', () => {
    const record = rec(YEAR_END - 3 * DAY);
    expect(planBoot({ record, now: YEAR_END })).toEqual({ kind: 'show', record, refresh: false });
    expect(planBoot({ record, now: YEAR_END + 40 * DAY })).toEqual({ kind: 'show', record, refresh: false });
    expect(planBoot({ now: YEAR_END })).toEqual({ kind: 'compute', save: false });
    expect(planBoot({ lock: { startedAt: YEAR_END - 1000 }, now: YEAR_END })).toEqual({ kind: 'compute', save: false });
  });
});

describe('shouldPublish', () => {
  it('publishes a healthy result with no cache', () => {
    expect(shouldPublish(healthy(), undefined, NOW)).toBe(true);
  });
  it('› worse result never replaces a healthier cache under 2 days old', () => {
    expect(shouldPublish(worse(), rec(NOW - 2 * DAY), NOW)).toBe(false);
    expect(shouldPublish(worse(), rec(NOW - 1000), NOW)).toBe(false);
    expect(shouldPublish(healthy(), rec(NOW - 1000), NOW)).toBe(true); // equal count is fine
    expect(shouldPublish(healthy(), rec(NOW - 1000, worse()), NOW)).toBe(true);
  });
  it('› allowed when the cache is over 2 days old', () => {
    expect(shouldPublish(worse(), rec(NOW - 2 * DAY - 1), NOW)).toBe(true);
  });
  it('› needs 3 stat slides', () => {
    expect(shouldPublish(tooFew(), undefined, NOW)).toBe(false);
    expect(shouldPublish(tooFew(), rec(NOW - 10 * DAY, tooFew()), NOW)).toBe(false);
  });
  it('› never after freeze', () => {
    expect(shouldPublish(healthy(), undefined, YEAR_END)).toBe(false);
    expect(shouldPublish(healthy(), rec(YEAR_END - 10 * DAY), YEAR_END + 1)).toBe(false);
  });
  it('no windowed stat can come from a range ending after YEAR_END', () => {
    for (const now of [YEAR_START + DAY, NOW, YEAR_END - 1, YEAR_END, YEAR_END + 1, YEAR_END + 400 * DAY]) {
      const r = activityRange(now);
      if (r) expect(r.latest).toBeLessThanOrEqual(YEAR_END);
    }
  });
});

describe('staleDays', () => {
  it('whole days only once older than 2 days', () => {
    expect(staleDays(rec(NOW - 2 * DAY), NOW)).toBeUndefined();
    expect(staleDays(rec(NOW - 2 * DAY - 1), NOW)).toBe(2);
    expect(staleDays(rec(NOW - 5.5 * DAY), NOW)).toBe(5);
  });
});
