import { describe, expect, it } from 'vitest';
import { CACHE_KEY, LOCK_KEY, parseLock, parseRecord, serialize } from './record';
import type { CacheRecord } from './record';
import { STATS_VERSION } from '../config';
import { loadStats } from '../data/load';
import { fail, ok } from '../data/types';
import { availableCount } from '../data/types';
import type { WrappedStats } from '../data/types';
import { BASE_URL, fakeClock, fakeCribl, onAll } from '../../test/helpers/fakeCribl';
import { failedStats, withStats } from '../../test/helpers/testStats';

const stats = (): WrappedStats => withStats({ streamGroups: ok(2), pipelines: ok(5, { days: 30 }) });
const rec = (patch: Partial<CacheRecord> = {}): CacheRecord =>
  ({ version: STATS_VERSION, year: 2026, computedAt: 1_790_000_000_000, stats: stats(), ...patch });

describe('record', () => {
  it('keys', () => {
    expect(CACHE_KEY).toBe('stats/v2');
    expect(LOCK_KEY).toBe('stats/refreshing');
  });
  it('› round-trip keeps version, year, computedAt', () => {
    const r = rec();
    const back = parseRecord(serialize(r));
    expect(back).toEqual(r);
    expect(back?.version).toBe(STATS_VERSION);
    expect(back?.year).toBe(2026);
    expect(back?.computedAt).toBe(1_790_000_000_000);
  });

  it('› contains no workspace or org name', async () => {
    const host = 'https://main-acme1234.cribl.cloud/api/v1';
    const run = async (all500: boolean) => {
      const clock = fakeClock();
      const cribl = fakeCribl(all500 ? [onAll(500)] : []);
      // The fake only answers on BASE_URL: map the workspace URL onto it so the load is real.
      const f = ((input: RequestInfo | URL, init?: RequestInit) =>
        cribl.fetch(String(input).replace(host, BASE_URL), init)) as typeof fetch;
      const s = await clock.run(loadStats({ fetch: f, baseUrl: host, now: clock.now, sleep: clock.sleep }));
      return { s, text: serialize({ version: STATS_VERSION, year: 2026, computedAt: clock.now(), stats: s }) };
    };
    const full = await run(false);
    const failed = await run(true);
    expect(availableCount(full.s)).toBe(34); // a real full load, not a vacuous all-failed one
    expect(availableCount(failed.s)).toBe(0);
    for (const { text } of [full, failed]) {
      for (const bad of ['main-', 'acme1234', 'cribl.cloud', '@', '://']) expect(text).not.toContain(bad);
      // 'http' as in the brief, except inside the Cribl input type 'cribl_http:' (an input id, not a URL)
      expect(text.replaceAll('cribl_http:', '')).not.toContain('http');
    }
  });
});

describe('parseRecord', () => {
  it('› rejects bad JSON, wrong version, wrong year, missing stats, a stat that isn\'t a valid Stat', () => {
    expect(parseRecord(undefined)).toBeUndefined();
    expect(parseRecord('')).toBeUndefined();
    expect(parseRecord('{not json')).toBeUndefined();
    expect(parseRecord('null')).toBeUndefined();
    expect(parseRecord(serialize(rec({ version: (STATS_VERSION + 1) as typeof STATS_VERSION })))).toBeUndefined();
    expect(parseRecord(serialize(rec({ year: 2025 as unknown as 2026 })))).toBeUndefined();
    expect(parseRecord(JSON.stringify({ ...rec(), computedAt: 'x' }))).toBeUndefined();
    expect(parseRecord(JSON.stringify({ ...rec(), stats: undefined }))).toBeUndefined();
    const missing: Record<string, unknown> = { ...stats() };
    delete missing.pipelines;
    expect(parseRecord(JSON.stringify({ ...rec(), stats: missing }))).toBeUndefined();
    for (const bad of [null, 3, {}, { ok: true }, { ok: false }, { ok: false, reason: 3 }, { ok: 'yes', value: 1 }, { ok: true, value: 1, window: { days: 'x' } }]) {
      expect(parseRecord(JSON.stringify({ ...rec(), stats: { ...stats(), routes: bad } }))).toBeUndefined();
    }
    // a failed stat is still a valid Stat
    expect(parseRecord(serialize(rec({ stats: failedStats() })))).toBeDefined();
    expect(parseRecord(serialize(rec({ stats: withStats({ routes: fail('403') }) })))).toBeDefined();
  });
});

describe('parseLock', () => {
  it('reads startedAt and an optional finishedAt; anything else is undefined', () => {
    expect(parseLock(JSON.stringify({ startedAt: 5 }))).toEqual({ startedAt: 5 });
    expect(parseLock(JSON.stringify({ startedAt: 5, finishedAt: 9 }))).toEqual({ startedAt: 5, finishedAt: 9 });
    expect(parseLock(undefined)).toBeUndefined();
    expect(parseLock('nope')).toBeUndefined();
    expect(parseLock(JSON.stringify({ startedAt: 'x' }))).toBeUndefined();
    expect(parseLock(JSON.stringify({ startedAt: 5, finishedAt: 'x' }))).toBeUndefined();
  });
});
