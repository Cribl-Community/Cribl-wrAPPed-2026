import { describe, expect, it } from 'vitest';
import { DAY, LOAD_DEADLINE_MS } from '../config';
import { loadStats } from './load';
import type { Progress } from './load';
import { allFailed, availableCount, fail, ok, STAT_KEYS } from './types';
import type { WrappedStats } from './types';
import {
  BASE_URL, coverageNdjson, fakeClock, fakeCribl, FIXTURE_NOW, flush, onAll, onLake, onPath, onPrefix,
} from '../../test/helpers/fakeCribl';
import type { Override } from '../../test/helpers/fakeCribl';

const W30 = { days: 30 };

async function load(overrides: Override[] = [], now = FIXTURE_NOW) {
  const clock = fakeClock(now);
  const cribl = fakeCribl(overrides);
  const progress: Progress[] = [];
  const started = clock.now();
  const result = await clock.run(
    loadStats({ fetch: cribl.fetch, baseUrl: BASE_URL, now: clock.now, sleep: clock.sleep }, (p) => progress.push(p)),
  );
  return { result, progress, cribl, clock, elapsed: clock.now() - started };
}

const without = (s: WrappedStats, key: keyof WrappedStats) => {
  const copy: Record<string, unknown> = { ...s };
  delete copy[key];
  return copy;
};

