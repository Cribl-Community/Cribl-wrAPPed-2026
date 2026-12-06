import { DAY, FULL_COVERAGE_DAYS, SEARCH_DEADLINE_MS, SEARCH_LIMIT, SEARCH_POLL_MS, YEAR_END, YEAR_START } from '../config';
import { ShapeError } from './client';
import type { ApiClient } from './client';
import { coverage } from './queries';

/** Epoch ms. */
export interface Range { earliest: number; latest: number }

export type LakeErrorKind = 'no-job' | 'failed' | 'incomplete' | 'timeout' | 'truncated';

export class LakeError extends Error {
  kind: LakeErrorKind;
  constructor(kind: LakeErrorKind) {
    super(`lake search ${kind}`);
    this.name = 'LakeError';
    this.kind = kind;
  }
}

/** The last 30 days, clipped to 2026. */
export function activityRange(now: number): Range | undefined {
  const latest = Math.min(now, YEAR_END);
  const earliest = Math.max(YEAR_START, latest - 30 * DAY);
  return earliest >= latest ? undefined : { earliest, latest };
}

export interface SearchOpts {
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  limit?: number;
  deadlineMs?: number;
  pollMs?: number;
}

const SG = '/m/default_search';

interface ResultsHeader {
  isFinished?: unknown;
  persistedEventCount?: unknown;
  totalEventCount?: unknown;
  warnings?: unknown;
  job?: { status?: unknown };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function parseResults(text: string, path: string): { header: ResultsHeader; rows: Record<string, unknown>[] } {
  const lines = text.split('\n').filter((l) => l.trim() !== '');
  let parsed: unknown[];
  try {
    parsed = lines.map((l) => JSON.parse(l) as unknown);
  } catch {
    throw new ShapeError(path);
  }
  const [header, ...rows] = parsed;
  if (!isObject(header) || !rows.every(isObject)) throw new ShapeError(path);
  return { header: header as ResultsHeader, rows: rows as Record<string, unknown>[] };
}

/**
 * Runs a Lake search and returns its rows only when the result is complete.
 * Throws LakeError for a missing job, a failed job, capped or warned results, rows at the limit, or a timeout.
 */
export async function runSearch(c: ApiClient, query: string, range: Range, o: SearchOpts): Promise<Record<string, unknown>[]> {
  const limit = o.limit ?? SEARCH_LIMIT;
  const deadlineMs = o.deadlineMs ?? SEARCH_DEADLINE_MS;
  const pollMs = o.pollMs ?? SEARCH_POLL_MS;
  const started = o.now();

  const qs = new URLSearchParams({
    query,
    earliest: String(Math.floor(range.earliest / 1000)),
    latest: String(Math.floor(range.latest / 1000)),
    limit: String(limit),
  });
  const start = await c.getJson<unknown>(`${SG}/search/query?${qs}`);
  const job = isObject(start) ? start.job : undefined;
  const id = isObject(job) ? job.id : undefined;
  if (typeof id !== 'string' || id === '') throw new LakeError('no-job');

  const path = `${SG}/search/jobs/${encodeURIComponent(id)}/results?limit=${limit}&offset=0`;
  for (;;) {
    const { header, rows } = parseResults(await c.getText(path), path);
    const status = header.job?.status;
    if (status === 'failed' || status === 'canceled') throw new LakeError('failed');
    if (header.isFinished === true) {
      if (status !== 'completed') throw new LakeError('failed');
      const warnings = header.warnings;
      const warned = warnings !== undefined && !(Array.isArray(warnings) && warnings.length === 0);
      if (typeof header.persistedEventCount !== 'number' || header.persistedEventCount !== header.totalEventCount || warned)
        throw new LakeError('incomplete');
      if (rows.length >= limit) throw new LakeError('truncated');
      return rows;
    }
    if (o.now() - started >= deadlineMs) throw new LakeError('timeout');
    await (c.deadline ? Promise.race([o.sleep(pollMs), c.deadline]) : o.sleep(pollMs));
  }
}

/** A min(_time) value in epoch ms, or undefined. Values below 1e12 are epoch seconds. */
function toMs(v: unknown): number | undefined {
  if (v === null || v === undefined || v === '') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return n < 1e12 ? n * 1000 : n;
}

const earliestOf = (rows: Record<string, unknown>[]): number | undefined =>
  rows.length ? toMs(rows[0].earliest) : undefined;

/**
 * Days of history the dataset holds within range: 0..30. Data in the first 2 days (the head probe)
 * reports 30 (ruling R4), and so does >= FULL_COVERAGE_DAYS.
 */
export async function coverageDays(
  c: ApiClient,
  dataset: 'cribl_logs' | 'cribl_metrics',
  range: Range,
  o: SearchOpts,
): Promise<number> {
  const q = coverage(dataset);
  const head: Range = { earliest: range.earliest, latest: Math.min(range.latest, range.earliest + 2 * DAY) };
  let earliest = earliestOf(await runSearch(c, q, head, o));
  // Data in the first 2 days of the range is full coverage (ruling R4). (A probe only finds rows in
  // its own range; the bound guards a reply that ignored it.)
  if (earliest !== undefined && earliest <= head.latest) return 30;
  if (head.latest < range.latest) earliest = earliestOf(await runSearch(c, q, range, o));
  if (earliest === undefined) return 0;
  const days = Math.max(0, Math.round((range.latest - Math.max(earliest, range.earliest)) / DAY));
  return days >= FULL_COVERAGE_DAYS ? 30 : days;
}
