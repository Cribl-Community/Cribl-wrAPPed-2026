// THROWAWAY SPIKE (design doc, 2026-12-05). Delete before the real build.
//
// Proves, on the installed app, what the daily stats cache depends on:
//   1. a scheduled call (no signed-in user) gets the policies.yml grants;
//   2. it can run a Lake search and poll it to completion;
//   3. it can write the app KV store and read it back (and the page can read it);
//   4. whether searches it runs carry an app id in the search audit log
//      (checked one run later, because cribl_logs lags a few minutes).
//
// It only reads Cribl config. Its one write is the app's own KV key `spike/last`.
// It never returns or logs raw log rows, user names, tokens or header values.

const API = '/api/v1';
const SG = '/m/default_search';
const KEY = 'spike/last';
const DEADLINE_MS = 240_000;

type Step = { ok: boolean; ms: number; status?: number; note?: string; [k: string]: unknown };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function timed<T extends object>(fn: () => Promise<T>): Promise<Step & T> {
  const t0 = Date.now();
  try {
    const r = await fn();
    return { ok: true, ms: Date.now() - t0, ...r } as Step & T;
  } catch (e) {
    return { ok: false, ms: Date.now() - t0, note: String((e as Error)?.message ?? e).slice(0, 2500) } as Step & T;
  }
}

type Starter = { name: string; start: (query: string, earliest: string) => Promise<Response> };

/** Ways to start a search. The frontend's GET /search/query returned 500 from the backend, so try several. */
const STARTERS: Starter[] = [
  {
    name: 'GET /m/default_search/search/query',
    start: (query, earliest) =>
      fetch(`${API}${SG}/search/query?${new URLSearchParams({ query, earliest, latest: 'now', limit: '100' })}`),
  },
  {
    name: 'POST /m/default_search/search/jobs',
    start: (query, earliest) =>
      fetch(`${API}${SG}/search/jobs`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query, earliest, latest: 'now' }),
      }),
  },
  {
    name: 'GET /search/query (no group prefix)',
    start: (query, earliest) =>
      fetch(`${API}/search/query?${new URLSearchParams({ query, earliest, latest: 'now', limit: '100' })}`),
  },
];

/** Error bodies are platform messages, not customer data; keep them short. */
const short = (t: string) => t.replace(/\s+/g, ' ').slice(0, 300);

let workingStarter: Starter | undefined;
const workingStarterName = () => workingStarter?.name;

/** Runs a Lake search and polls the NDJSON results until finished or the deadline. */
async function search(query: string, earliest: string, until: number) {
  const attempts: { via: string; status?: number; error?: string }[] = [];
  let jobId: string | undefined;
  let first: any;
  for (const st of workingStarter ? [workingStarter] : STARTERS) {
    const a: (typeof attempts)[number] = { via: st.name };
    attempts.push(a);
    try {
      const res = await st.start(query, earliest);
      a.status = res.status;
      const text = await res.text();
      if (!res.ok) { a.error = short(text); continue; }
      first = JSON.parse(text);
      jobId = first?.job?.id ?? first?.items?.[0]?.id ?? first?.id;
      if (!jobId) { a.error = 'no job id in: ' + short(text); continue; }
      workingStarter = st;
      break;
    } catch (e) {
      a.error = short(String((e as Error)?.message ?? e));
    }
  }
  if (!jobId) throw new Error('no way to start a search worked: ' + JSON.stringify(attempts));
  let head: any = first?.job ? first : {};
  let rows: any[] = [];
  let polls = 0;
  while (!head?.isFinished && Date.now() < until) {
    await sleep(2000);
    polls++;
    const r = await fetch(`${API}${SG}/search/jobs/${encodeURIComponent(jobId)}/results?limit=100`);
    if (!r.ok) throw new Error(`search results → ${r.status}: ${short(await r.text())}`);
    const lines = (await r.text()).split('\n').filter(Boolean).map((l) => JSON.parse(l));
    head = lines[0];
    rows = lines.slice(1);
  }
  if (!head?.isFinished) throw new Error(`search not finished by deadline (job ${jobId})`);
  return { jobId, via: workingStarter?.name, attempts, polls, rows };
}

/** KV paths the backend might need; the docs only describe the frontend's rewritten form. */
function kvCandidates(appId: string) {
  return [`${API}/a/${appId}/kvstore/${KEY}`, `${API}/kvstore/${KEY}`];
}

type KvEncoding = { name: string; headers: Record<string, string>; body: (v: unknown) => string };

/** A JSON body came back as "[object Object]", so the store may expect a string value. */
const ENCODINGS: KvEncoding[] = [
  { name: 'text/plain, JSON text', headers: { 'content-type': 'text/plain' }, body: (v) => JSON.stringify(v) },
  { name: 'application/json, JSON string', headers: { 'content-type': 'application/json' }, body: (v) => JSON.stringify(JSON.stringify(v)) },
  { name: 'application/json, object', headers: { 'content-type': 'application/json' }, body: (v) => JSON.stringify(v) },
];

