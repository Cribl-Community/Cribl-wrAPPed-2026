#!/usr/bin/env node
// Builds test/fixtures/ from raw live captures in ~/wrapped-raw/ (outside the repo).
// Allowlist, not blocklist: each fixture keeps only the fields the readers use, and every
// customer identifier is renamed through one map for the whole run (written to ~/wrapped-raw/id-map.json).
// Run: node scripts/build-fixtures.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAW = join(homedir(), 'wrapped-raw');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'test', 'fixtures');

// ---- Built-in names kept as they are ----
const KEEP_IDS = new Set(['default', 'devnull', 'cribl', 'criblmetrics', 'passthru', 'default_search']);
const LAKE_BUILTIN = /^(cribl_(logs|metrics)|default_(events|logs|metrics|spans))$/;
const keepDataset = (id) => KEEP_IDS.has(id) || LAKE_BUILTIN.test(id) || /_flowlogs$/.test(id) || /^sec_ocsf_/.test(id);
const KEEP_PROVIDERS = new Set(['cribl_edge', 'cribl_leader', 'cribl_meta', 'cribl_s3sample_provider', 'cribl_lake', 'lakehouse']);
const keepProvider = (p) => KEEP_PROVIDERS.has(p) || /_flowlogs$/.test(p);
const KEEP_APPS = new Set(['__cribl_security', 'ai-observability', 'ai-infrastructure', 'cribl_2026_wrapped']);
const KNOWN_ASSISTANTS = new Set(['copilot_editor', 'pipeline-generator-agent', 'kql-agent', 'get_recommended_schemas']);
const SDS = 'sensitive_data_scanner';
// Cribl Detect's own backend log lines: "<component>: <state>[, <reason>]". Product text, not customer data.
const DETECT_MESSAGE = /^[a-z][a-z -]*: [A-Za-z][A-Za-z ,]*$/;

// ---- One rename map for the whole run ----
const map = {};
function rename(kind, raw, prefix = kind) {
  if (raw === undefined || raw === null || raw === '') return raw;
  const s = String(raw);
  const m = (map[kind] ??= {});
  if (!(s in m)) m[s] = `${prefix}_${Object.keys(m).length + 1}`;
  return m[s];
}
const id = (kind, raw) => (KEEP_IDS.has(String(raw)) ? raw : rename(kind, raw));
const groupId = (raw) => id('group', raw);
const datasetId = (raw) => (keepDataset(String(raw)) ? raw : rename('dataset', raw));
const providerId = (raw) => (raw === undefined || keepProvider(String(raw)) ? raw : rename('provider', raw));
const engineId = (raw) => (raw === undefined || raw === null || raw === '' ? raw : rename('engine', raw));
const appId = (raw) => {
  const s = String(raw ?? '');
  if (!s || KEEP_APPS.has(s)) return raw;
  if (s.startsWith('__dev__')) return `__dev__${KEEP_APPS.has(s.slice(7)) ? s.slice(7) : rename('app', s.slice(7))}`;
  return rename('app', s);
};
const channel = (raw) => {
  const slug = String(raw ?? '').replace(/^agent:/, '');
  return `agent:${KNOWN_ASSISTANTS.has(slug) ? slug : rename('assistant', slug)}`;
};
const pipelineId = (raw) => {
  const s = String(raw ?? '');
  if (s.startsWith('pack:')) return `pack:${id('pack', s.slice(5))}`;
  return raw === undefined ? raw : id('pipeline', raw);
};

/** Lake activity names: "<type>:<id>", "<type>:<pack>.<id>", syslog ":tcp"/":udp" suffixes, collector runs. */
function lakeName(kind, raw) {
  if (raw === undefined || raw === null) return raw;
  const m = /^([^:]+):(.*)$/.exec(String(raw));
  if (!m) return id(kind, raw);
  const [, type, restAll] = m;
  if (type === 'collection') return `collection:${rename(kind, restAll)}`;
  const sfx = /:(tcp|udp)$/.exec(restAll);
  const rest = sfx ? restAll.slice(0, -sfx[0].length) : restAll;
  const dot = rest.indexOf('.');
  const body = dot > 0 ? `${id('pack', rest.slice(0, dot))}.${id(kind, rest.slice(dot + 1))}` : id(kind, rest);
  return `${type}:${body}${sfx ? sfx[0] : ''}`;
}