describe('loadStats', () => {
  it('› full fixture load', async () => {
    const { result: s, elapsed } = await load();
    expect(availableCount(s)).toMatchInlineSnapshot(`34`);
    expect(elapsed).toBeLessThan(LOAD_DEADLINE_MS);
    expect(s.year).toBe(2026);

    // licenses-usage.json: 340 rows dated 2026
    expect(s.usage.ok && s.usage.window).toEqual({ days: 340 });
    expect(s.usage.ok && s.usage.value.inBytes).toBe(21_891_357_009);
    expect(s.usage.ok && s.usage.value.outBytes).toBe(13_378_527_912);
    expect(s.usage.ok && s.usage.value.busiestDay).toEqual({ t: 1_784_332_800_000, inBytes: 156_986_024 });

    // master-groups: 2 stream, 8 edge, default_search; stream-ai-groups: group_11
    expect(s.streamGroups).toEqual(ok(2));
    expect(s.edgeFleets).toEqual(ok(8));
    expect(s.streamWorkers).toEqual(ok(2));
    expect(s.edgeNodes).toEqual(ok(2));
    expect(s.searchGroup).toEqual(ok(true));
    expect(s.streamAiGroup).toEqual(ok(true));
    expect(s.insights).toEqual(ok(true));
    expect(s.aiEnabled).toEqual(ok(true));

    // default (group-*) + 10 other config groups (edge-group-*)
    expect(s.pipelines).toEqual(ok(28 + 10 * 10));
    expect(s.routes).toEqual(ok(8 + 10 * 1));
    expect(s.collectors).toEqual(ok(3));
    expect(s.lookups).toEqual(ok(7 + 10 * 3 + 5));
    // group packs (8) + search pack_9 (dispensary)
    expect(s.packs).toEqual(ok({ total: 9, bySource: { dispensary: 4, file: 2, built: 2, preinstalled: 1 } }));
    // syslog:input_10 (enabled, no pipeline) -> output_3 (s3)
    expect(s.hoarder).toEqual(ok(true));
    expect(s.guard).toEqual(ok(false));

    // Counted sources: cribl_http:pack_6.input_28 and syslog:input_10 (+ :tcp) in default; files in group_8/9 have no config
    expect(s.activeSources).toEqual(ok(2, W30));
    expect(s.activeDestinations).toEqual(ok(1, W30));
    expect(s.top).toEqual(ok({
      sources: [{ id: 'cribl_http:pack_6.input_28', bytes: 272_811_048 }, { id: 'syslog:input_10', bytes: 56_647 + 113_204 }],
      destinations: [{ id: 'cribl_lake:pack_6.output_12', bytes: 137_762_502 }],
      recent: false,
    }, W30));
    expect(s.aiSources).toEqual(ok([], W30));

    expect(s.searchesRun).toEqual(ok(2, W30));
    expect(s.appsOpened).toEqual(ok(['ai-observability', 'app_1', 'app_2', 'app_3', 'app_4', 'ai-infrastructure'], W30));
    expect(s.aiUse).toEqual(ok({
      conversations: 2,
      requests: 13 + 1 + 15 + 4,
      tokens: 269_167 + 11_306 + 637_625 + 26_667,
      assistants: ['AI chat', 'Schema recommender', 'Pipeline builder', 'Search query helper'],
    }, W30));
    // one live Lakehouse dataset (dataset_19), d0 = 0
    expect(s.lakehouseSearched).toEqual(ok([], W30));
    // every Detect message says "not enabled"
    expect(s.detect).toEqual(ok(false));

    expect(s.engines).toEqual(ok(0));
    expect(s.dashboards).toEqual(ok(5));
    expect(s.alerts).toEqual(ok(2));
    expect(s.notebooks).toEqual(ok(1));
    expect(s.savedSearches).toEqual(ok(3));
    expect(s.searchDatasets).toEqual(ok(20));
    expect(s.lakeDatasets).toEqual(ok(14));
    expect(s.lakehouses).toEqual(ok(0));
    expect(s.commits).toEqual(ok(2007));
  });

  it('starts the Lake work first and reads datasets once, before the Lakehouse search', async () => {
    const { cribl } = await load();
    const first = cribl.log.slice(0, 6);
    expect(first.every((r) => r.lakeCall === 'start')).toBe(true);
    expect(first.slice(0, 2).map((r) => r.lake)).toEqual(['activity-input', 'activity-output']);
    const ds = cribl.requests.filter((r) => r === 'GET /m/default_search/search/datasets');
    expect(ds).toHaveLength(1);
    const dsAt = cribl.requests.indexOf('GET /m/default_search/search/datasets');
    const lhAt = cribl.log.findIndex((r) => r.lake === 'lakehouse' && r.lakeCall === 'start');
    expect(lhAt).toBeGreaterThan(dsAt);
    expect(cribl.requests).not.toContain('POST /system/metrics/query');
  });

  it('› a 403 on one stat hides only that stat', async () => {
    const full = (await load()).result;
    const { result } = await load([onPath('/m/default_search/search/notebooks', { status: 403 })]);
    expect(result.notebooks).toEqual(fail('403'));
    expect(without(result, 'notebooks')).toEqual(without(full, 'notebooks'));
  });

  it('› 403 on every read', async () => {
    const { result } = await load([onAll(403)]);
    expect(allFailed(result)).toBe(true);
  });

  it('› Lake search failure falls back to recent Top 5 with recent:true and no window', async () => {
    const { result, cribl } = await load([
      onLake('activity-input', 'start', { status: 400, body: { status: 'error' } }),
      onLake('activity-output', 'start', { status: 400, body: { status: 'error' } }),
    ]);
    expect(cribl.requests.filter((r) => r === 'POST /system/metrics/query')).toHaveLength(2);
    expect(result.top).toEqual({
      ok: true,
      value: {
        sources: [{ id: 'cribl_http:pack_6.input_28', bytes: 2_150_457 }, { id: 'syslog:input_10', bytes: 6_126 }],
        destinations: [{ id: 'cribl_lake:pack_6.output_12', bytes: 1_099_828 }],
        recent: true,
      },
    });
    expect(result.activeSources).toEqual(fail('400'));
    expect(result.activeDestinations).toEqual(fail('400'));
    expect(result.aiSources.ok).toBe(false);
  });

  it('after the year ends, no Monitoring fallback: recent data is not the 2026 story', async () => {
    const { result, cribl } = await load([
      onLake('activity-input', 'start', { status: 400, body: { status: 'error' } }),
      onLake('activity-output', 'start', { status: 400, body: { status: 'error' } }),
    ], Date.UTC(2027, 0, 5));
    expect(cribl.requests.filter((r) => r === 'POST /system/metrics/query')).toHaveLength(0);
    expect(result.top.ok).toBe(false);
  });

  it('a failed Lake job on one side keeps Lake Top for the other side', async () => {
    const { result, cribl } = await load([
      onLake('activity-output', 'results', { body: '{"isFinished":true,"job":{"id":"x","status":"failed"}}\n' }),
    ]);
    expect(cribl.requests).not.toContain('POST /system/metrics/query');
    expect(result.top.ok && result.top.value.failedSide).toBe('destinations');
    expect(result.top.ok && result.top.value.destinations).toEqual([]);
    expect(result.top.ok && result.top.value.sources).toHaveLength(2);
    expect(result.top.ok && result.top.window).toEqual(W30);
    expect(result.activeDestinations).toEqual(fail('failed'));
  });

  it('› deadline mid-groups makes summed stats unknown', async () => {
    // 429 with Retry-After 60 keeps these reads retrying (t = 0, 60, 120, then a wait to 180) past the deadline.
    // A retry wait holds its client slot, so only the pipelines reads are slowed: 2 slots, not 14.
    const slow = { status: 429, headers: { 'retry-after': '60' } };
    const { result, elapsed } = await load([onPath('/m/group_2/pipelines', slow), onPath('/m/group_3/pipelines', slow)]);
    expect(elapsed).toBe(LOAD_DEADLINE_MS);
    expect(result.pipelines).toEqual(fail('deadline'));
    expect(result.routes.ok).toBe(false);
    expect(result.lookups.ok).toBe(false);
    // everything that does not need those two groups still arrives
    expect(result.usage.ok).toBe(true);
    expect(result.streamGroups).toEqual(ok(2));
    expect(result.dashboards).toEqual(ok(5));
    expect(result.insights).toEqual(ok(true));
    expect(result.searchesRun).toEqual(ok(2, W30));
    expect(result.appsOpened.ok).toBe(true);
    expect(result.aiUse.ok).toBe(true);
    expect(result.lakehouseSearched.ok).toBe(true);
  });

  it('reads of 2 groups that never resolve time out and free their slots', async () => {
    const { result, elapsed } = await load([
      onPrefix('/m/group_2/', { hang: 'forever' }),
      onPrefix('/m/group_3/', { hang: 'forever' }),
    ]);
    // 14 hung reads, 6 slots, a 30 s timeout each: three waves, then the load finishes before the deadline
    expect(elapsed).toBe(90_000);
    expect(result.pipelines.ok).toBe(false);
    expect(result.routes.ok).toBe(false);
    expect(result.activeSources.ok).toBe(false); // needs the group config maps
    // the Lake polls queued behind the hung reads now run
    for (const k of ['searchesRun', 'appsOpened', 'aiUse', 'lakehouseSearched'] as const) expect(result[k].ok, k).toBe(true);
    expect(result.usage.ok).toBe(true);
    expect(result.dashboards).toEqual(ok(5));
    expect(result.detect).toEqual(ok(false));
  });

  it('a hung group read does not hold back stats that do not need it', async () => {
    const { result, elapsed } = await load([onPrefix('/m/group_2/pipelines', { hang: 'forever' })]);
    expect(elapsed).toBe(30_000);
    expect(result.pipelines.ok).toBe(false);
    expect(result.routes).toEqual(ok(18));
    expect(result.searchesRun).toEqual(ok(2, W30));
    expect(result.dashboards).toEqual(ok(5));
    expect(result.commits).toEqual(ok(2007));
    expect(result.detect).toEqual(ok(false));
  });

  it('a fallback that would start after the deadline leaves no unhandled rejection', async () => {
    const unhandled: unknown[] = [];
    const collect = (e: unknown) => { unhandled.push(e); };
    process.on('unhandledRejection', collect);
    try {
      const { result, elapsed, clock } = await load([
        onLake('activity-input', 'start', { status: 400 }),
        onLake('activity-output', 'start', { status: 400 }),
        // group config settles only when the deadline rejects this retry wait, so the fallback starts after the seal
        onPath('/m/group_2/pipelines', { status: 429, headers: { 'retry-after': '60' } }),
      ]);
      expect(elapsed).toBe(LOAD_DEADLINE_MS);
      expect(result.top).toEqual(fail('deadline'));
      await clock.advance(10 * 60_000);
      await flush();
      await flush();
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', collect);
    }
  });

  it('› nothing changes after the deadline', async () => {
    // usage keeps retrying past the deadline, so its chain (and every progress step after it) settles after the seal
    const { result, progress, clock, elapsed } = await load([
      onPath('/system/licenses/usage', { status: 429, headers: { 'retry-after': '60' } }),
      onPrefix('/m/group_2/', { status: 429, headers: { 'retry-after': '60' } }),
    ]);
    expect(elapsed).toBe(LOAD_DEADLINE_MS);
    expect(result.usage).toEqual(fail('deadline'));
    expect(progress).toEqual([{ step: 'usage', done: [] }]);
    const before = JSON.stringify(result);
    const progressBefore = JSON.stringify(progress);
    await clock.advance(10 * 60_000);
    await flush();
    expect(JSON.stringify(result)).toBe(before);
    expect(JSON.stringify(progress)).toBe(progressBefore);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.pipelines)).toBe(true);
  });

  it('› search-only workspace', async () => {
    const { result } = await load([
      onPath('/master/groups', { body: { items: [{ id: 'default_search', type: 'search', isSearch: true }], count: 1 } }),
      onPath('/products/stream-ai/groups', { body: { items: [], count: 0 } }),
    ]);
    expect(result.streamGroups).toEqual(ok(0));
    expect(result.edgeFleets).toEqual(ok(0));
    expect(result.searchGroup).toEqual(ok(true));
    expect(result.pipelines).toEqual(fail('no stream groups'));
    expect(result.packs).toEqual(fail('no stream groups'));
    expect(result.hoarder).toEqual(fail('no stream groups'));
    expect(result.searchesRun).toEqual(ok(2, W30));
  });

  it('a failed groups read fails the group stats with its own reason', async () => {
    const { result } = await load([onPath('/master/groups', { status: 403 })]);
    expect(result.streamGroups).toEqual(fail('403'));
    expect(result.pipelines).toEqual(fail('403'));
    expect(result.packs).toEqual(fail('403'));
    expect(result.hoarder).toEqual(fail('403'));
    expect(result.activeSources.ok).toBe(false);
  });

  it('› coverage under 1 day fails windowed stats', async () => {
    const recent = coverageNdjson(FIXTURE_NOW - 0.3 * DAY);
    const { result } = await load([
      onLake('coverage-metrics', 'results', { body: recent }),
      onLake('coverage-logs', 'results', { body: recent }),
    ]);
    for (const k of ['activeSources', 'activeDestinations', 'aiSources', 'searchesRun', 'appsOpened', 'aiUse', 'lakehouseSearched'] as const) {
      expect(result[k], k).toEqual(fail('no coverage'));
    }
    // Top has no Lake window to use, so it falls back to Monitoring
    expect(result.top.ok && result.top.value.recent).toBe(true);
    expect(result.detect).toEqual(ok(false));
  });

  it('a date outside 2026 fails every windowed stat without searching', async () => {
    const { result, cribl } = await load([], Date.UTC(2026, 0, 1));
    expect(cribl.log.some((r) => r.lakeCall === 'start')).toBe(false);
    expect(result.searchesRun.ok).toBe(false);
    expect(result.activeSources.ok).toBe(false);
    expect(result.dashboards).toEqual(ok(5));
  });

  it('› AI settings reply without a boolean disabled fails aiEnabled', async () => {
    expect((await load([onPath('/ai/settings/disabled', { body: { disabled: 'false' } })])).result.aiEnabled.ok).toBe(false);
    expect((await load([onPath('/ai/settings/disabled', { body: {} })])).result.aiEnabled.ok).toBe(false);
    expect((await load([onPath('/ai/settings/disabled', { body: { disabled: true } })])).result.aiEnabled).toEqual(ok(false));
  });

  it('insights reply without a boolean enabled fails insights', async () => {
    const { result } = await load([onPath('/system/settings/insights', { body: { items: [{ insights: {} }] } })]);
    expect(result.insights.ok).toBe(false);
  });

  it('› progress steps arrive in order', async () => {
    const { progress } = await load();
    expect(progress).toEqual([
      { step: 'usage', done: [] },
      { step: 'footprint', done: ['usage'], detail: '21.9 GB found so far' },
      { step: 'config', done: ['usage', 'footprint'], detail: '11 worker groups and fleets' },
      // inputs: default 17 + 8 packs x 2 + 10 x 12; outputs: 12 + 8 x 3 + 10 x 2
      { step: 'activity', done: ['usage', 'footprint', 'config'], detail: '153 sources and 56 destinations to check' },
      { step: 'search', done: ['usage', 'footprint', 'config', 'activity'] },
      { step: 'products', done: ['usage', 'footprint', 'config', 'activity', 'search'] },
    ]);
  });

  it('› short Lake coverage sets window.days', async () => {
    const { result } = await load([onLake('coverage-logs', 'results', { body: coverageNdjson(FIXTURE_NOW - 12 * DAY) })]);
    expect(result.searchesRun.ok && result.searchesRun.window?.days).toBe(12);
    expect(result.appsOpened.ok && result.appsOpened.window?.days).toBe(12);
    // cribl_metrics coverage is separate
    expect(result.activeSources.ok && result.activeSources.window?.days).toBe(30);
  });

  it('never throws and fills every stat', async () => {
    const { result } = await load([onAll(500)]);
    for (const k of STAT_KEYS) expect(result[k], k).toHaveProperty('ok');
  });
});
