// THROWAWAY PROTOTYPE (2026-12-04) — for the owner to click through in live preview.
// Not the real build: no cache, no backend, no tests. Every stat is read independently;
// a failed read leaves the stat `undefined` so its slide hides (never shown as zero).

declare global {
  interface Window {
    CRIBL_API_URL: string;
  }
}

const api = () => window.CRIBL_API_URL;

// The platform rate-limits app requests (429 Too Many Requests, seen in main on 2026-12-05 when ~80 per-group
// reads went out at once). So: at most MAX_INFLIGHT requests at a time, and a 429 is retried with backoff.
const MAX_INFLIGHT = 6;
let inflight = 0;
const waiting: (() => void)[] = [];
async function request(url: string, init?: RequestInit): Promise<Response> {
  if (inflight >= MAX_INFLIGHT) await new Promise<void>((res) => waiting.push(res));
  inflight++;
  try {
    for (let attempt = 0; ; attempt++) {
      const r = await fetch(url, init);
      if (r.status !== 429 || attempt >= 4) return r;
      const after = Number(r.headers.get('retry-after'));
      const wait = Number.isFinite(after) && after > 0 ? after * 1000 : 800 * 2 ** attempt + Math.random() * 400;
      await new Promise((res) => setTimeout(res, wait));
    }
  } finally {
    inflight--;
    waiting.shift()?.();
  }
}

async function get<T = any>(path: string): Promise<T> {
  const r = await request(api() + path);
  if (!r.ok) throw new Error(`${path} → ${r.status}`);
  return r.json();
}

