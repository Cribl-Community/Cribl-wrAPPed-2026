import { DAY, LOAD_DEADLINE_MS, YEAR_END } from '../config';
import { createClient, items, ShapeError } from './client';
import type { ApiClient } from './client';
import { aiSourcesFrom, classifyActivity, topFromMetrics } from './activity';
import { configGroups, readFootprint } from './footprint';
import type { Footprint } from './footprint';
import { formatBytes } from './format';
import { readGroupConfig } from './groupConfig';
import type { GroupConfig } from './groupConfig';
import { activityRange, coverageDays, runSearch } from './lake';
import type { Range, SearchOpts } from './lake';
import { parseAiUse, parseApps, parseDetect, parseLakehouseSearched, parseSearches } from './logs';
import * as Q from './queries';
import { lakehouseIdsOf, mergePacks, readDatasets, readSearchConfig } from './searchConfig';
import type { SearchConfig } from './searchConfig';
import { computeUsage } from './usage';
import { fail, ok, reasonOf, STAT_KEYS } from './types';
import type { Coverage, Stat, TopItem, WrappedStats } from './types';

export type StepId = 'usage' | 'footprint' | 'config' | 'activity' | 'search' | 'products';
export interface Progress { step: StepId; done: StepId[]; detail?: string }
export interface LoadDeps { fetch: typeof fetch; baseUrl: string; now: () => number; sleep: (ms: number) => Promise<void> }

type Row = Record<string, unknown>;
type Stats = Omit<WrappedStats, 'year'>;
type Kind = 'input' | 'output';
type Cfg = GroupConfig['inputs'];

const MAX_WINDOW_DAYS = 30;
const USAGE = '/system/licenses/usage';
const INSIGHTS = '/system/settings/insights';
const AI_SETTINGS = '/ai/settings/disabled';
const METRICS = '/system/metrics/query';

/** A thrown value as a reason; a 2xx reply in the wrong shape is 'shape'. */
const why = (e: unknown): string => (e instanceof ShapeError ? 'shape' : reasonOf(e));

/** Never rejects: the outcome as a Stat. */
const settle = <T>(p: Promise<T>): Promise<Stat<T>> => p.then((v) => ok(v), (e: unknown) => fail(why(e)));

/** Never rejects: a function that builds a Stat, with any throw as a failed Stat. */
const attempt = <T>(f: () => Promise<Stat<T>>): Promise<Stat<T>> => f().catch((e: unknown) => fail(why(e)));

/** A dataset's coverage as a window: capped at 30, and under 1 day is no coverage. */
const windowOf = (days: Stat<number>): Stat<Coverage> => {
  if (!days.ok) return days;
  if (days.value < 1) return fail('no coverage');
  return ok({ days: Math.min(MAX_WINDOW_DAYS, days.value) });
};

/** Runs a windowed parser only when both the window and the rows are known. */
const windowed = <T>(w: Stat<Coverage>, rows: Stat<Row[]>, f: (rows: Row[], w: Coverage) => Stat<T>): Stat<T> => {
  if (!w.ok) return w;
  if (!rows.ok) return rows;
  return f(rows.value, w.value);
};

const failedFootprint = (reason: string): Footprint => {
  const f = fail(reason);
  return { groups: f, streamGroups: f, edgeFleets: f, streamWorkers: f, edgeNodes: f, searchGroup: f, streamAiGroup: f };
};

const failedGroupConfig = (reason: string): GroupConfig => {
  const f = fail(reason);
  return { inputs: undefined, outputs: undefined, pipelines: f, routes: f, collectors: f, packs: f, lookups: f, hoarder: f, guard: f };
};

/** One side of the 30-day activity: active count, Top list and counted names. */
interface Side { active: Stat<number>; top: Stat<TopItem[]>; counted: Stat<string[]>; lakeFailed: boolean }