// ---- Pack source: rewritten to a canonical form that keeps its class ----
function packSource(p) {
  const src = String(p.source ?? '');
  if (src.startsWith('group:')) return 'inherited';
  if (/packs\.cribl\.io|marketplace\.cribl\.io|github/i.test(src)) return 'dispensary';
  if (/\.crbl$/i.test(src)) return 'file';
  if (String(p.author ?? '') === 'Cribl, Inc.') return 'preinstalled';
  return 'built';
}
function sanitizePack(p) {
  const pid = id('pack', p.id);
  const src = p.source === undefined ? undefined : String(p.source);
  let source;
  if (src === undefined) source = undefined;
  else if (src.startsWith('group:')) source = `group:${groupId(src.slice(6))}`;
  else if (/packs\.cribl\.io|marketplace\.cribl\.io|github/i.test(src)) source = `https://packs.cribl.io/${pid}.crbl`;
  else if (/\.crbl$/i.test(src)) source = `file:${pid}.crbl`;
  else source = `file:${pid}`;
  const out = pick({ id: pid, source, author: p.author === 'Cribl, Inc.' ? p.author : undefined, disabled: p.disabled });
  if (packSource(p) !== packSource(out)) throw new Error(`pack source class changed for ${p.id}`);
  return out;
}

// ---- Helpers ----
const pick = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
function raw(name) {
  const f = join(RAW, `${name}.json`);
  if (!existsSync(f)) throw new Error(`missing raw capture ${f}`);
  return JSON.parse(readFileSync(f, 'utf8'));
}
const body = (name) => JSON.parse(raw(name).body);
const items = (name) => {
  const b = body(name);
  if (!Array.isArray(b.items)) throw new Error(`${name}: no items`);
  return b.items;
};
const list = (arr) => ({ items: arr, count: arr.length });
const written = {};
const write = (file, text) => { written[file] = text; };
const writeJson = (file, value) => write(file, `${JSON.stringify(value, null, 2)}\n`);

// ---- Config sanitizers ----
const sanitizeGroup = (g) => pick({ id: groupId(g.id), type: g.type, provisioned: g.provisioned, isSearch: g.isSearch });
const sanitizeInput = (i) => pick({
  id: id('input', i.id), type: i.type, disabled: i.disabled,
  connections: Array.isArray(i.connections)
    ? i.connections.map((c) => pick({ output: c.output === undefined ? undefined : id('output', c.output), pipeline: c.pipeline === undefined ? undefined : pipelineId(c.pipeline) }))
    : undefined,
});
const sanitizeOutput = (o) => pick({ id: id('output', o.id), type: o.type, disabled: o.disabled });
const sanitizePipeline = (p) => pick({
  id: pipelineId(p.id),
  conf: { functions: (p.conf?.functions ?? []).map((f) => pick({ id: f.id === SDS ? SDS : undefined, disabled: f.disabled })) },
});
const sanitizeRouteTable = (t) => pick({
  id: id('route', t.id),
  routes: (t.routes ?? []).map((r) => pick({
    name: rename('route', `${t.id}/${r.name ?? r.id}`),
    pipeline: r.pipeline === undefined ? undefined : pipelineId(r.pipeline),
    output: r.output === undefined ? undefined : id('output', r.output),
    disabled: r.disabled,
  })),
});
const sanitizeJob = (j) => pick({ type: j.type, disabled: j.disabled });
const empty = () => ({});

function configFiles(prefix, rawPrefix) {
  writeJson(`${prefix}-inputs.json`, list(items(`${rawPrefix}-inputs`).map(sanitizeInput)));
  writeJson(`${prefix}-outputs.json`, list(items(`${rawPrefix}-outputs`).map(sanitizeOutput)));
  writeJson(`${prefix}-pipelines.json`, list(items(`${rawPrefix}-pipelines`).map(sanitizePipeline)));
  writeJson(`${prefix}-routes.json`, list(items(`${rawPrefix}-routes`).map(sanitizeRouteTable)));
  writeJson(`${prefix}-jobs.json`, list(items(`${rawPrefix}-jobs`).map(sanitizeJob)));
  writeJson(`${prefix}-packs.json`, list(items(`${rawPrefix}-packs`).map(sanitizePack)));
  writeJson(`${prefix}-lookups.json`, list(items(`${rawPrefix}-lookups`).map(empty)));
}

