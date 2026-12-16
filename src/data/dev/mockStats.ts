// Dev-only mock stats for viewing every slide state. Loaded only behind import.meta.env.DEV (see App.tsx).
import { DAY, YEAR_START } from '../../config';
import { fail, ok, STAT_KEYS } from '../types';
import type { PackSource, WrappedStats } from '../types';

export type MockKind = 'full' | 'sparse' | 'failed' | 'titan' | 'nudges' | 'fresh';

/** The dev marker: the reason of one failed stat in every mock. */
const MARKER = '__WRAPPED_DEV_MOCK__';
const GB = 1e9;
const TB = 1e12;
const THIRTY = { days: 30 };

const allFailed = (reason: string): WrappedStats => {
  const out: Record<string, unknown> = { year: 2026 };
  for (const k of STAT_KEYS) out[k] = fail(reason);
  return out as unknown as WrappedStats;
};

const weeks = (inEach: number, out: number) =>
  Array.from({ length: 52 }, (_, i) => ({ inBytes: inEach * (1 + (i % 7) / 10), outBytes: out * (1 + (i % 7) / 10) }));

const bySource = (a: number, b: number, c: number, d: number): Record<PackSource, number> =>
  ({ dispensary: a, file: b, built: c, preinstalled: d });

/** A large, plausible enterprise: every slide visible, 30-day windows, Detect off. lakehouses carries the marker (Lake is already used via lakeDatasets). */
function full(): WrappedStats {
  return {
    year: 2026,
    usage: ok({
      inBytes: 240 * TB,
      outBytes: 96 * TB,
      firstDay: YEAR_START,
      busiestDay: { t: YEAR_START + 187 * DAY, inBytes: 1.4 * TB },
      weeks: weeks(4.6 * TB, 1.8 * TB),
    }, { days: 365 }),
    streamGroups: ok(4),
    edgeFleets: ok(3),
    streamWorkers: ok(36),
    edgeNodes: ok(240),
    searchGroup: ok(true),
    streamAiGroup: ok(true),
    aiEnabled: ok(true),
    insights: ok(true),
    activeSources: ok(22, THIRTY),
    activeDestinations: ok(9, THIRTY),
    pipelines: ok(64),
    routes: ok(48),
    collectors: ok(12),
    packs: ok({ total: 14, bySource: bySource(6, 2, 3, 3) }),
    lookups: ok(31),
    commits: ok(1840),
    top: ok({
      sources: [
        { id: 'syslog:in_syslog', bytes: 61 * TB },
        { id: 'splunk_hec:in_hec', bytes: 38 * TB },
        { id: 'kafka:in_kafka_prod', bytes: 27 * TB },
        { id: 'cribl_http:ata.ata_web_frontend', bytes: 12.4 * TB },
        { id: 'file:nginx_access', bytes: 3.1 * TB },
      ],
      destinations: [
        { id: 's3:archive', bytes: 70 * TB },
        { id: 'splunk_lb:siem', bytes: 33 * TB },
        { id: 'cribl_lake:default', bytes: 18 * TB },
        { id: 'datadog:dd_metrics_us1', bytes: 6.2 * TB },
        { id: 'cribl_http:ata.ata_web', bytes: 1.4 * TB },
      ],
      recent: false,
    }, THIRTY),
    hoarder: ok(true),
    guard: ok(true),
    detect: ok(false),
    aiSources: ok(['ai:otel_llm', 'ai:gateway_logs'], THIRTY),
    appsOpened: ok(['ai-observability', 'cribl-explorer', 'lookup-editor'], THIRTY),
    searchesRun: ok(420, THIRTY),
    lakehouseSearched: ok(['lakehouse_prod'], THIRTY),
    aiUse: ok({ conversations: 34, requests: 180, tokens: 1_250_000, assistants: ['search', 'stream'] }, THIRTY),
    engines: ok(2),
    dashboards: ok(18),
    alerts: ok(9),
    notebooks: ok(7),
    savedSearches: ok(26),
    searchDatasets: ok(11),
    lakeDatasets: ok(8),
    lakehouses: fail(MARKER),
  };
}