/** A missing window or failed search is a Lake failure (Top may fall back); missing config is not. */
function side(kind: Kind, rows: Stat<Row[]>, w: Stat<Coverage>, cfg: Cfg): Side {
  const lake = !w.ok ? w : !rows.ok ? rows : undefined;
  if (lake || !w.ok || !rows.ok) {
    const f = lake ?? fail('error');
    return { active: f, top: f, counted: f, lakeFailed: true };
  }
  const r = classifyActivity(kind, rows.value, cfg, w.value);
  return {
    active: r.active,
    top: r.top ? ok(r.top) : fail('config'),
    counted: r.counted ? ok(r.counted, w.value) : fail('config'),
    lakeFailed: false,
  };
}

/** The Top 5 stat: a failed side is [] with failedSide set; fails only when both sides fail. */
function assembleTop(sources: Stat<TopItem[]>, destinations: Stat<TopItem[]>, recent: boolean, w?: Coverage): Stats['top'] {
  if (!sources.ok && !destinations.ok) return fail(sources.reason);
  const value: { sources: TopItem[]; destinations: TopItem[]; recent: boolean; failedSide?: 'sources' | 'destinations' } = {
    sources: sources.ok ? sources.value : [],
    destinations: destinations.ok ? destinations.value : [],
    recent,
  };
  if (!sources.ok) value.failedSide = 'sources';
  if (!destinations.ok) value.failedSide = 'destinations';
  return ok(value, recent ? undefined : w);
}

/** Monitoring fallback for one side: the prototype's topBy body, last 24 hours. */
function recentTop(c: ApiClient, kind: Kind, cfg: Cfg, now: number): Promise<Stat<TopItem[]>> {
  if (!cfg) return Promise.resolve(fail('config'));
  const dir = kind === 'input' ? 'in' : 'out';
  return attempt(async () => {
    const json = await c.postJson(METRICS, {
      where: '((__dist_mode=="worker") || (__dist_mode=="managed-edge"))',
      aggs: { aggregations: [`sum("total.${dir}_bytes").as("bytes")`], splitBys: [kind], timeWindowSeconds: -1 },
      earliest: '86400s',
      latest: now,
    });
    const top = topFromMetrics(kind, json, cfg);
    return top ? ok(top) : fail('shape');
  });
}

const deepFreeze = <T>(v: T): T => {
  if (typeof v === 'object' && v !== null && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const x of Object.values(v)) deepFreeze(x);
  }
  return v;
};

/**
 * Reads every stat. Never throws: each failure lands in its Stat. Resolves by the load deadline;
 * at the deadline every unfinished stat is fail('deadline') and the result is sealed (frozen, a fresh object),
 * so later settles change nothing and call no progress.
 */