// ---- Lake ----
const LAKE_COLUMNS = {
  'lake-activity-input': { input: (v) => lakeName('input', v), worker_group: groupId, bytes: null, lastSeen: null },
  'lake-activity-output': { output: (v) => lakeName('output', v), worker_group: groupId, bytes: null, lastSeen: null },
  'lake-searches': { n: null },
  'lake-apps': { appId, n: null },
  'lake-ai-assistant': { channel, requests: null, conversations: null, tokens: null },
  'lake-ai-conversations': { conversations: null },
  'lake-detect': {
    message: (v) => (DETECT_MESSAGE.test(String(v)) && String(v).length < 100 ? v : rename('message', v)),
    n: null,
  },
  'lake-lakehouse': null, // d0..dN, set below
  'lake-coverage-logs': { earliest: null },
  'lake-failed-job': {},
  'lake-capped': {},
};

function sanitizeHeader(h) {
  return pick({
    isFinished: h.isFinished, offset: h.offset, limit: h.limit,
    persistedEventCount: h.persistedEventCount, totalEventCount: h.totalEventCount,
    warnings: Array.isArray(h.warnings) ? h.warnings.map((w) => pick({ type: w?.type })) : undefined,
    job: h.job ? pick({ id: h.job.id, status: h.job.status }) : undefined,
  });
}
function lakeFile(name, rawName = name) {
  const r = raw(rawName);
  if (r.status !== 200) throw new Error(`${rawName}: status ${r.status}`);
  const [head, ...rows] = r.body.split('\n').filter((l) => l.trim() !== '').map((l) => JSON.parse(l));
  let cols = LAKE_COLUMNS[name];
  if (cols === null) cols = Object.fromEntries(Object.keys(rows[0] ?? {}).filter((k) => /^d\d+$/.test(k)).map((k) => [k, null]));
  const out = rows.map((row) => {
    const o = {};
    for (const [k, fn] of Object.entries(cols)) if (k in row) o[k] = fn ? fn(row[k]) : row[k];
    return o;
  });
  write(`${name}.ndjson`, [sanitizeHeader(head), ...out].map((x) => JSON.stringify(x)).join('\n') + '\n');
}

// ---- Build ----
if (!existsSync(RAW)) throw new Error(`no raw captures at ${RAW}`);

// Groups first so group ids number in listing order.
writeJson('master-groups.json', list(items('master-groups').map(sanitizeGroup)));
writeJson('stream-ai-groups.json', list(items('stream-ai-groups').map(sanitizeGroup)));
writeJson('summary-workers-worker.json', body('summary-workers-worker'));
writeJson('summary-workers-edge.json', body('summary-workers-edge'));
writeJson('licenses-usage.json', list(items('licenses-usage').map((u) => pick({ startTime: u.startTime, inBytes: u.inBytes, outBytes: u.outBytes }))));

configFiles('group', 'group');
configFiles('edge-group', 'edge-group');
writeJson('pack-inputs.json', list(items('pack-inputs--ata').map(sanitizeInput)));
writeJson('pack-outputs.json', list(items('pack-outputs--ata').map(sanitizeOutput)));

writeJson('search-datasets.json', list(items('search-datasets').map((d) => pick({
  id: datasetId(d.id), type: d.type, provider: providerId(d.provider),
  engine: engineId(d.engine), engineDeleted: d.engineDeleted, managedBy: engineId(d.managedBy),
}))));
writeJson('search-dashboards.json', list(items('search-dashboards').map((d) => pick({ disabled: d.disabled }))));
writeJson('search-saved.json', list(items('search-saved').map((s) => {
  const n = s.schedule?.notifications;
  return pick({
    lib: s.lib,
    schedule: s.schedule ? pick({ notifications: n ? pick({ disabled: n.disabled, items: Array.isArray(n.items) ? n.items.map(empty) : undefined }) : undefined }) : undefined,
  });
})));
writeJson('search-notebooks.json', list(items('search-notebooks').map(empty)));
writeJson('search-engines.json', list(items('search-engines').map(empty)));
writeJson('search-packs.json', list(items('search-packs').map(sanitizePack)));
writeJson('search-lookups.json', list(items('search-lookups').map(empty)));
writeJson('lake-datasets.json', list(items('lake-datasets').map((d) => ({ id: datasetId(d.id) }))));
writeJson('lakehouses.json', list(items('lakehouses').map(empty)));