/** A small team: few stats ok, some short windows, some reads failed. lakehouses carries the marker. */
function sparse(): WrappedStats {
  const s = allFailed('403');
  return {
    ...s,
    usage: ok({
      inBytes: 180 * GB,
      outBytes: 150 * GB,
      firstDay: YEAR_START + 200 * DAY,
      busiestDay: { t: YEAR_START + 230 * DAY, inBytes: 4 * GB },
      weeks: weeks(3 * GB, 2.5 * GB).slice(0, 12),
    }, { days: 12 }),
    streamGroups: ok(1),
    streamWorkers: ok(2),
    activeSources: ok(3, { days: 12 }),
    activeDestinations: ok(1, { days: 12 }),
    pipelines: ok(4),
    routes: ok(3),
    lookups: ok(2),
    packs: ok({ total: 1, bySource: bySource(1, 0, 0, 0) }),
    searchesRun: ok(6, { days: 12 }),
    dashboards: ok(1),
    searchGroup: ok(true),
    guard: ok(false),
    lakehouses: fail(MARKER),
  };
}

/** The Titan rung: Detect on and every bar met. Inherits the lakehouses marker from full(). */
function titan(): WrappedStats {
  const s = full();
  return {
    ...s,
    detect: ok(true),
    notebooks: ok(30),
    searchesRun: ok(5200, THIRTY),
    dashboards: ok(30),
    alerts: ok(30),
    edgeNodes: ok(1200),
    edgeFleets: ok(18),
    pipelines: ok(120),
    packs: ok({ total: 24, bySource: bySource(10, 4, 6, 4) }),
    aiSources: ok(['ai:otel_llm', 'ai:gateway_logs', 'ai:agent_traces', 'ai:vector_db', 'ai:eval_runs'], THIRTY),
    appsOpened: ok(['ai-observability', 'ai-infrastructure', 'cribl-explorer', 'lookup-editor', 'pack-builder', 'health-check', 'cost-tracker', 'audit-viewer'], THIRTY),
    aiUse: ok({ conversations: 220, requests: 900, tokens: 9_000_000, assistants: ['Pipeline builder', 'AI chat', 'Schema recommender', 'Search query helper', 'lake-agent', 'notebook-agent'] }, THIRTY),
    usage: ok({
      inBytes: 1.2e15,
      outBytes: 3.3e14,
      firstDay: YEAR_START,
      busiestDay: { t: YEAR_START + 100 * DAY, inBytes: 9 * TB },
      weeks: weeks(23 * TB, 6 * TB),
    }, { days: 365 }),
    activeDestinations: ok(18, THIRTY),
  };
}

/**
 * Every nudge the spec defines (`?mock=nudges`): the full workspace with no packs, no source sent
 * straight to storage, no dashboards (with searches), and AI on with no conversations. Pack Rat and
 * Data Hoarder show on What you built, UI Nerd on Search & Lake, Bot Buddy on Products. Inherits the
 * lakehouses marker from full().
 */
function nudgesMock(): WrappedStats {
  const s = full();
  return {
    ...s,
    packs: ok({ total: 0, bySource: bySource(0, 0, 0, 0) }),
    hoarder: ok(false),
    dashboards: ok(0),
    aiUse: ok({ conversations: 0, requests: 0, tokens: 0, assistants: [] }, THIRTY),
  };
}

/**
 * A brand-new workspace (`?mock=fresh`): enough stat slides to tell a story, but every value 0 and
 * Stream not yet in use. The recap is a Pipeline Pro with no level, no bright spots, no next stop,
 * an empty trail and no badges, so it says "Your journey starts here". lakehouses carries the marker.
 */
function fresh(): WrappedStats {
  const s = allFailed('403');
  return {
    ...s,
    streamGroups: ok(0),
    streamWorkers: ok(0),
    edgeNodes: ok(0),
    pipelines: ok(0),
    routes: ok(0),
    searchesRun: ok(0, THIRTY),
    dashboards: ok(0),
    guard: ok(false),
    lakehouses: fail(MARKER),
  };
}

export function mockStats(kind: MockKind): WrappedStats {
  switch (kind) {
    case 'full': return full();
    case 'sparse': return sparse();
    case 'titan': return titan();
    case 'nudges': return nudgesMock();
    case 'fresh': return fresh();
    case 'failed': return { ...allFailed('error'), commits: fail(MARKER) };
  }
}