export async function loadStats(d: LoadDeps, onProgress?: (p: Progress) => void): Promise<WrappedStats> {
  const start = d.now();
  // Request timeouts run on the injected sleep, so they follow the same (possibly fake) clock as the deadline.
  const setTimer = (fn: () => void, ms: number) => {
    let live = true;
    void d.sleep(ms).then(() => { if (live) fn(); });
    return () => { live = false; };
  };
  const c = createClient({
    fetch: d.fetch, baseUrl: d.baseUrl, now: d.now, sleep: d.sleep, setTimer, deadlineAt: start + LOAD_DEADLINE_MS,
  });
  const deadline = c.deadline ?? new Promise<never>(() => {});

  let sealed = false;
  // Seal on the deadline tick itself, before any chain that the deadline wakes can write or report.
  deadline.catch(() => { sealed = true; });
  const out: Partial<Stats> = {};
  const set = (patch: Partial<Stats>) => {
    if (!sealed) Object.assign(out, patch);
  };
  const done: StepId[] = [];
  const step = (s: StepId, detail?: string) => {
    if (sealed || !onProgress) return;
    try {
      onProgress(detail === undefined ? { step: s, done: [...done] } : { step: s, done: [...done], detail });
    } catch {
      // a broken progress callback must not break the load
    }
  };
  /** Every await in the load races the deadline. */
  const within = <T>(p: Promise<T>): Promise<T> => Promise.race([p, deadline]);

  const work = async () => {
    // 1. The 30-day range; undefined fails every windowed stat.
    const range = activityRange(start);
    const so: SearchOpts = { now: d.now, sleep: d.sleep };
    const noRange = fail('no range');
    const search = (q: string, r: Range | undefined = range): Promise<Stat<Row[]>> =>
      r ? settle(runSearch(c, q, r, so)) : Promise.resolve(noRange);
    const coverage = (ds: 'cribl_metrics' | 'cribl_logs'): Promise<Stat<number>> =>
      range ? settle(coverageDays(c, ds, range, so)) : Promise.resolve(noRange);

    // 2. Lake work first, not awaited: the activity searches are the slowest reads.
    const actIn = search(Q.activity('input'));
    const actOut = search(Q.activity('output'));
    const searches = search(Q.searchesByPeople());
    const apps = search(Q.appsOpened());
    const aiBy = search(Q.aiByAssistant());
    const aiConv = search(Q.aiConversations());
    const detectRows = search(Q.detect(), range && { earliest: range.latest - DAY, latest: range.latest });
    const covMetrics = coverage('cribl_metrics');
    const covLogs = coverage('cribl_logs');

    // 3. Datasets next, so the Lakehouse search starts as soon as the ids are known.
    const datasets = readDatasets(c);
    datasets.catch(() => {}); // readSearchConfig settles it; never an unhandled rejection
    const lakeIds = settle(datasets.then(lakehouseIdsOf));
    const lakehouseRows: Promise<Stat<Row[]>> = lakeIds.then((ids) =>
      !ids.ok ? ids : ids.value.length === 0 ? ok([]) : search(Q.lakehouseSearched(ids.value)));

    // 4. Usage, footprint, group config, the rest of search config, insights and AI settings.
    const usageP = attempt(async () => {
      const rows = items<{ startTime: number; inBytes?: number; outBytes?: number }>(await c.getJson(USAGE), USAGE);
      return computeUsage(rows);
    });
    const footprintP = readFootprint(c).catch((e: unknown) => failedFootprint(why(e)));
    // A failed groups read is not "no stream groups": the group stats fail with its reason.
    const groupCfgP = footprintP.then((f) =>
      f.groups.ok
        ? readGroupConfig(c, configGroups(f)).catch((e: unknown) => failedGroupConfig(why(e)))
        : failedGroupConfig(f.groups.reason));
    const searchCfgP: Promise<SearchConfig> = readSearchConfig(c, datasets);
    const insightsP = attempt(async () => {
      const first = items(await c.getJson(INSIGHTS), INSIGHTS)[0] as { insights?: { enabled?: unknown } } | undefined;
      const enabled = first?.insights?.enabled;
      return typeof enabled === 'boolean' ? ok(enabled) : fail('shape');
    });
    const aiP = attempt(async () => {
      const disabled = (await c.getJson<{ disabled?: unknown } | null>(AI_SETTINGS))?.disabled;
      return typeof disabled === 'boolean' ? ok(disabled === false) : fail('shape');
    });

    // Each stat is stored as soon as its inputs settle, so a hung read elsewhere cannot hold it back.
    const usageDone = usageP.then((usage) => { set({ usage }); return usage; });
    const footprintDone = footprintP.then((f) => {
      set({
        streamGroups: f.streamGroups, edgeFleets: f.edgeFleets, streamWorkers: f.streamWorkers,
        edgeNodes: f.edgeNodes, searchGroup: f.searchGroup, streamAiGroup: f.streamAiGroup,
      });
      return f;
    });
    const groupDone = groupCfgP.then((g) => {
      set({ pipelines: g.pipelines, routes: g.routes, collectors: g.collectors, hoarder: g.hoarder, guard: g.guard });
      return g;
    });

    // 5–6. Activity: classify against config; Top falls back to Monitoring only when the Lake activity failed.
    const activityDone = Promise.all([actIn, actOut, covMetrics, groupCfgP]).then(async ([inRows, outRows, cov, g]) => {
      const w = windowOf(cov);
      const src = side('input', inRows, w, g.inputs);
      const dst = side('output', outRows, w, g.outputs);
      const aiSources = src.counted.ok ? ok(aiSourcesFrom(src.counted.value), src.counted.window) : src.counted;
      set({ activeSources: src.active, activeDestinations: dst.active, aiSources });
      let top: Stats['top'];
      const now = d.now();
      // The Monitoring fallback reads the last day: after the year ends, that isn't 2026.
      if (src.lakeFailed && dst.lakeFailed && now < YEAR_END) {
        const [s, t] = await within(Promise.all([recentTop(c, 'input', g.inputs, now), recentTop(c, 'output', g.outputs, now)]));
        top = assembleTop(s, t, true);
      } else {
        top = assembleTop(src.top, dst.top, false, w.ok ? w.value : undefined);
      }
      set({ top });
    });
    // Its fallback await races the deadline and may reject before work() listens: never unhandled.
    activityDone.catch(() => {});

    // 7. Search config, packs and lookups (group + search), and the log-derived stats.
    const searchCfgDone = searchCfgP.then((sc) => {
      set({
        engines: sc.engines, dashboards: sc.dashboards, alerts: sc.alerts, notebooks: sc.notebooks,
        savedSearches: sc.savedSearches, searchDatasets: sc.searchDatasets, lakeDatasets: sc.lakeDatasets,
        lakehouses: sc.lakehouses, commits: sc.commits,
      });
    });
    const sharedDone = Promise.all([searchCfgP, groupCfgP]).then(([sc, g]) => {
      const lookups = !g.lookups.ok ? g.lookups : !sc.lookups.ok ? sc.lookups : ok(g.lookups.value + sc.lookups.value);
      set({ packs: mergePacks(g.packs, sc.searchPacks), lookups });
    });
    const logsDone = Promise.all([searches, apps, aiBy, aiConv, lakehouseRows, lakeIds, covLogs])
      .then(([sr, ap, by, conv, lh, ids, cov]) => {
        const w = windowOf(cov);
        set({
          searchesRun: windowed(w, sr, parseSearches),
          appsOpened: windowed(w, ap, parseApps),
          aiUse: w.ok ? parseAiUse(by, conv, w.value) : w,
          lakehouseSearched: !ids.ok ? ids : windowed(w, lh, (rows, win) => parseLakehouseSearched(rows, ids.value, win)),
        });
      });
    const productsDone = Promise.all([insightsP, aiP, detectRows, searchCfgP]).then(([insights, aiEnabled, det, sc]) => {
      set({ insights, aiEnabled, detect: parseDetect(det, sc.hasSecOcsf) });
    });

    // Progress: awaited in step order, each with a live detail from the step before.
    step('usage');
    const usage = await within(usageDone);
    done.push('usage');
    if (usage.ok) {
      const b = formatBytes(usage.value.inBytes);
      step('footprint', `${b.value} ${b.unit} found so far`);
    } else step('footprint');
    const f = await within(footprintDone);
    done.push('footprint');
    step('config', f.groups.ok ? `${configGroups(f).length} worker groups and fleets` : undefined);
    const g = await within(groupDone);
    done.push('config');
    step('activity', g.inputs && g.outputs ? `${g.inputs.size} sources and ${g.outputs.size} destinations to check` : undefined);
    await within(activityDone);
    done.push('activity');
    step('search');
    await within(Promise.all([searchCfgDone, sharedDone, logsDone]));
    done.push('search');
    step('products');
    await within(productsDone);
    done.push('products');
  };

  const running = work();
  running.catch(() => {}); // the deadline may win the race; the loser must not be unhandled
  await Promise.race([running, deadline]).catch(() => {});
  sealed = true;

  const result: Record<string, unknown> = { year: 2026 };
  for (const k of STAT_KEYS) result[k] = out[k] ?? fail('deadline');
  return deepFreeze(result as unknown as WrappedStats);
}