{
  const c = items('version-count-path')[0]?.count;
  if (typeof c !== 'number') throw new Error('version-count: no number');
  writeJson('version-count.json', { items: [{ count: c }], count: 1 });
}
writeJson('settings-insights.json', list(items('settings-insights').map((s) => ({ insights: pick({ enabled: s.insights?.enabled }) }))));
writeJson('ai-disabled.json', pick({ disabled: body('ai-disabled').disabled }));
writeJson('metrics-query-top.json', {
  results: body('metrics-query-top').results.map((r) => pick({ bytes: r.bytes, input: r.input === undefined ? undefined : lakeName('input', r.input) })),
});
// Same body with total.out_bytes split by output. The reply has no group dimension (splitBys is output only).
writeJson('metrics-query-top-output.json', {
  results: body('metrics-query-top-output').results.map((r) => pick({ bytes: r.bytes, output: r.output === undefined ? undefined : lakeName('output', r.output) })),
});
{
  const r = raw('kv-missing');
  writeJson('kv-missing.json', { status: r.status, body: pick({ status: JSON.parse(r.body).status }) });
}

// Search start replies (every start reply seen was queued, including the fastest query) and results.
writeJson('search-start.json', ['lake-activity-input.start', 'probe-print.start'].map((n) => sanitizeHeader(body(n))));
for (const name of Object.keys(LAKE_COLUMNS)) {
  if (name === 'lake-failed-job') lakeFile(name, 'probe-fail-slashers');
  else lakeFile(name);
}
// A syntax error is rejected at the start call (HTTP 400, no job), so it is a status-and-body fixture.
{
  const r = raw('lake-failed-job.start');
  writeJson('lake-syntax-error.json', { status: r.status, body: pick({ status: JSON.parse(r.body).status }) });
}

// ---- Leak check: no original identifier or person/tenant string survives ----
const sensitive = new Set(['auth0|']);
const PERSON_KEY = /^(display)?(created|modified|updated)By$|^author(_name|_email)?$|^owner$|^user(name|Id)?$|email|^to$|^tenantId$/i;
function collect(v, key) {
  if (typeof v === 'string') {
    if (key && PERSON_KEY.test(key) && v !== 'Cribl, Inc.' && v.length >= 4) sensitive.add(v);
    try { if (/^[[{]/.test(v)) collect(JSON.parse(v)); } catch { /* not JSON */ }
  } else if (Array.isArray(v)) v.forEach((x) => collect(x, key));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) collect(x, k);
}
for (const f of readdirSync(RAW).filter((f) => f.endsWith('.json') && f !== 'id-map.json')) {
  const r = JSON.parse(readFileSync(join(RAW, f), 'utf8'));
  for (const line of String(r.body ?? '').split('\n')) { try { collect(JSON.parse(line)); } catch { /* skip */ } }
}
const tokens = (s) => s.split(/[^A-Za-z0-9_-]+/).filter(Boolean);
const originals = new Set();
for (const m of Object.values(map)) for (const k of Object.keys(m)) for (const t of tokens(k)) if (t.length >= 4) originals.add(t);
const KEPT_TOKENS = new Set(['default', 'devnull', 'cribl', 'criblmetrics', 'passthru', 'default_search']);
const leaks = [];
for (const [file, text] of Object.entries(written)) {
  for (const s of sensitive) if (text.includes(s)) leaks.push(`${file}: person/tenant string`);
  const fileTokens = new Set(tokens(text));
  for (const t of originals) if (fileTokens.has(t) && !KEPT_TOKENS.has(t) && !/^(group|input|output|pipeline|pack|dataset|route|app|assistant|engine|provider|message)_\d+$/.test(t)) leaks.push(`${file}: ${t}`);
}

// Tokens that are also allowlisted keys, types or Cribl words can collide with an original id; list them for review.
const ALLOWED_COLLISIONS = new Set(['type', 'items', 'count', 'input', 'output', 'http', 'syslog', 'file', 'collection', 'cribl_http', 'cribl_lake', 'cribl_tcp', 'datagen', 'router', 'webhook', 'elastic', 'splunk', 'splunk_hec', 'tcpjson', 'open_telemetry', 'appscope']);
const realLeaks = leaks.filter((l) => !ALLOWED_COLLISIONS.has(l.split(': ')[1]));
if (realLeaks.length) {
  console.error('LEAK CHECK FAILED:\n' + [...new Set(realLeaks)].join('\n'));
  process.exit(1);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [file, text] of Object.entries(written)) writeFileSync(join(OUT, file), text);
writeFileSync(join(RAW, 'id-map.json'), `${JSON.stringify(map, null, 2)}\n`);
console.log(`wrote ${Object.keys(written).length} fixtures to ${OUT}; id map at ${join(RAW, 'id-map.json')}`);
if (leaks.length) console.log(`token collisions allowed (types/keys, not ids): ${[...new Set(leaks.map((l) => l.split(': ')[1]))].join(', ')}`);
