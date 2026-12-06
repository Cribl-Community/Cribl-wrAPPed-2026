import { fixture, fixtureText } from './fixtures';

/**
 * A fake Cribl API for loadStats tests. Routes every request path (without the base URL) to a fixture,
 * records every request in order, and lets a test override any route.
 *
 * Fixture mapping for config groups (master-groups.json + stream-ai-groups.json):
 * - `default` uses the group-*.json files and its packs use pack-inputs/pack-outputs.json;
 * - every other config group (group_1 stream, group_2..group_9 edge, group_11 stream_ai) uses edge-group-*.json.
 */

export const BASE_URL = 'https://cribl.test/api/v1';

/** A fixed "now" just after the fixture captures (job ids are ~1796544792888), well inside 2026. */
export const FIXTURE_NOW = 1_796_544_900_000;

export type LakeName =
  | 'activity-input' | 'activity-output' | 'searches' | 'apps' | 'ai-assistant' | 'ai-conversations'
  | 'detect' | 'lakehouse' | 'coverage-metrics' | 'coverage-logs';

export interface FakeRequest {
  method: string;
  /** Path with its query string, without the base URL. */
  path: string;
  pathname: string;
  /** For a search start: the decoded query text. */
  query?: string;
  /** For a search start or results call: which Lake search it is. */
  lake?: LakeName;
  /** 'start' or 'results' for Lake calls. */
  lakeCall?: 'start' | 'results';
  body?: unknown;
}

export interface Reply {
  status?: number;
  /** A string is sent as is; anything else as JSON. Omitted: the normal fixture reply. */
  body?: unknown;
  /** 'forever' never resolves; a promise delays the reply until it settles. */
  hang?: 'forever' | Promise<unknown>;
  /** Response headers, e.g. { 'retry-after': '60' }. */
  headers?: Record<string, string>;
}

export interface Override extends Reply {
  match: (r: FakeRequest) => boolean;
}

/** Override helpers: an exact pathname, a pathname prefix, or a Lake search (start and results unless narrowed). */
export const onPath = (pathname: string, reply: Reply): Override => ({ ...reply, match: (r) => r.pathname === pathname });
export const onPrefix = (prefix: string, reply: Reply): Override => ({ ...reply, match: (r) => r.pathname.startsWith(prefix) });
export const onLake = (lake: LakeName, call: 'start' | 'results', reply: Reply): Override =>
  ({ ...reply, match: (r) => r.lake === lake && r.lakeCall === call });
/** Every request fails with this status. */
export const onAll = (status: number): Override => ({ status, match: () => true });

const SG = '/m/default_search';

const STATIC: Record<string, string> = {
  '/master/groups': 'master-groups',
  '/products/stream-ai/groups': 'stream-ai-groups',
  '/system/licenses/usage': 'licenses-usage',
  '/system/settings/insights': 'settings-insights',
  '/ai/settings/disabled': 'ai-disabled',
  '/version/count': 'version-count',
  '/products/lake/lakes/default/datasets': 'lake-datasets',
  '/products/lake/lakes/default/lakehouses': 'lakehouses',
  [`${SG}/search/dashboards`]: 'search-dashboards',
  [`${SG}/search/saved`]: 'search-saved',
  [`${SG}/search/datasets`]: 'search-datasets',
  [`${SG}/search/notebooks`]: 'search-notebooks',
  [`${SG}/search/local_search/engines`]: 'search-engines',
  [`${SG}/packs`]: 'search-packs',
  [`${SG}/system/lookups`]: 'search-lookups',
};

const GROUP_SUFFIX: Record<string, string> = {
  '/system/inputs': 'inputs',
  '/system/outputs': 'outputs',
  '/pipelines': 'pipelines',
  '/routes': 'routes',
  '/lib/jobs': 'jobs',
  '/packs': 'packs',
  '/system/lookups': 'lookups',
};

const OTHER_GROUPS = new Set(['group_1', 'group_2', 'group_3', 'group_4', 'group_5', 'group_6', 'group_7', 'group_8', 'group_9', 'group_11']);

