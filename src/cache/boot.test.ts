import { beforeEach, describe, expect, it } from 'vitest';
import { __resetBootOnce, boot, bootOnce } from './boot';
import type { BootDeps, BootState } from './boot';
import { CACHE_KEY, LOCK_KEY, parseLock, parseRecord, serialize } from './record';
import type { CacheRecord } from './record';
import { DAY, LOAD_DEADLINE_MS, LOCK_MS, STATS_VERSION, YEAR_END } from '../config';
import type { LoadDeps, Progress } from '../data/load';
import { availableCount, fail, ok, STAT_KEYS } from '../data/types';
import type { Usage, WrappedStats } from '../data/types';
import { BASE_URL, fakeClock, fakeCribl, FIXTURE_NOW, onAll, onPath } from '../../test/helpers/fakeCribl';
import type { FakeClock, Override } from '../../test/helpers/fakeCribl';
import { fakeKv } from '../../test/helpers/fakeKv';
import type { FakeKv } from '../../test/helpers/fakeKv';
import { withStats } from '../../test/helpers/testStats';

const NOW = FIXTURE_NOW;
const usage: Usage = { inBytes: 100, outBytes: 50, firstDay: 0, busiestDay: { t: 0, inBytes: 0 }, weeks: [] };
/** 7 slides, 6 stats. */
const healthy = (): WrappedStats => withStats({
  usage: ok(usage), streamGroups: ok(2), pipelines: ok(5), dashboards: ok(1), insights: ok(true),
  aiUse: ok({ conversations: 2, requests: 1, tokens: 1, assistants: [] }, { days: 30 }),
});
/** 5 slides, 3 stats: publishable on its own, but worse than healthy(). */
const worse = (): WrappedStats => withStats({ usage: ok(usage), streamGroups: ok(2), pipelines: ok(5) });
const rec = (computedAt: number, stats = healthy()): CacheRecord => ({ version: STATS_VERSION, year: 2026, computedAt, stats });

/** An injected load: reports one progress step, takes `ms` of fake time, returns `stats`. */
function fakeLoad(stats: WrappedStats, ms = 1000) {
  const calls: number[] = [];
  const load = async (d: LoadDeps, onProgress?: (p: Progress) => void): Promise<WrappedStats> => {
    calls.push(d.now());
    onProgress?.({ step: 'usage', done: [] });
    await d.sleep(ms);
    return stats;
  };
  return { load, calls };
}

interface Run { states: BootState[]; at: number[]; on: (s: BootState) => void }

function setup(o: { now?: number; cribl?: Override[]; clock?: FakeClock; kv?: FakeKv } = {}) {
  const clock = o.clock ?? fakeClock(o.now ?? NOW);
  const cribl = fakeCribl(o.cribl ?? []);
  const kv = o.kv ?? fakeKv(cribl.fetch);
  const run = (): Run => {
    const states: BootState[] = [];
    const at: number[] = [];
    return {
      states, at, on: (s) => {
        states.push(s);
        at.push(clock.now());
        kv.log.push(`emit:${s.phase}`);
      },
    };
  };
  const deps = (load?: BootDeps['load']): BootDeps =>
    ({ fetch: kv.fetch, baseUrl: BASE_URL, now: clock.now, sleep: clock.sleep, ...(load ? { load } : {}) });
  const noDeletes = () => {
    expect(kv.log.filter((l) => l.startsWith('DELETE'))).toEqual([]);
    expect(cribl.requests.filter((r) => r.startsWith('DELETE'))).toEqual([]);
    expect(kv.log.filter((l) => l.startsWith('PUT') && l !== `PUT ${CACHE_KEY}` && l !== `PUT ${LOCK_KEY}`)).toEqual([]);
  };
  return { clock, cribl, kv, run, deps, noDeletes };
}

const last = (r: Run) => r.states[r.states.length - 1];
const stored = (kv: FakeKv) => parseRecord(kv.store.get(CACHE_KEY));

