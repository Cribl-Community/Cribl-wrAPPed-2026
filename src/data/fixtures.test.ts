import { describe, expect, it } from 'vitest';
import { fixtureNames, fixtureText } from '../../test/helpers/fixtures';

// Keys any fixture may hold (the readers' fields, plus search result headers).
const BASE_KEYS = new Set([
  'items', 'id', 'type', 'disabled', 'source', 'author', 'provider', 'engine', 'engineDeleted', 'managedBy', 'lib',
  'provisioned', 'isSearch',
  'connections', 'output', 'pipeline', 'routes', 'name', 'conf', 'functions',
  'schedule', 'notifications',
  'startTime', 'inBytes', 'outBytes', 'count', 'insights', 'enabled',
  'isFinished', 'offset', 'limit', 'persistedEventCount', 'totalEventCount', 'warnings', 'job', 'status',
]);

// Lake row columns: only what each query's summarize produces.
const LAKE_COLUMNS: Record<string, string[]> = {
  'lake-activity-input.ndjson': ['input', 'worker_group', 'bytes', 'lastSeen'],
  'lake-activity-output.ndjson': ['output', 'worker_group', 'bytes', 'lastSeen'],
  'lake-searches.ndjson': ['n'],
  'lake-apps.ndjson': ['appId', 'n'],
  'lake-ai-assistant.ndjson': ['channel', 'requests', 'conversations', 'tokens'],
  'lake-ai-conversations.ndjson': ['conversations'],
  'lake-detect.ndjson': ['message', 'n'],
  'lake-lakehouse.ndjson': ['d0', 'd1', 'd2'],
  'lake-coverage-logs.ndjson': ['earliest'],
  'lake-failed-job.ndjson': [],
  'lake-capped.ndjson': [],
};

// Extra keys allowed in one file only.
const FILE_KEYS: Record<string, string[]> = {
  'metrics-query-top.json': ['results', 'bytes', 'input'],
  'metrics-query-top-output.json': ['results', 'bytes'],
  'kv-missing.json': ['body'],
  'lake-syntax-error.json': ['body'],
};

const RENAMED = '(group|input|output|pipeline|pack|dataset|route|app|assistant)_\\d+';
const BUILTIN = '(default|devnull|cribl|criblmetrics|passthru|default_search|sensitive_data_scanner'
  + '|cribl_(logs|metrics)|default_(events|logs|metrics|spans)|[a-z0-9_]+_flowlogs|sec_ocsf_[a-z0-9_]+'
  + '|__cribl_security|ai-observability|ai-infrastructure|cribl_2026_wrapped'
  + '|copilot_editor|pipeline-generator-agent|kql-agent|get_recommended_schemas)';
const NAME = `(${RENAMED}|${BUILTIN})`;
// Plain id, "pack:<pack>" pipeline, "agent:<slug>", or a Lake name "<type>:[<pack>.]<id>[:tcp|:udp]".
const ID_VALUE = new RegExp(`^(__dev__)?(${NAME}|pack:${NAME}|agent:${NAME}|[a-z0-9_]+:(${NAME}\\.)?${NAME}(:(tcp|udp))?)$`);

// Keys whose values are identifiers. job.id (a search job id) is exempt; the walk skips it by path.
const ID_KEYS = new Set(['id', 'worker_group', 'input', 'output', 'pipeline', 'appId', 'channel', 'name']);
// Engine and provider names are renamed too, except the built-in providers.
const OTHER_IDS: Record<string, RegExp> = {
  engine: /^engine_\d+$/,
  managedBy: /^engine_\d+$/,
  provider: /^(provider_\d+|cribl_edge|cribl_leader|cribl_meta|cribl_s3sample_provider|cribl_lake|lakehouse|[a-z0-9_]+_flowlogs)$/,
};
// Cribl Detect's own backend log lines are product text; they are the only free text the rules need.
const DETECT_MESSAGE = /^[a-z][a-z -]*: [A-Za-z][A-Za-z ,]*$/;

interface Problem { file: string; path: string; why: string }

function parse(file: string): unknown[] {
  const text = fixtureText(file);
  if (file.endsWith('.ndjson')) return text.split('\n').filter((l) => l.trim() !== '').map((l) => JSON.parse(l) as unknown);
  return [JSON.parse(text) as unknown];
}

function walk(file: string, value: unknown, path: string, problems: Problem[], rowKeys?: Set<string>): void {
  const allowed = new Set([...BASE_KEYS, ...(FILE_KEYS[file] ?? []), ...(rowKeys ?? [])]);
  if (Array.isArray(value)) {
    value.forEach((v, i) => walk(file, v, `${path}[${i}]`, problems, rowKeys));
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      const p = path ? `${path}.${k}` : k;
      if (!allowed.has(k)) problems.push({ file, path: p, why: 'key not allowlisted' });
      if (ID_KEYS.has(k) && !/(^|\.)job\.id$/.test(p) && typeof v === 'string' && !ID_VALUE.test(v))
        problems.push({ file, path: p, why: `identifier not renamed: ${v}` });
      if (k in OTHER_IDS && typeof v === 'string' && !OTHER_IDS[k].test(v))
        problems.push({ file, path: p, why: `name not renamed: ${v}` });
      if (k === 'message' && file === 'lake-detect.ndjson') {
        if (typeof v !== 'string' || !DETECT_MESSAGE.test(v)) problems.push({ file, path: p, why: 'not a Cribl Detect message' });
        continue;
      }
      walk(file, v, p, problems, rowKeys);
    }
    return;
  }
  if (typeof value === 'string') {
    if (value.includes('@')) problems.push({ file, path, why: 'contains @' });
    if (value.includes('cribl.cloud')) problems.push({ file, path, why: 'contains cribl.cloud' });
    if (/\s/.test(value) && value.length > 40) problems.push({ file, path, why: 'free text' });
  }
}

describe('fixtures', () => {
  it('fixtures hold only allowlisted fields and renamed ids', () => {
    const names = fixtureNames();
    expect(names.length).toBeGreaterThan(40);
    const problems: Problem[] = [];
    for (const file of names) {
      const docs = parse(file);
      if (file.endsWith('.ndjson')) {
        const cols = LAKE_COLUMNS[file];
        expect(cols, `${file} has no column list`).toBeDefined();
        const [header, ...rows] = docs;
        walk(file, header, '', problems);
        rows.forEach((r, i) => walk(file, r, `row${i}`, problems, new Set(cols)));
      } else {
        walk(file, docs[0], '', problems);
      }
    }
    expect(problems).toEqual([]);
  });

  it('lake fixtures keep their header shape', () => {
    for (const file of fixtureNames().filter((f) => f.endsWith('.ndjson'))) {
      const [header] = parse(file) as { isFinished?: unknown; job?: { id?: unknown; status?: unknown } }[];
      expect(header.isFinished, file).toBe(true);
      expect(typeof header.job?.id, file).toBe('string');
      expect(typeof header.job?.status, file).toBe('string');
    }
  });
});