/** Which Lake search a query is. Order matters: ai-assistant before ai-conversations. */
function lakeOf(q: string): LakeName | undefined {
  if (q.includes('min(_time)')) {
    if (q.includes('dataset="cribl_metrics"')) return 'coverage-metrics';
    if (q.includes('dataset="cribl_logs"')) return 'coverage-logs';
    return undefined;
  }
  if (q.includes('total.in_bytes')) return 'activity-input';
  if (q.includes('total.out_bytes')) return 'activity-output';
  if (q.includes('countif(q matches')) return 'lakehouse';
  if (q.includes('t=="standard"')) return 'searches';
  if (q.includes('Serving app')) return 'apps';
  if (q.includes('Agent usage') && q.includes('by channel')) return 'ai-assistant';
  if (q.includes('Agent usage')) return 'ai-conversations';
  if (q.includes('app:__cribl_security')) return 'detect';
  return undefined;
}

const LAKE_FIXTURE: Record<LakeName, string> = {
  'activity-input': 'lake-activity-input.ndjson',
  'activity-output': 'lake-activity-output.ndjson',
  searches: 'lake-searches.ndjson',
  apps: 'lake-apps.ndjson',
  'ai-assistant': 'lake-ai-assistant.ndjson',
  'ai-conversations': 'lake-ai-conversations.ndjson',
  detect: 'lake-detect.ndjson',
  lakehouse: 'lake-lakehouse.ndjson',
  // No cribl_metrics coverage capture exists; the cribl_logs one has the same shape and an earliest > 30 days back.
  'coverage-metrics': 'lake-coverage-logs.ndjson',
  'coverage-logs': 'lake-coverage-logs.ndjson',
};

/** One finished NDJSON results reply for a coverage search with this earliest time (epoch ms). */
export function coverageNdjson(earliestMs: number): string {
  const header = { isFinished: true, offset: 0, limit: 1000, persistedEventCount: 1, totalEventCount: 1, job: { id: 'x', status: 'completed' } };
  return `${JSON.stringify(header)}\n${JSON.stringify({ earliest: earliestMs / 1000 })}\n`;
}

interface Routed { status: number; body: unknown }

function fakeResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  // A plain object, not a Response: everything settles on microtasks, so the fake clock can flush deterministically.
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    text: async () => text,
    json: async () => JSON.parse(text) as unknown,
  } as unknown as Response;
}

export interface FakeCribl {
  fetch: typeof fetch;
  /** Every request in arrival order, as "METHOD /path?query". */
  requests: string[];
  log: FakeRequest[];
}