describe('boot', () => {
  it('› failed KV read treated as no cache', async () => {
    const t = setup();
    t.kv.store.set(CACHE_KEY, serialize(rec(NOW - 1000, worse())));
    t.kv.fail.get.set(CACHE_KEY, 500);
    const { load, calls } = fakeLoad(healthy());
    const r = t.run();
    await t.clock.run(boot(t.deps(load), r.on));
    expect(r.states[0].phase).toBe('loading');
    expect(last(r)).toEqual({ phase: 'ready', stats: healthy() });
    expect(calls).toHaveLength(1);
    t.noDeletes();
  });

  it('a slow KV read shows the loading screen after about 1 s, never a blank one', async () => {
    const t = setup();
    t.kv.store.set(CACHE_KEY, serialize(rec(NOW - 1000)));
    const asked: string[] = [];
    // Each KV read takes 3 s of fake time; both are asked for at once.
    const slowFetch: typeof fetch = async (input, init) => {
      asked.push(`${init?.method ?? 'GET'} ${String(input).split('/kvstore/')[1]} @${t.clock.now() - NOW}`);
      if ((init?.method ?? 'GET') === 'GET') await t.clock.sleep(3000);
      return t.kv.fetch(input, init);
    };
    const r = t.run();
    await t.clock.run(boot({ ...t.deps(fakeLoad(worse()).load), fetch: slowFetch }, r.on));
    expect(asked.slice(0, 2).sort()).toEqual([`GET ${CACHE_KEY} @0`, `GET ${LOCK_KEY} @0`].sort());
    expect(r.states).toEqual([{ phase: 'loading', slow: false }, { phase: 'ready', stats: healthy() }]);
    expect(r.at).toEqual([NOW + 1000, NOW + 3000]);
  });

  it('fresh cache shows with no load and no write', async () => {
    const t = setup();
    t.kv.store.set(CACHE_KEY, serialize(rec(NOW - 1000)));
    const { load, calls } = fakeLoad(worse());
    const r = t.run();
    await t.clock.run(boot(t.deps(load), r.on));
    expect(r.states).toEqual([{ phase: 'ready', stats: healthy() }]);
    expect(calls).toHaveLength(0);
    expect(t.kv.log.filter((l) => l.startsWith('PUT'))).toEqual([]);
  });

  it('› stale cache: screen does not change mid-visit', async () => {
    const t = setup();
    t.kv.store.set(CACHE_KEY, serialize(rec(NOW - 3 * DAY, worse())));
    const { load, calls } = fakeLoad(healthy(), 30_000);
    const r = t.run();
    await t.clock.run(boot(t.deps(load), r.on));
    expect(r.states).toEqual([{ phase: 'ready', stats: worse(), staleDays: 3 }]);
    expect(calls).toHaveLength(1);
    const ready = t.kv.log.indexOf('emit:ready');
    const lockPut = t.kv.log.indexOf(`PUT ${LOCK_KEY}`);
    const recordPut = t.kv.log.indexOf(`PUT ${CACHE_KEY}`);
    expect(ready).toBeGreaterThanOrEqual(0);
    expect(lockPut).toBeGreaterThan(ready);
    expect(recordPut).toBeGreaterThan(ready);
    // re-read right before the write
    expect(t.kv.log[recordPut - 1]).toBe(`GET ${CACHE_KEY}`);
    expect(stored(t.kv)).toEqual({ version: STATS_VERSION, year: 2026, computedAt: NOW + 30_000, stats: healthy() });
    expect(parseLock(t.kv.store.get(LOCK_KEY))).toEqual({ startedAt: NOW, finishedAt: NOW + 30_000 });
    t.noDeletes();
  });

  it('› all reads failing never saves', async () => {
    const t = setup({ cribl: [onAll(500)] });
    const r = t.run();
    await t.clock.run(boot(t.deps(), r.on));
    const end = last(r);
    expect(end.phase).toBe('ready');
    expect(end.phase === 'ready' && availableCount(end.stats)).toBe(0);
    expect(t.kv.log).not.toContain(`PUT ${CACHE_KEY}`);
    expect(t.kv.store.has(CACHE_KEY)).toBe(false);
    // the lock is still released, so a waiting visitor can compute
    expect(parseLock(t.kv.store.get(LOCK_KEY))?.finishedAt).toBeDefined();
    t.noDeletes();
  });

  it('› two concurrent refreshes keep the healthier record', async () => {
    const clock = fakeClock(NOW);
    const kv = fakeKv(fakeCribl().fetch);
    const a = setup({ clock, kv });
    const b = setup({ clock, kv });
    const la = fakeLoad(healthy(), 10_000);
    const lb = fakeLoad(worse(), 20_000);
    const ra = a.run();
    const rb = b.run();
    // both start before anything settles, so both see an idle lock and no record
    const both = Promise.all([boot(a.deps(la.load), ra.on), boot(b.deps(lb.load), rb.on)]);
    await clock.run(both);
    expect(la.calls).toEqual([NOW]);
    expect(lb.calls).toEqual([NOW]);
    expect(last(ra)).toEqual({ phase: 'ready', stats: healthy() });
    expect(last(rb)).toEqual({ phase: 'ready', stats: worse() });
    expect(kv.log.filter((l) => l === `PUT ${CACHE_KEY}`)).toHaveLength(1);
    expect(stored(kv)).toEqual(rec(NOW + 10_000, healthy()));
    a.noDeletes();
  });

  it('› refresh that crosses the year boundary does not save', async () => {
    const start = Date.UTC(2026, 11, 31, 23, 59);
    const t = setup({ now: start });
    t.kv.store.set(CACHE_KEY, serialize(rec(start - 3 * DAY, worse())));
    const { load, calls } = fakeLoad(healthy(), 120_000);
    const r = t.run();
    await t.clock.run(boot(t.deps(load), r.on));
    expect(calls).toEqual([start]);
    expect(t.clock.now()).toBeGreaterThanOrEqual(YEAR_END);
    expect(r.states).toEqual([{ phase: 'ready', stats: worse(), staleDays: 3 }]);
    expect(t.kv.log).not.toContain(`PUT ${CACHE_KEY}`);
    expect(stored(t.kv)?.stats).toEqual(worse());
    t.noDeletes();
  });

  it('› wait path shows a record as soon as it appears', async () => {
    const t = setup();
    t.kv.store.set(LOCK_KEY, JSON.stringify({ startedAt: NOW - 10_000 }));
    const { load, calls } = fakeLoad(worse());
    const r = t.run();
    const p = boot(t.deps(load), r.on);
    await t.clock.advance(5_000);
    expect(r.states).toEqual([{ phase: 'loading', slow: false, waiting: true }]);
    t.kv.store.set(CACHE_KEY, serialize(rec(NOW + 3_000)));
    await t.clock.advance(5_000);
    expect(last(r)).toEqual({ phase: 'ready', stats: healthy() });
    expect(r.at[r.at.length - 1]).toBe(NOW + 10_000);
    await t.clock.run(p);
    expect(calls).toHaveLength(0);
    expect(t.kv.log.filter((l) => l.startsWith('PUT'))).toEqual([]);
    t.noDeletes();
  });

  it('› and computes once the lock expires', async () => {
    const t = setup();
    // active at 0 s and 5 s, expired by 10 s
    t.kv.store.set(LOCK_KEY, JSON.stringify({ startedAt: NOW - LOCK_MS + 7_000 }));
    const { load, calls } = fakeLoad(healthy());
    const r = t.run();
    await t.clock.run(boot(t.deps(load), r.on));
    expect(calls).toEqual([NOW + 10_000]);
    // waiting while the lock held, then the checklist takes over with no waiting flag
    const loadingStates = r.states.filter((s) => s.phase === 'loading');
    expect(loadingStates[0]).toEqual({ phase: 'loading', slow: false, waiting: true });
    expect(loadingStates.some((s) => s.waiting === true)).toBe(true);
    expect(loadingStates.at(-1)).not.toHaveProperty('waiting');
    expect(t.kv.log.filter((l) => l === `GET ${LOCK_KEY}`)).toHaveLength(3);
    expect(t.kv.log.filter((l) => l === `GET ${CACHE_KEY}`).length).toBeGreaterThanOrEqual(3);
    expect(last(r)).toEqual({ phase: 'ready', stats: healthy() });
    expect(stored(t.kv)?.stats).toEqual(healthy());
    t.noDeletes();
  });

  it('› saves after a load that hit the deadline', async () => {
    // Retry-After 60 keeps insights retrying (t = 0, 60, 120, then a wait to 180) past the load deadline.
    const t = setup({ cribl: [onPath('/system/settings/insights', { status: 429, headers: { 'retry-after': '60' } })] });
    const r = t.run();
    await t.clock.run(boot(t.deps(), r.on));
    expect(t.kv.log.indexOf(`PUT ${CACHE_KEY}`)).toBeGreaterThan(t.kv.log.indexOf('emit:ready'));
    expect(t.clock.now()).toBeGreaterThanOrEqual(NOW + LOAD_DEADLINE_MS);
    const end = last(r);
    expect(end.phase === 'ready' && end.stats.insights).toEqual({ ok: false, reason: 'deadline' });
    expect(t.kv.log).toContain(`PUT ${CACHE_KEY}`);
    expect(stored(t.kv)?.stats.insights).toEqual({ ok: false, reason: 'deadline' });
    t.noDeletes();
  });

  it('› slow note after 20s', async () => {
    const t = setup();
    const { load } = fakeLoad(healthy(), 25_000);
    const r = t.run();
    await t.clock.run(boot(t.deps(load), r.on));
    const firstSlow = r.states.findIndex((s) => s.phase === 'loading' && s.slow);
    expect(firstSlow).toBeGreaterThan(0);
    expect(r.at[firstSlow]).toBe(NOW + 20_000);
    expect(r.states.slice(0, firstSlow).every((s) => s.phase === 'loading' && !s.slow)).toBe(true);
    expect(r.states).toContainEqual({ phase: 'loading', progress: { step: 'usage', done: [] }, slow: false });
    expect(r.states[firstSlow]).toEqual({ phase: 'loading', progress: { step: 'usage', done: [] }, slow: true });
    expect(last(r)).toEqual({ phase: 'ready', stats: healthy() });

    const quick = setup();
    const q = quick.run();
    await quick.clock.run(boot(quick.deps(fakeLoad(healthy(), 15_000).load), q.on));
    expect(q.states.some((s) => s.phase === 'loading' && s.slow)).toBe(false);
  });

  it('KV write errors are swallowed', async () => {
    const t = setup();
    t.kv.fail.put.set(CACHE_KEY, 500);
    t.kv.fail.put.set(LOCK_KEY, 500);
    const r = t.run();
    await t.clock.run(boot(t.deps(fakeLoad(healthy()).load), r.on));
    expect(last(r)).toEqual({ phase: 'ready', stats: healthy() });
  });

  it('a compute whose load throws shows every stat failed, saves nothing and releases the lock', async () => {
    const t = setup();
    const load = async (d: LoadDeps): Promise<WrappedStats> => {
      await d.sleep(1000);
      throw new Error('boom');
    };
    const r = t.run();
    await expect(t.clock.run(boot(t.deps(load), r.on))).resolves.toBeUndefined();
    const end = last(r);
    expect(end.phase).toBe('ready');
    if (end.phase === 'ready') {
      expect(availableCount(end.stats)).toBe(0);
      for (const k of STAT_KEYS) expect(end.stats[k]).toEqual(fail('error'));
      expect(end.stats.year).toBe(2026);
    }
    expect(r.states.filter((s) => s.phase === 'ready')).toHaveLength(1);
    expect(t.kv.log).not.toContain(`PUT ${CACHE_KEY}`);
    expect(t.kv.log.filter((l) => l === `PUT ${LOCK_KEY}`)).toHaveLength(2);
    expect(parseLock(t.kv.store.get(LOCK_KEY))).toEqual({ startedAt: NOW, finishedAt: NOW + 1000 });
    t.noDeletes();
  });

  it('a background refresh whose load throws changes nothing and resolves', async () => {
    const t = setup();
    t.kv.store.set(CACHE_KEY, serialize(rec(NOW - 3 * DAY, worse())));
    const before = t.kv.store.get(CACHE_KEY);
    const load = async (): Promise<WrappedStats> => { throw new Error('boom'); };
    const r = t.run();
    await expect(t.clock.run(boot(t.deps(load), r.on))).resolves.toBeUndefined();
    expect(r.states).toEqual([{ phase: 'ready', stats: worse(), staleDays: 3 }]);
    expect(t.kv.store.get(CACHE_KEY)).toBe(before);
    expect(t.kv.log).not.toContain(`PUT ${CACHE_KEY}`);
    expect(parseLock(t.kv.store.get(LOCK_KEY))).toEqual({ startedAt: NOW, finishedAt: NOW });
    t.noDeletes();
  });

  it('a wait or fresh show that never locked writes no lock', async () => {
    const t = setup();
    t.kv.store.set(CACHE_KEY, serialize(rec(NOW - 1000)));
    const r = t.run();
    await t.clock.run(boot(t.deps(async () => { throw new Error('unused'); }), r.on));
    expect(t.kv.log.filter((l) => l.startsWith('PUT'))).toEqual([]);
  });

  it('a failed re-read before the save skips the write', async () => {
    const t = setup();
    t.kv.store.set(CACHE_KEY, serialize(rec(NOW - 3 * DAY)));
    const { load } = fakeLoad(worse(), 1000);
    const wrapped = async (d: LoadDeps, onProgress?: (p: Progress) => void) => {
      const s = await load(d, onProgress);
      t.kv.fail.get.set(CACHE_KEY, 500);
      return s;
    };
    const r = t.run();
    await t.clock.run(boot(t.deps(wrapped), r.on));
    expect(t.kv.log).not.toContain(`PUT ${CACHE_KEY}`);
    expect(r.states).toEqual([{ phase: 'ready', stats: healthy(), staleDays: 3 }]);
  });
});

describe('bootOnce', () => {
  beforeEach(() => __resetBootOnce());

  it('› runs one load under double mount', async () => {
    const t = setup();
    const { load, calls } = fakeLoad(healthy(), 1000);
    const first = t.run();
    const second = t.run();
    bootOnce(t.deps(load), first.on);
    bootOnce(t.deps(load), second.on);
    await t.clock.advance(60_000);
    expect(calls).toHaveLength(1);
    expect(last(second)).toEqual({ phase: 'ready', stats: healthy() });
    expect(first.states.some((s) => s.phase === 'ready')).toBe(false);
    // a remount after ready gets the latest state at once
    const third = t.run();
    bootOnce(t.deps(load), third.on);
    expect(third.states).toEqual([{ phase: 'ready', stats: healthy() }]);
    expect(calls).toHaveLength(1);
  });

  it('a throwing load leaves no unhandled rejection', async () => {
    const t = setup();
    const r = t.run();
    bootOnce(t.deps(async () => { throw new Error('boom'); }), r.on);
    await t.clock.advance(60_000);
    expect(last(r).phase).toBe('ready');
  });
});