async function post<T = any>(path: string, body: unknown): Promise<T> {
  const r = await request(api() + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${path} → ${r.status}`);
  return r.json();
}

async function safe<T>(fn: () => Promise<T>, errors: string[], label: string): Promise<T | undefined> {
  try {
    return await fn();
  } catch (e) {
    errors.push(`${label}: ${(e as Error).message}`);
    return undefined;
  }
}

const items = <T = any>(j: any): T[] => (Array.isArray(j?.items) ? j.items : []);

// AI assistants as they appear in cribl_logs ("agent:<slug>"), with friendly names. Unknown slugs show as the slug.
const AI_ASSISTANTS: Record<string, string> = {
  copilot_editor: 'AI chat', 'pipeline-generator-agent': 'Pipeline builder', 'kql-agent': 'Search query helper', get_recommended_schemas: 'Schema recommender',
};

// Where a pack came from, from its `source` and `author` (probed 2026-12-04). `group:` sources are inherited copies.
export type PackSource = 'dispensary' | 'file' | 'built' | 'preinstalled';
function packSource(p: any): PackSource | 'inherited' {
  const src = String(p.source ?? '');
  if (src.startsWith('group:')) return 'inherited';
  if (/packs\.cribl\.io|marketplace\.cribl\.io|github/i.test(src)) return 'dispensary';
  if (/\.crbl$/i.test(src)) return 'file';
  if (String(p.author ?? '') === 'Cribl, Inc.') return 'preinstalled';
  return 'built';
}
const emptySources = (): Record<PackSource, number> => ({ dispensary: 0, file: 0, built: 0, preinstalled: 0 });

// Search datasets that ship with every workspace (owner, 2026-12-05: count only the customer's own).
const SEARCH_BUILTIN_PROVIDERS = new Set(['cribl_edge', 'cribl_leader', 'cribl_meta', 'cribl_s3sample_provider']);
// Cribl's sample flow-log datasets (owner, 2026-12-05: samples, skip). Provider ids as shipped, including "storge".
const SEARCH_SAMPLE = (d: any) => /_flowlogs$/.test(String(d.id)) || /_flowlogs$/.test(String(d.provider));

const LAKE_BUILTIN = /^(cribl_(logs|metrics)|default_(events|logs|metrics|spans))$/;

// "Still to explore" (owner, 2026-12-05): newer functionality and full products only, in this order.
// An item shows only when its read succeeded and showed no use. URLs: cribl.io pages confirmed 2026-12-05;
// docs links from the owner (2026-12-05); docs.cribl.io was returning 404s that day, so re-check before release.
export interface ExploreItem { name: string; line: string; learn: string; docs?: string }

const STORAGE_OUTPUTS = new Set(['s3', 'azure_blob', 'google_cloud_storage', 'cribl_lake', 'minio', 'exabeam', 'data_lake']);

// Owner's starter callout list (2026-12-04). Every rule is checked against data we can read; none are guessed.
export interface Callout {
  id: string;
  name: string;
  line: string; // the fun one-liner shown on the slide and the share card
  detail?: string; // the evidence, e.g. "7 packs in use"
}

// Sources that mark an AI Agent (owner list): these input types with data in the last 30 days.
const AI_SOURCE_TYPES = new Set(['anthropic_compliance', 'anthropic_enterprise_analytics', 'openai', 'openai_compliance_logs', 'bedrock_s3']);
// ...or one of these apps opened in the last 30 days (owner, 2026-12-04: AI Observability, AI Infrastructure Observability).
const AI_APPS: Record<string, string> = { 'ai-observability': 'AI Observability app', 'ai-infrastructure': 'AI Infrastructure Observability app' };

export interface TopItem {
  id: string;
  bytes: number;
}

export interface WrappedStats {
  workspace?: string;
  orgId?: string;
  year: number;
  usage?: { inBytes: number; outBytes: number; days: number; firstDay: number; busiestDay?: { t: number; inBytes: number }; weeks?: { inBytes: number; outBytes: number }[] };
  footprint?: { stream: number; edge: number; workers?: number; edgeNodes?: number };
  built?: {
    sources?: number; // configured (excluding built-ins); unknown if any group's read failed
    activeSources?: number; // owner rule: had data (30d) AND still enabled
    destinations?: number; // configured (excluding built-ins and devnull); unknown if any group's read failed
    activeDestinations?: number; // owner rule: had data (30d) AND still enabled AND not devnull
    activePacks?: number; // owner rule: data flowed through it (30d), preinstalled or not
    installedPacks?: number;
    searchPacks?: number; // always counted
    pipelines?: number;
    routes?: number;
    collectors?: number;
    packs?: number; // installed: Stream/Edge (inherited group copies skipped) + Search
    packSources?: Record<PackSource, number>;
    lookups?: number;
  };
  search?: { dashboards?: number; saved?: number; savedOwn?: number; alerts?: number; datasets?: number; providers?: number };
  lake?: { datasets?: number; userDatasets?: number; lakehouses?: number };
  explore?: ExploreItem[];
  changes?: number;
  products?: { name: string; used: boolean }[];
  top?: { sources?: TopItem[]; destinations?: TopItem[]; window: string };
  activity?: { window: string; sources: ActiveIO[]; destinations: ActiveIO[] };
  hoarder?: { pairs: string[] };
  aiSources?: string[]; // counted (had data, enabled) sources of an AI type
  appsOpened?: string[]; // app ids opened in the last 30 days (cribl_logs "Serving app"), dev builds excluded
  searchesRun?: number; // by people (not apps), last 30 days
  notebooks?: number;
  engines?: number; // Lakehouse engines in Search
  lakehouseSearched?: string[]; // Lakehouse-engine datasets people searched (30d)
  callouts?: Callout[];
  aiUse?: { conversations: number; requests: number; tokens: number; assistants: string[] }; // AI assistant, 30d
  guardPipelines?: number;
  detect?: 'on' | 'off' | 'unknown';
  errors: string[];
}

function workspaceFromApiUrl(): { workspace?: string; orgId?: string } {
  try {
    const host = new URL(api()).hostname; // main-infallible-woger-fhvvwq3.cribl.cloud
    const first = host.split('.')[0];
    const dash = first.indexOf('-');
    if (dash < 0) return {};
    return { workspace: first.slice(0, dash), orgId: first.slice(dash + 1) };
  } catch {
    return {};
  }
}

async function topBy(kind: 'input' | 'output'): Promise<TopItem[]> {
  const dir = kind === 'input' ? 'in' : 'out';
  const res = await post('/system/metrics/query', {
    where: '((__dist_mode=="worker") || (__dist_mode=="managed-edge"))',
    aggs: { aggregations: [`sum("total.${dir}_bytes").as("bytes")`], splitBys: [kind], timeWindowSeconds: -1 },
    earliest: '86400s',
    latest: Date.now(),
  });
  const sums = new Map<string, number>();
  for (const r of res.results ?? []) {
    const raw = typeof r[kind] === 'string' ? (r[kind] as string) : '';
    if (!raw) continue;
    sums.set(raw, (sums.get(raw) ?? 0) + Number(r.bytes ?? 0));
  }
  return [...sums.entries()]
    .map(([id, bytes]) => ({ id, bytes }))
    .filter((x) => x.bytes > 0)
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 5);
}


// ---- 30-day activity from the cribl_metrics Lake dataset (read-only Search query) ----
// Prototype runs this on page load; the real build runs it once a day in the scheduled backend job.
async function searchRows(query: string, earliest: string): Promise<any[]> {
  const sg = '/m/default_search';
  const first = await get(`${sg}/search/query?` + new URLSearchParams({ query, earliest, latest: 'now', limit: '1000' }));
  const id = first?.job?.id;
  if (!id) throw new Error('search did not return a job id');
  let head: any = first;
  let rows: any[] = [];
  for (let i = 0; i < 60 && !head?.isFinished; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const r = await request(api() + `${sg}/search/jobs/${encodeURIComponent(id)}/results?limit=1000`);
    if (!r.ok) throw new Error(`search results → ${r.status}`);
    const lines = (await r.text()).split('\n').filter(Boolean).map((l) => JSON.parse(l));
    head = lines[0];
    rows = lines.slice(1);
  }
  if (!head?.isFinished) throw new Error('search timed out');
  return rows;
}

export interface ActiveIO {
  key: string; // "<group>|<type>:<id>"
  group: string;
  name: string; // "<type>:<id>" as it appears in metrics
  bytes: number;
  lastSeen: number;
  counted: boolean;
  reason: string; // why it was or wasn't counted
}

async function lakeActivity(kind: 'input' | 'output') {
  const metric = kind === 'input' ? 'total.in_bytes' : 'total.out_bytes';
  const rows = await searchRows(
    `dataset="cribl_metrics" | where metric=="${metric}" and value > 0 and isnotnull(${kind}) | summarize bytes=sum(value), lastSeen=max(_time) by ${kind}, worker_group`,
    '-30d',
  );
  // Merge protocol-suffixed rows (syslog reports "syslog:<id>:tcp" / ":udp") into the source itself.
  const merged = new Map<string, { name: string; group: string; bytes: number; lastSeen: number }>();
  for (const r of rows) {
    const name = String(r[kind]).replace(/:(tcp|udp)$/, '');
    const group = String(r.worker_group ?? '');
    const k = `${group}|${name}`;
    const m = merged.get(k) ?? { name, group, bytes: 0, lastSeen: 0 };
    m.bytes += Number(r.bytes ?? 0);
    m.lastSeen = Math.max(m.lastSeen, Number(r.lastSeen ?? 0));
    merged.set(k, m);
  }
  return [...merged.values()];
}

// Loading-screen progress. step ids: usage, footprint, config, activity, search, products, done.
export type Progress = (step: string, detail?: string) => void;

export async function loadStats(progress: Progress = () => {}): Promise<WrappedStats> {
  const errors: string[] = [];
  progress('usage');
  // The 30-day Lake search is the slowest read and needs nothing else, so start it first.
  const t0 = Date.now();
  // Owner rule: a pack counts if data flowed through it (30 days), preinstalled or not.
  const activePacksP = safe(
    () => searchRows('dataset="cribl_metrics" | where metric=="pack.in_events" and value > 0 | summarize events=sum(value) by id, worker_group', '-30d'),
    errors, 'activity: packs (cribl_metrics, 30d)',
  );
  const activityP = Promise.all([
    safe(() => lakeActivity('input'), errors, 'activity: sources (cribl_metrics, 30d)'),
    safe(() => lakeActivity('output'), errors, 'activity: destinations (cribl_metrics, 30d)'),
  ]).finally(() => console.info(`[wrapped] 30-day activity search took ${Math.round((Date.now() - t0) / 1000)}s`));
  const year = new Date().getFullYear();
  const stats: WrappedStats = { year, errors, ...workspaceFromApiUrl() };

  // Year-long volume (billing data), filtered to calendar year to date.
  const usage = await safe(() => get('/system/licenses/usage'), errors, 'usage');
  if (usage) {
    const start = Date.UTC(year, 0, 1);
    const days = items<any>(usage).filter((d) => d.startTime >= start);
    if (days.length) {
      const busiest = days.reduce((a, b) => (b.inBytes > a.inBytes ? b : a));
      stats.usage = {
        inBytes: days.reduce((a, d) => a + (d.inBytes ?? 0), 0),
        outBytes: days.reduce((a, d) => a + (d.outBytes ?? 0), 0),
        days: days.length,
        firstDay: days[0].startTime,
        busiestDay: { t: busiest.startTime, inBytes: busiest.inBytes },
        // Weekly totals, for the unlabeled background graphs on the Ingested and Reduced slides.
        weeks: (() => {
          const w: { inBytes: number; outBytes: number }[] = [];
          for (const d of [...days].sort((a, b) => a.startTime - b.startTime)) {
            const i = Math.floor((d.startTime - start) / (7 * 86_400_000));
            w[i] ??= { inBytes: 0, outBytes: 0 };
            w[i].inBytes += d.inBytes ?? 0;
            w[i].outBytes += d.outBytes ?? 0;
          }
          return Array.from(w, (x) => x ?? { inBytes: 0, outBytes: 0 });
        })(),
      };
    }
  }

  progress('footprint', stats.usage ? `${formatBytes(stats.usage.inBytes).value} ${formatBytes(stats.usage.inBytes).unit} found so far` : undefined);
  const [groupsJ, streamAiJ] = await Promise.all([
    safe(() => get('/master/groups'), errors, 'groups'),
    // Cloud lists Stream AI groups only under their own product path, not /master/groups (probed in main, 2026-12-05).
    safe(() => get('/products/stream-ai/groups'), errors, 'Stream AI groups'),
  ]);
  const streamAiGroups = items<any>(streamAiJ).filter((g) => g.type === 'stream_ai' && g.provisioned !== false);
  const masterGroups = items<any>(groupsJ);
  const groups = [...masterGroups, ...streamAiGroups.filter((g) => !masterGroups.some((m) => m.id === g.id))];
  const configGroups = groups.filter((g) => g.type === 'stream' || g.type === 'edge' || g.type === 'stream_ai');
  if (groupsJ) {
    // Owner (2026-12-04): Stream workers and Edge nodes are counted separately, connected now (not a yearly peak).
    // The summary endpoint returns just a count, so large Edge fleets don't load every node.
    const nodeCount = async (mode: string, label: string) => {
      const j = await safe(() => get('/master/summary/workers?filterExp=' + encodeURIComponent(`info.cribl.distMode=="${mode}"`)), errors, label);
      const n = items<number>(j)[0];
      return typeof n === 'number' ? n : undefined;
    };
    const [workers, edgeNodes] = await Promise.all([nodeCount('worker', 'stream workers'), nodeCount('managed-edge', 'edge nodes')]);
    stats.footprint = {
      stream: groups.filter((g) => g.type === 'stream').length,
      edge: groups.filter((g) => g.type === 'edge').length,
      workers,
      edgeNodes,
    };
  }

  progress('config', configGroups.length ? `${configGroups.length} worker groups and fleets` : undefined);
  // Per-group config. A group whose reads fail is skipped (and noted), not counted as zero.
  if (configGroups.length) {
    let sources = 0, destinations = 0;
    // Config enabled-state keyed the way metrics name them: "<group>|<type>:<id>" (pack items: "<type>:<pack>.<id>").
    const inCfg = new Map<string, { disabled: boolean }>();
    const outCfg = new Map<string, { disabled: boolean }>();
    let pipelines = 0, routes = 0, collectors = 0, packs = 0, lookups = 0;
    let packsOk = false, lookupsOk = false, anyOk = false;
    const packSources = emptySources();
    const hoarderPairs: string[] = [];
    let guardPipelines = 0;
    // Design doc "Partial failures": a stat summed across groups is unknown if any group's read failed, never lower.
    const failed = new Set<'inputs' | 'outputs' | 'pipelines' | 'routes' | 'collectors' | 'packs' | 'lookups'>();
    await Promise.all(
      configGroups.map(async (g) => {
        const gid = encodeURIComponent(g.id);
        const [ins, outs, pipes, rts, jobs, pk, lk] = await Promise.all([
          safe(() => get(`/m/${gid}/system/inputs`), errors, `${g.id} inputs`),
          safe(() => get(`/m/${gid}/system/outputs`), errors, `${g.id} outputs`),
          safe(() => get(`/m/${gid}/pipelines`), errors, `${g.id} pipelines`),
          safe(() => get(`/m/${gid}/routes`), errors, `${g.id} routes`),
          safe(() => get(`/m/${gid}/lib/jobs`), errors, `${g.id} collectors`),
          safe(() => get(`/m/${gid}/packs`), errors, `${g.id} packs`),
          safe(() => get(`/m/${gid}/system/lookups`), errors, `${g.id} lookups`),
        ]);
        if (ins && outs) anyOk = true;
        if (!ins) failed.add('inputs');
        if (!outs) failed.add('outputs');
        if (!pipes) failed.add('pipelines');
        if (!rts) failed.add('routes');
        if (!jobs) failed.add('collectors');
        if (!pk) failed.add('packs');
        if (!lk) failed.add('lookups');
        const inItems = items<any>(ins).filter((i) => !['cribl', 'criblmetrics'].includes(i.type));
        const outItems = items<any>(outs).filter((o) => !['default', 'devnull', 'router'].includes(o.type));
        sources += inItems.length;
        destinations += outItems.length;
        for (const i of items<any>(ins)) inCfg.set(`${g.id}|${i.type}:${i.id}`, { disabled: !!i.disabled });
        for (const o of items<any>(outs)) outCfg.set(`${g.id}|${o.type}:${o.id}`, { disabled: !!o.disabled });
        // Pack-scoped sources and destinations
        await Promise.all(
          items<any>(pk).map(async (pack) => {
            const pid = encodeURIComponent(pack.id);
            const [pi, po] = await Promise.all([
              safe(() => get(`/m/${gid}/p/${pid}/system/inputs`), errors, `${g.id} pack ${pack.id} inputs`),
              safe(() => get(`/m/${gid}/p/${pid}/system/outputs`), errors, `${g.id} pack ${pack.id} outputs`),
            ]);
            if (!pi) failed.add('inputs');
            if (!po) failed.add('outputs');
            for (const i of items<any>(pi)) inCfg.set(`${g.id}|${i.type}:${pack.id}.${i.id}`, { disabled: !!i.disabled || !!pack.disabled });
            for (const o of items<any>(po)) outCfg.set(`${g.id}|${o.type}:${pack.id}.${o.id}`, { disabled: !!o.disabled || !!pack.disabled });
          }),
        );
        pipelines += items<any>(pipes).filter((p) => !String(p.id).startsWith('pack:')).length;
        // Guard in use: an enabled Sensitive Data Scanner function in any pipeline (owner-approved rule).
        guardPipelines += items<any>(pipes).filter((p) => (p.conf?.functions ?? []).some((f: any) => f.id === 'sensitive_data_scanner' && !f.disabled)).length;
        routes += items<any>(rts).reduce((a, t) => a + (t.routes?.length ?? 0), 0);
        collectors += items(jobs).length;
        if (pk) {
          packsOk = true;
          for (const pack of items<any>(pk)) {
            const src = packSource(pack);
            if (src === 'inherited') continue;
            packs++;
            packSources[src]++;
          }
        }
        if (lk) { lookupsOk = true; lookups += items(lk).length; }

        // Data Hoarder: an enabled source sent straight (QuickConnect, no pipeline or passthru) to storage,
        // or an enabled route using passthru into a storage destination.
        const storage = new Map(items<any>(outs).filter((o) => STORAGE_OUTPUTS.has(o.type)).map((o) => [o.id, o]));
        for (const i of inItems.filter((i) => !i.disabled)) {
          for (const c of i.connections ?? []) {
            if (c.output && storage.has(c.output) && (!c.pipeline || c.pipeline === 'passthru')) {
              hoarderPairs.push(`${i.id} → ${c.output}`);
            }
          }
        }
        for (const t of items<any>(rts)) {
          for (const r of t.routes ?? []) {
            if (!r.disabled && r.pipeline === 'passthru' && storage.has(r.output)) hoarderPairs.push(`route ${r.name} → ${r.output}`);
          }
        }
      }),
    );
    if (anyOk) {
      // Owner rules (2026-12-04): a source/destination counts only if it had data (30 days, cribl_metrics Lake)
      // AND is still enabled. devnull never counts as a destination.
      const classify = (rows: { name: string; group: string; bytes: number; lastSeen: number }[], cfg: Map<string, { disabled: boolean }>, kind: 'input' | 'output'): ActiveIO[] =>
        rows.map((r) => {
          const key = `${r.group}|${r.name}`;
          const type = r.name.split(':')[0];
          const c = cfg.get(key);
          let counted = false, reason = '';
          if (kind === 'output' && type === 'devnull') reason = 'devnull never counts';
          else if (kind === 'input' && type === 'datagen') reason = 'datagen never counts (test data)';
          else if (kind === 'input' && type === 'collection') reason = 'collector run (counted under collectors)';
          else if (!r.group) reason = 'metric has no group recorded (ignored)';
          else if (!c) reason = 'no matching config found (deleted, or not readable)';
          else if (c.disabled) reason = 'had data but is now disabled';
          else { counted = true; reason = 'had data and is enabled'; }
          return { key, group: r.group, name: r.name, bytes: r.bytes, lastSeen: r.lastSeen, counted, reason };
        }).sort((a, b) => b.bytes - a.bytes);
      progress('activity', `${sources} sources and ${destinations} destinations to check`);
      const [inAct, outAct] = await activityP;
      // A group whose config read failed would make its active sources look "not found", so the list is unknown.
      const srcAct = inAct && !failed.has('inputs') ? classify(inAct, inCfg, 'input') : undefined;
      const dstAct = outAct && !failed.has('outputs') ? classify(outAct, outCfg, 'output') : undefined;
      if (srcAct || dstAct) stats.activity = { window: 'last 30 days', sources: srcAct ?? [], destinations: dstAct ?? [] };
      if (srcAct || dstAct) {
        stats.top = {
          window: 'last 30 days',
          sources: srcAct?.filter((x) => x.counted).slice(0, 5).map((x) => ({ id: x.name, bytes: x.bytes })),
          destinations: dstAct?.filter((x) => x.counted).slice(0, 5).map((x) => ({ id: x.name, bytes: x.bytes })),
        };
      }
      const packRows = await activePacksP;
      const activePacks = packRows ? new Set(packRows.filter((r) => r.id).map((r) => String(r.id))).size : undefined;
      stats.built = {
        sources: failed.has('inputs') ? undefined : sources,
        destinations: failed.has('outputs') ? undefined : destinations,
        activePacks, installedPacks: packsOk && !failed.has('packs') ? packs : undefined, packSources: packsOk && !failed.has('packs') ? packSources : undefined,
        activeSources: srcAct ? srcAct.filter((x) => x.counted).length : undefined,
        activeDestinations: dstAct ? dstAct.filter((x) => x.counted).length : undefined,
        pipelines: failed.has('pipelines') ? undefined : pipelines,
        routes: failed.has('routes') ? undefined : routes,
        collectors: failed.has('collectors') ? undefined : collectors,
        packs: packsOk && !failed.has('packs') ? packs : undefined,
        lookups: lookupsOk && !failed.has('lookups') ? lookups : undefined,
      };
      if (hoarderPairs.length) stats.hoarder = { pairs: hoarderPairs };
      if (srcAct) stats.aiSources = srcAct.filter((x) => x.counted && AI_SOURCE_TYPES.has(x.name.split(':')[0])).map((x) => x.name);
      if (!failed.has('pipelines')) stats.guardPipelines = guardPipelines;
    }
  }

  progress('search');
  // Search (always default_search) and Lake.
  const sg = '/m/default_search';
  const [dash, saved, ds, prov, sPacks, sLookups, nbs, engines] = await Promise.all([
    safe(() => get(`${sg}/search/dashboards`), errors, 'search dashboards'),
    safe(() => get(`${sg}/search/saved`), errors, 'saved searches'),
    safe(() => get(`${sg}/search/datasets`), errors, 'search datasets'),
    safe(() => get(`${sg}/search/dataset-providers`), errors, 'dataset providers'),
    safe(() => get(`${sg}/packs`), errors, 'search packs'),
    safe(() => get(`${sg}/system/lookups`), errors, 'search lookups'),
    safe(() => get(`${sg}/search/notebooks`), errors, 'notebooks'),
    safe(() => get(`${sg}/search/local_search/engines`), errors, 'lakehouse engines'),
  ]);
  if (nbs) stats.notebooks = items(nbs).length;
  if (engines) stats.engines = items(engines).length;
  // Speedy Searcher (owner, 2026-12-04): a person searched a dataset served by a Lakehouse engine.
  // Datasets on an engine have provider "lakehouse" and an "engine" field; skip ones whose engine was deleted.
  // The audit log keeps the query text, so match "dataset ... <id>" per dataset (people only: no app id).
  const lhDatasets = items<any>(ds).filter((d) => d.provider === 'lakehouse' && d.engine && !d.engineDeleted).map((d) => String(d.id));
  if (lhDatasets.length) {
    const safeId = (id: string) => id.replace(/[^A-Za-z0-9_]/g, '');
    const ids = lhDatasets.map(safeId).filter(Boolean);
    const kql = 'dataset="cribl_logs" channel=="SearchAuditLogger" message=="search finished" | extend q=tostring(stats.query), app=tostring(stats.appId) | where isempty(app) | summarize '
      + ids.map((id, i) => `d${i}=countif(q matches regex @"dataset[^|]*\\b${id}\\b")`).join(', ');
    const rows = await safe(() => searchRows(kql, '-30d'), errors, 'lakehouse searches (cribl_logs, 30d)');
    if (rows) stats.lakehouseSearched = ids.filter((_, i) => Number(rows[0]?.[`d${i}`] ?? 0) > 0);
  } else if (ds) stats.lakehouseSearched = [];
  if (dash || saved || ds || prov) {
    stats.search = {
      dashboards: dash ? items(dash).length : undefined,
      saved: saved ? items(saved).length : undefined,
      // Saved searches people made (not Cribl's built-in library examples).
      savedOwn: saved ? items<any>(saved).filter((q) => q.lib !== 'cribl').length : undefined,
      // Alerts (owner, 2026-12-05): saved searches with notification targets set up and not turned off.
      alerts: saved ? items<any>(saved).filter((q) => q.schedule?.notifications?.disabled !== true && (q.schedule?.notifications?.items?.length ?? 0) > 0).length : undefined,
      // Owner (2026-12-05): only the customer's own datasets; skip built-in providers, built-in Lake datasets and engine-managed ones.
      datasets: ds ? items<any>(ds).filter((d) => !SEARCH_BUILTIN_PROVIDERS.has(String(d.provider)) && !SEARCH_SAMPLE(d) && !d.managedBy && !(d.provider === 'cribl_lake' && LAKE_BUILTIN.test(String(d.id)))).length : undefined,
      providers: prov ? items(prov).length : undefined,
    };
  }
  if (stats.built) {
    if (sPacks && stats.built.packs !== undefined) {
      for (const pack of items<any>(sPacks)) {
        const src = packSource(pack);
        if (src === 'inherited') continue;
        stats.built.packs++;
        if (stats.built.packSources) stats.built.packSources[src]++;
      }
    }
    // Owner rule: Search packs always count as installed (they have no data flow), preinstalled or not.
    if (sPacks) {
      stats.built.searchPacks = items(sPacks).length;
      if (stats.built.activePacks !== undefined) stats.built.activePacks += stats.built.searchPacks;
    }
    if (sLookups && stats.built.lookups !== undefined) stats.built.lookups += items(sLookups).length;
  }
  const [lakeDs, lakehouses] = await Promise.all([
    safe(() => get('/products/lake/lakes/default/datasets'), errors, 'lake datasets'),
    safe(() => get('/products/lake/lakes/default/lakehouses'), errors, 'lakehouses'),
  ]);
  if (lakeDs || lakehouses) {
    stats.lake = {
      datasets: lakeDs ? items(lakeDs).length : undefined,
      // Every workspace ships cribl_logs, cribl_metrics and default_* datasets; only the customer's own count as use.
      userDatasets: lakeDs ? items<any>(lakeDs).filter((d) => !LAKE_BUILTIN.test(String(d.id))).length : undefined,
      lakehouses: lakehouses ? items(lakehouses).length : undefined,
    };
  }

  const count = await safe(() => get('/version/count'), errors, 'config changes');
  const c = items<any>(count)[0]?.count;
  if (typeof c === 'number') stats.changes = c;

  progress('products');
  // Products in use (owner-approved rules, 2026-12-04).
  const [insights, aiDisabled, detectRows, sDatasets, searchRowsByPeople, appRows, aiRows, aiConvRows] = await Promise.all([
    safe(() => get('/system/settings/insights'), errors, 'insights'),
    safe(() => get('/ai/settings/disabled'), errors, 'ai settings'),
    // Detect on/off from its own backend logs over the last day.
    safe(() => searchRows('dataset="cribl_logs" channel=="app-backend" cid=="app:__cribl_security" | summarize n=count() by message', '-1d'), errors, 'detect status (cribl_logs, 1d)'),
    safe(() => get('/m/default_search/search/datasets'), errors, 'search datasets (detect fallback)'),
    // Searches run by people: audit log entries with no app id (this app's own searches carry one). Lake keeps ~30 days.
    safe(() => searchRows('dataset="cribl_logs" channel=="SearchAuditLogger" message=="search finished" | extend app=tostring(stats.appId) | where isempty(app) | summarize n=count()', '-30d'), errors, 'searches run (cribl_logs, 30d)'),
    // Apps people opened: the platform logs "Serving app" with the app id each time an app is opened.
    safe(() => searchRows('dataset="cribl_logs" channel=="plugins" message=="Serving app" | summarize n=count() by appId', '-30d'), errors, 'apps opened (cribl_logs, 30d)'),
    // AI assistant use (owner, 2026-12-05): the AI service logs "Agent usage" per request, with a conversation id and tokens.
    // No people or prompt text in these lines. (/ai/sessions only lists the app's own chats, so it can't be used.)
    safe(() => searchRows('dataset="cribl_logs" cid=="service:ai" message=="Agent usage" | summarize requests=count(), conversations=dcount(sessionId), tokens=sum(toint(usage.total_tokens)) by channel', '-30d'), errors, 'AI assistant use (cribl_logs, 30d)'),
    // One global conversation count, so a chat that used two assistants counts once (design doc, 2026-12-05).
    safe(() => searchRows('dataset="cribl_logs" cid=="service:ai" message=="Agent usage" | summarize conversations=dcount(sessionId)', '-30d'), errors, 'AI conversations (cribl_logs, 30d)'),
  ]);
  if (aiRows) {
    const rows = aiRows as any[];
    stats.aiUse = {
      conversations: Number((aiConvRows as any[] | undefined)?.[0]?.conversations ?? rows.reduce((a, r) => a + Number(r.conversations ?? 0), 0)),
      requests: rows.reduce((a, r) => a + Number(r.requests ?? 0), 0),
      tokens: rows.reduce((a, r) => a + Number(r.tokens ?? 0), 0),
      assistants: rows.filter((r) => Number(r.requests) > 0).map((r) => { const slug = String(r.channel ?? '').replace(/^agent:/, ''); return AI_ASSISTANTS[slug] ?? slug; }),
    };
  }
  if (appRows) stats.appsOpened = appRows.map((r: any) => String(r.appId ?? '')).filter((id: string) => id && !id.startsWith('__dev__'));
  if (searchRowsByPeople) stats.searchesRun = Number(searchRowsByPeople[0]?.n ?? 0);
  {
    const msgs = (detectRows ?? []).map((r: any) => String(r.message ?? ''));
    const off = msgs.some((m) => m.includes('Cribl Detect is not enabled'));
    const on = msgs.some((m) => m.startsWith('detection alerts: run') || m.startsWith('detection alerts: pass') || m === 'signal notifications: run complete');
    const secDatasets = items<any>(sDatasets).some((d) => /^sec_ocsf_/.test(String(d.id)));
    stats.detect = off ? 'off' : on ? 'on' : secDatasets ? 'on' : detectRows ? 'unknown' : 'unknown';
  }
  const products: { name: string; used: boolean }[] = [];
  if (stats.footprint) {
    products.push({ name: 'Stream', used: stats.footprint.stream > 0 });
    // Design doc (2026-12-05): Edge is in use when at least one Edge node is connected (same rule as the explore item).
    if (stats.footprint.edgeNodes !== undefined) products.push({ name: 'Edge', used: stats.footprint.edgeNodes > 0 });
    products.push({ name: 'Search', used: groups.some((g) => g.type === 'search' || g.isSearch) });
  }
  if (stats.lake?.userDatasets !== undefined) products.push({ name: 'Lake', used: stats.lake.userDatasets > 0 || (stats.lake.lakehouses ?? 0) > 0 || !!stats.lakehouseSearched?.length });
  // Owner (2026-12-05): Lakehouse folds into Lake (the Lake rule already counts lakehouses and Lakehouse-engine searches).
  const ins = items<any>(insights)[0]?.insights;
  if (ins) products.push({ name: 'Insights', used: !!ins.enabled });
  // Stream AI: a provisioned Stream AI worker group, with AI turned on.
  // Owner (2026-12-05, corrected): AI assistant chats are not Stream AI; they made `main` show Stream AI in use before it was provisioned.
  if (groupsJ || streamAiJ) products.push({ name: 'Stream AI', used: aiDisabled?.disabled !== true && groups.some((g) => g.type === 'stream_ai') });
  if (stats.guardPipelines !== undefined) products.push({ name: 'Guard', used: stats.guardPipelines > 0 });
  if (stats.detect && stats.detect !== 'unknown') products.push({ name: 'Detect', used: stats.detect === 'on' });
  if (products.length) stats.products = products;
  stats.callouts = callouts(stats);
  stats.explore = explore(stats);

  // Top 5 (Monitoring keeps ~1–2 days, so this is "last 24 hours").
  if (!stats.top) {
    // Fallback (option A): Monitoring keeps ~1–2 days.
    const [topIn, topOut] = await Promise.all([
      safe(() => topBy('input'), errors, 'top sources'),
      safe(() => topBy('output'), errors, 'top destinations'),
    ]);
    if (topIn?.length || topOut?.length) stats.top = { sources: topIn, destinations: topOut?.filter((x) => !x.id.startsWith('devnull')), window: 'recently (last 24 hours)' };
  }

  progress('done');
  return stats;
}

function explore(s: WrappedStats): ExploreItem[] {
  const out: ExploreItem[] = [];
  const product = (name: string) => s.products?.find((p) => p.name === name);
  // Search: nobody ran a search in 30 days and there are no dashboards.
  if (s.searchesRun === 0 && s.search?.dashboards === 0)
    out.push({ name: 'Cribl Search', line: 'Search your data where it lives, without moving it first.', learn: 'https://cribl.io/products/search/', docs: 'https://docs.cribl.io/search/' });
  // Edge: no Edge nodes connected.
  if (s.footprint?.edgeNodes === 0)
    out.push({ name: 'Cribl Edge', line: 'Collect and shape data right on your hosts, at the edge.', learn: 'https://cribl.io/products/edge/', docs: 'https://docs.cribl.io/edge/' });
  // Lake, including Lakehouse engines: no Lake datasets of their own, no lakehouses, no live Lakehouse-engine dataset searched.
  if (s.lake?.userDatasets === 0 && s.lake.lakehouses === 0 && s.lakehouseSearched !== undefined && s.lakehouseSearched.length === 0)
    out.push({ name: 'Cribl Lake and Lakehouse engines', line: 'Keep full-fidelity data cheaply, and search it fast with a Lakehouse engine.', learn: 'https://cribl.io/products/lake/', docs: 'https://docs.cribl.io/lake/' });
  // Apps: no apps opened in 30 days besides this one.
  if (s.appsOpened !== undefined && s.appsOpened.filter((id) => id !== 'cribl_2026_wrapped').length === 0)
    out.push({ name: 'Cribl Apps', line: 'Add apps built for Cribl, right inside your workspace.', learn: 'https://cribl.io/products/apps/', docs: 'https://docs.cribl.io/apps/' });
  // Guard: no pipeline uses the Sensitive Data Scanner.
  if (product('Guard')?.used === false)
    out.push({ name: 'Cribl Guard', line: 'Find and mask sensitive data before it lands anywhere.', learn: 'https://cribl.io/resources/op/cribl-guard/', docs: 'https://docs.cribl.io/stream/guard-function/#guard' });
  // Detect: off (unknown never shows).
  if (product('Detect')?.used === false)
    out.push({ name: 'Cribl Detect', line: 'Turn your data into detections without another tool.', learn: 'https://cribl.io/products/detect/', docs: 'https://docs.cribl.io/detect/' });
  // Stream AI: no Stream AI group, or AI turned off.
  if (product('Stream AI')?.used === false)
    out.push({ name: 'Cribl Stream AI', line: 'Let AI help build and tune your pipelines.', learn: 'https://cribl.io/products/streamai/', docs: 'https://docs.cribl.io/stream-ai/' });
  return out;
}

// Owner's starter list (2026-12-04). Thresholds are the owner's; windows are what the data allows.
function callouts(s: WrappedStats): Callout[] {
  const out: Callout[] = [];
  const used = (name: string) => s.products?.find((p) => p.name === name)?.used === true;
  const b = s.built;
  // Owner (2026-12-04): Pack Rat = 10+ packs installed (Stream/Edge across groups, plus Search packs).
  if (b?.packs !== undefined && b.packs >= 10)
    out.push({ id: 'packrat', name: 'Pack Rat', line: 'Smart move: you scale your data work with packs instead of building it twice.', detail: `${b.packs} packs installed` });
  // Owner (2026-12-04): Inquisitor = 30+ searches by people in the ~30 days of search history.
  if (s.searchesRun !== undefined && s.searchesRun >= 30)
    out.push({ id: 'inquisitor', name: 'Inquisitor', line: 'You ask your data a lot of questions. It answers.', detail: `${s.searchesRun.toLocaleString()} searches in the last 30 days` });
  if (s.search?.dashboards !== undefined && s.search.dashboards >= 6)
    out.push({ id: 'uinerd', name: 'UI Nerd', line: 'If it can be charted, you charted it.', detail: `${s.search.dashboards} dashboards` });
  if (s.notebooks !== undefined && s.notebooks > 4)
    out.push({ id: 'inspector', name: 'Inspector', line: 'You keep your investigations in notebooks, like a proper detective.', detail: `${s.notebooks} notebooks` });
  if (s.footprint?.edgeNodes !== undefined && s.footprint.edgeNodes > 10)
    out.push({ id: 'edgelord', name: 'Lord of the Edge', line: 'Your fleet reaches all the way to the edge.', detail: `${s.footprint.edgeNodes} Edge nodes connected` });
  const bleeding = [used('Detect') && 'Detect', used('Stream AI') && 'Stream AI'].filter(Boolean) as string[];
  if (bleeding.length)
    out.push({ id: 'bleating', name: 'Bleating Edge', line: 'Baaa-rely out of beta and you\'re already running it.', detail: bleeding.join(' and ') + ' turned on' });
  if (s.lakehouseSearched?.length)
    out.push({ id: 'speedy', name: 'Speedy Searcher', line: 'You gave your searches their own Lakehouse engine, and you use it.', detail: `searched ${s.lakehouseSearched.slice(0, 3).join(', ')}` });
  if (b?.activeDestinations !== undefined && b.activeDestinations > 3)
    out.push({ id: 'conductor', name: 'Data Conductor', line: 'You send the right data to the right places.', detail: `${b.activeDestinations} destinations with data` });
  if (s.hoarder)
    out.push({ id: 'hoarder', name: 'Data Hoarder', line: 'Full-fidelity copies land straight in storage, so you always have a compliance copy.', detail: s.hoarder.pairs.slice(0, 3).join(' · ') });
  // App Enthusiast (owner, 2026-12-04): 3+ apps opened in the last 30 days, not counting this app. Ids only (no app names are readable).
  const otherApps = (s.appsOpened ?? []).filter((id) => id !== 'cribl_2026_wrapped');
  if (otherApps.length >= 3)
    out.push({ id: 'apps', name: 'App Enthusiast', line: 'There\'s an app for that, and you opened it.', detail: `${otherApps.length} apps opened: ${otherApps.slice(0, 4).join(', ')}` });
  // Bot Buddy (owner, 2026-12-05; was GOAT-PT): 5+ AI assistant conversations in 30 days.
  if (s.aiUse && s.aiUse.conversations >= 5)
    out.push({ id: 'sidekick', name: 'Bot Buddy', line: 'Your favorite coworker runs on tokens.', detail: `${s.aiUse.conversations} conversations · ${formatBytes(s.aiUse.tokens).value}${formatBytes(s.aiUse.tokens).unit.replace('B', '')} tokens` });
  const aiApps = (s.appsOpened ?? []).filter((id) => id in AI_APPS).map((id) => AI_APPS[id]);
  const aiEvidence = [...(s.aiSources ?? []), ...aiApps];
  if (aiEvidence.length)
    out.push({ id: 'aiagent', name: 'AI Agent', line: 'You keep an eye on your AI, not just your servers.', detail: aiEvidence.slice(0, 3).join(' · ') });
  return out;
}

export function formatBytes(n: number): { value: string; unit: string } {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let i = 0;
  let v = n;
  while (v >= 1000 && i < units.length - 1) {
    v /= 1000;
    i++;
  }
  return { value: v >= 100 ? v.toFixed(0) : v.toFixed(1), unit: units[i] };
}