export function fakeCribl(overrides: Override[] = []): FakeCribl {
  const requests: string[] = [];
  const log: FakeRequest[] = [];
  const jobs = new Map<string, LakeName>();
  let nextJob = 1;

  const describe = (method: string, path: string, body: unknown): FakeRequest => {
    const qi = path.indexOf('?');
    const pathname = qi >= 0 ? path.slice(0, qi) : path;
    const params = new URLSearchParams(qi >= 0 ? path.slice(qi + 1) : '');
    const r: FakeRequest = { method, path, pathname, body };
    if (pathname === `${SG}/search/query`) {
      r.query = params.get('query') ?? '';
      r.lake = lakeOf(r.query);
      r.lakeCall = 'start';
    }
    const m = /^\/m\/default_search\/search\/jobs\/([^/]+)\/results$/.exec(pathname);
    if (m) {
      r.lake = jobs.get(decodeURIComponent(m[1]));
      r.lakeCall = 'results';
    }
    return r;
  };

  const route = (r: FakeRequest): Routed => {
    const notFound = { status: 404, body: { status: 'error' } };
    if (r.method === 'POST') {
      if (r.pathname !== '/system/metrics/query') return notFound;
      const split = (r.body as { aggs?: { splitBys?: unknown[] } } | undefined)?.aggs?.splitBys?.[0];
      if (split === 'input') return { status: 200, body: fixture('metrics-query-top') };
      if (split === 'output') return { status: 200, body: fixture('metrics-query-top-output') };
      return notFound;
    }
    if (r.method !== 'GET') return notFound;
    if (r.lakeCall === 'start') {
      if (!r.lake) return notFound;
      const id = `job-${nextJob++}`;
      jobs.set(id, r.lake);
      const start = (fixture('search-start') as Record<string, unknown>[])[0];
      return { status: 200, body: { ...start, job: { id, status: 'queued' } } };
    }
    if (r.lakeCall === 'results') {
      return r.lake ? { status: 200, body: fixtureText(LAKE_FIXTURE[r.lake]) } : notFound;
    }
    const p = r.pathname;
    if (p in STATIC) return { status: 200, body: fixture(STATIC[p]) };
    if (p.startsWith('/master/summary/workers')) {
      const filter = new URLSearchParams(r.path.slice(r.path.indexOf('?') + 1)).get('filterExp') ?? '';
      if (filter === 'info.cribl.distMode=="worker"') return { status: 200, body: fixture('summary-workers-worker') };
      if (filter === 'info.cribl.distMode=="managed-edge"') return { status: 200, body: fixture('summary-workers-edge') };
      return notFound;
    }
    const pack = /^\/m\/default\/p\/[^/]+\/system\/(inputs|outputs)$/.exec(p);
    if (pack) return { status: 200, body: fixture(`pack-${pack[1]}`) };
    const grp = /^\/m\/([^/]+)(\/.*)$/.exec(p);
    if (grp && GROUP_SUFFIX[grp[2]]) {
      if (grp[1] === 'default') return { status: 200, body: fixture(`group-${GROUP_SUFFIX[grp[2]]}`) };
      if (OTHER_GROUPS.has(grp[1])) return { status: 200, body: fixture(`edge-group-${GROUP_SUFFIX[grp[2]]}`) };
    }
    return notFound;
  };

  const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    if (!url.startsWith(BASE_URL)) throw new Error(`fakeCribl: unexpected URL ${url}`);
    const method = (init?.method ?? 'GET').toUpperCase();
    const path = url.slice(BASE_URL.length);
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    requests.push(`${method} ${path}`);
    const r = describe(method, path, body);
    log.push(r);
    const o = overrides.find((x) => x.match(r));
    if (o?.hang === 'forever') return new Promise<Response>(() => {});
    if (o?.hang) await o.hang;
    const routed = route(r);
    if (o && (o.status !== undefined || o.body !== undefined)) {
      return fakeResponse(o.status ?? 200, o.body !== undefined ? o.body : routed.body, o.headers);
    }
    return fakeResponse(routed.status, routed.body);
  };

  return { fetch: fakeFetch as typeof fetch, requests, log };
}

/**
 * Fake time. sleep(ms) queues a timer; run(p) flushes pending work and, while p is unsettled,
 * jumps to the earliest timer and fires it. No real waiting.
 */
export interface FakeClock {
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  /** Drives timers until p settles, then returns its value. */
  run<T>(p: Promise<T>): Promise<T>;
  /** Flushes pending work, then fires every queued timer (and any it queues) up to `ms` from now. */
  advance(ms: number): Promise<void>;
  pending(): number;
}

/** One macrotask turn: every microtask queued so far (and those they queue) runs first. */
export const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

export function fakeClock(start = FIXTURE_NOW): FakeClock {
  let t = start;
  let seq = 0;
  const timers: { at: number; seq: number; resolve: () => void }[] = [];
  const next = () => {
    timers.sort((a, b) => a.at - b.at || a.seq - b.seq);
    const timer = timers.shift()!;
    t = Math.max(t, timer.at);
    timer.resolve();
  };
  return {
    now: () => t,
    sleep: (ms) => new Promise<void>((resolve) => { timers.push({ at: t + Math.max(0, ms), seq: seq++, resolve }); }),
    async run<T>(p: Promise<T>): Promise<T> {
      let settled = false;
      p.then(() => { settled = true; }, () => { settled = true; });
      for (;;) {
        await flush();
        if (settled) return p;
        if (timers.length === 0) throw new Error('fakeClock: deadlock, nothing left to run');
        next();
      }
    },
    async advance(ms: number): Promise<void> {
      const until = t + ms;
      for (;;) {
        await flush();
        timers.sort((a, b) => a.at - b.at || a.seq - b.seq);
        if (timers.length === 0 || timers[0].at > until) break;
        next();
      }
      t = Math.max(t, until);
    },
    pending: () => timers.length,
  };
}