/** Reads a KV value back into an object, whatever shape the store returns. */
function decode(text: string): any {
  let v: any = text;
  for (let i = 0; i < 3 && typeof v === 'string'; i++) {
    try { v = JSON.parse(v); } catch { break; }
  }
  if (v && typeof v === 'object' && 'value' in v && Object.keys(v).length <= 3) return decode(typeof v.value === 'string' ? v.value : JSON.stringify(v.value));
  return v;
}

async function kvWriteRead(appId: string, value: { runAt: string }) {
  const tried: { path: string; encoding: string; put?: number; get?: number; match?: boolean; readBack?: string }[] = [];
  for (const path of kvCandidates(appId)) {
    for (const enc of ENCODINGS) {
      const t: (typeof tried)[number] = { path: path.replace(appId, '{appId}'), encoding: enc.name };
      tried.push(t);
      try {
        const put = await fetch(path, { method: 'PUT', headers: enc.headers, body: enc.body(value) });
        t.put = put.status;
        if (!put.ok) continue;
        const get = await fetch(path);
        t.get = get.status;
        const text = await get.text();
        t.readBack = text.slice(0, 60);
        t.match = decode(text)?.runAt === value.runAt;
        if (t.match) return { workingPath: t.path, workingEncoding: enc.name, tried };
      } catch {
        t.put ??= -1;
      }
    }
  }
  throw new Error(`no KV path and encoding worked: ${JSON.stringify(tried)}`);
}

async function kvReadPrevious(appId: string) {
  for (const path of kvCandidates(appId)) {
    try {
      const r = await fetch(path);
      if (!r.ok) continue;
      const v = decode(await r.text());
      return v as { runAt?: string; search?: { jobId?: string } };
    } catch {
      /* try next */
    }
  }
  return undefined;
}

export async function onRequest(request: Request, context: { appId: string }): Promise<Response> {
  const started = Date.now();
  const until = started + DEADLINE_MS;
  const appId = context?.appId ?? 'unknown';

  // Who called: schedule (POST with a JSON body) or a person (GET). Header names only, never values.
  let bodyKeys: string[] = [];
  try {
    const text = request.method === 'POST' ? await request.text() : '';
    bodyKeys = text ? Object.keys(JSON.parse(text) ?? {}) : [];
  } catch {
    bodyKeys = ['<not json>'];
  }
  const caller = {
    method: request.method,
    bodyKeys,
    headerNames: [...request.headers.keys()].sort(),
    contextKeys: Object.keys(context ?? {}),
  };

  // 1. A policies.yml-gated GET.
  const policyGet = await timed(async () => {
    const r = await fetch(`${API}/master/groups`);
    const j = r.ok ? await r.json() : undefined;
    return { status: r.status, groups: Array.isArray(j?.items) ? j.items.length : undefined };
  });

  // Previous run (for the delayed audit check).
  const previous = await kvReadPrevious(appId);

  // 2. A Lake search, polled to completion.
  const lake = await timed(async () => {
    const { jobId, polls, rows } = await search('dataset="cribl_logs" | summarize n=count()', '-1h', until);
    return { jobId, via: workingStarterName(), polls, cribl_logs_last_hour: Number(rows[0]?.n ?? NaN) };
  });

  // 4. Did the previous run's search carry an app id? Counts and app id only, never raw rows.
  const audit = previous?.search?.jobId
    ? await timed(async () => {
        const id = previous.search!.jobId!.replace(/[^A-Za-z0-9_.-]/g, '');
        const { rows } = await search(
          `dataset="cribl_logs" channel=="SearchAuditLogger" | where _raw has "${id}" | summarize n=count() by app=tostring(stats.appId), t=tostring(stats.type), msg=message`,
          '-2h',
          until,
        );
        return { previousJobId: id, previousRunAt: previous.runAt, auditRows: rows };
      })
    : { ok: false, ms: 0, note: 'no previous run yet; checked on the next run' };

  const result = {
    spike: 'cribl_2026_wrapped backend spike',
    runAt: new Date(started).toISOString(),
    appId,
    caller,
    policyGet,
    search: lake,
    audit,
    totalMs: 0,
  };
  result.totalMs = Date.now() - started;

  // 3. KV write and read back.
  const kv = await timed(() => kvWriteRead(appId, result));
  const full = { ...result, kv, totalMs: Date.now() - started };

  // One summary line for the backend logs (no raw rows, no secrets).
  console.log(
    `[wrapped-spike] method=${caller.method} policyGet=${policyGet.ok ? policyGet.status : 'fail'} ` +
      `search=${lake.ok ? 'ok' : 'fail'} audit=${audit.ok ? 'ok' : 'n/a'} kv=${kv.ok ? 'ok' : 'fail'} totalMs=${full.totalMs}`,
  );

  return new Response(JSON.stringify(full, null, 2), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}
