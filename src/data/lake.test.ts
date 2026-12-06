import { describe, expect, it } from 'vitest';
import { DAY, YEAR_END, YEAR_START } from '../config';
import { ApiError } from './client';
import type { ApiClient } from './client';
import { LakeError, activityRange, coverageDays, runSearch } from './lake';
import type { Range } from './lake';
import { reasonOf } from './types';

interface Header {
  isFinished: boolean;
  status?: string;
  persisted?: number;
  total?: number;
  warnings?: unknown[];
}

const ndjson = (h: Header, rows: unknown[] = []) => {
  const persisted = h.persisted ?? rows.length;
  const header = {
    isFinished: h.isFinished,
    offset: 0,
    persistedEventCount: persisted,
    totalEventCount: h.total ?? persisted,
    job: { id: 'j1', status: h.status ?? (h.isFinished ? 'completed' : 'running') },
    ...(h.warnings ? { warnings: h.warnings } : {}),
  };
  return [header, ...rows].map((l) => JSON.stringify(l)).join('\n') + '\n';
};

/** A scripted client: getJson answers the start call; getText answers result polls in order (last repeats). */
function fakeClient(start: unknown, results: (string | Error)[], deadline?: Promise<never>) {
  const paths: string[] = [];
  const queue = [...results];
  const c: ApiClient = {
    getJson: <T>(path: string) => { paths.push(path); return Promise.resolve(start as T); },
    getText: (path: string) => {
      paths.push(path);
      const r = queue.length > 1 ? queue.shift()! : queue[0];
      return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
    },
    postJson: () => Promise.reject(new Error('unused')),
    putText: () => Promise.reject(new Error('unused')),
    deadline,
  };
  return { c, paths };
}

function autoClock(start = 0) {
  let now = start;
  return { now: () => now, sleep: (ms: number) => { now += ms; return Promise.resolve(); } };
}

const started = { job: { id: 'j1' } };
const range: Range = { earliest: Date.UTC(2026, 10, 6), latest: Date.UTC(2026, 11, 6) };

const kindOf = async (p: Promise<unknown>) => {
  const e = await p.then(() => undefined, (x: unknown) => x);
  expect(e).toBeInstanceOf(LakeError);
  return (e as LakeError).kind;
};

describe('activityRange', () => {
  it('30 days back from now', () => {
    expect(activityRange(Date.UTC(2026, 11, 6))).toEqual({ earliest: Date.UTC(2026, 10, 6), latest: Date.UTC(2026, 11, 6) });
  });
  it('caps latest at YEAR_END', () => {
    expect(activityRange(Date.UTC(2027, 1, 1))).toEqual({ earliest: YEAR_END - 30 * DAY, latest: YEAR_END });
  });
  it('floors earliest at YEAR_START', () => {
    expect(activityRange(Date.UTC(2026, 0, 10))).toEqual({ earliest: YEAR_START, latest: Date.UTC(2026, 0, 10) });
  });
  it('undefined before the year starts', () => {
    expect(activityRange(Date.UTC(2025, 11, 31))).toBeUndefined();
    expect(activityRange(YEAR_START)).toBeUndefined();
  });
});

describe('runSearch', () => {
  it('complete empty result is []', async () => {
    const { c } = fakeClient(started, [ndjson({ isFinished: true })]);
    expect(await runSearch(c, 'q', range, autoClock())).toEqual([]);
  });

  it('always fetches results even when the start reply says finished', async () => {
    const start = { isFinished: true, job: { id: 'j1', status: 'completed' }, persistedEventCount: 1, totalEventCount: 1 };
    const { c, paths } = fakeClient(start, [ndjson({ isFinished: true }, [{ n: 7 }])]);
    expect(await runSearch(c, 'q', range, autoClock())).toEqual([{ n: 7 }]);
    expect(paths).toHaveLength(2);
    expect(paths[1]).toBe('/m/default_search/search/jobs/j1/results?limit=1000&offset=0');
  });

  it('polls until finished and parses NDJSON rows', async () => {
    const clock = autoClock();
    const { c, paths } = fakeClient(started, [
      ndjson({ isFinished: false }),
      ndjson({ isFinished: false }, [{ a: 1 }]),
      ndjson({ isFinished: true }, [{ a: 1 }, { a: 2 }]),
    ]);
    expect(await runSearch(c, 'q', range, { ...clock, pollMs: 500 })).toEqual([{ a: 1 }, { a: 2 }]);
    expect(paths).toHaveLength(4);
    expect(clock.now()).toBe(1000);
  });

  it('failed job', async () => {
    const { c } = fakeClient(started, [ndjson({ isFinished: true, status: 'failed' })]);
    expect(await kindOf(runSearch(c, 'q', range, autoClock()))).toBe('failed');
  });

  it('no job id', async () => {
    const { c } = fakeClient({}, [ndjson({ isFinished: true })]);
    expect(await kindOf(runSearch(c, 'q', range, autoClock()))).toBe('no-job');
  });

  it('capped below limit', async () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({ i }));
    const { c } = fakeClient(started, [ndjson({ isFinished: true, persisted: 50, total: 900 }, rows)]);
    expect(await kindOf(runSearch(c, 'q', range, { ...autoClock(), limit: 1000 }))).toBe('incomplete');
  });

  it('truncation warning', async () => {
    const { c } = fakeClient(started, [ndjson({ isFinished: true, warnings: [{ message: 'truncated by service limits' }] }, [{ a: 1 }])]);
    expect(await kindOf(runSearch(c, 'q', range, autoClock()))).toBe('incomplete');
  });

  it('empty warnings are fine', async () => {
    const { c } = fakeClient(started, [ndjson({ isFinished: true, warnings: [] }, [{ a: 1 }])]);
    expect(await runSearch(c, 'q', range, autoClock())).toEqual([{ a: 1 }]);
  });

  it('rows at limit are truncated', async () => {
    const { c } = fakeClient(started, [ndjson({ isFinished: true }, [{ a: 1 }, { a: 2 }, { a: 3 }])]);
    expect(await kindOf(runSearch(c, 'q', range, { ...autoClock(), limit: 3 }))).toBe('truncated');
  });

  it('never finished times out', async () => {
    const clock = autoClock();
    const { c } = fakeClient(started, [ndjson({ isFinished: false })]);
    expect(await kindOf(runSearch(c, 'q', range, clock))).toBe('timeout');
    expect(clock.now()).toBeGreaterThanOrEqual(120_000);
    expect(clock.now()).toBeLessThan(125_000);
  });

  it('sends epoch seconds', async () => {
    const { c, paths } = fakeClient(started, [ndjson({ isFinished: true })]);
    await runSearch(c, 'dataset="x" | limit 1', activityRange(Date.UTC(2026, 11, 6))!, autoClock());
    const url = new URL('https://h' + paths[0]);
    expect(url.pathname).toBe('/m/default_search/search/query');
    expect(url.searchParams.get('earliest')).toBe('1793923200');
    expect(url.searchParams.get('latest')).toBe('1796515200');
    expect(url.searchParams.get('limit')).toBe('1000');
    expect(url.searchParams.get('query')).toBe('dataset="x" | limit 1');
  });

  it('a client deadline mid-poll surfaces as ApiError(0)', async () => {
    const { c } = fakeClient(started, [ndjson({ isFinished: false }), new ApiError(0, '/r')]);
    const e = await runSearch(c, 'q', range, autoClock()).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(reasonOf(e)).toBe('deadline');
  });

  it('a poll wait loses to the client deadline', async () => {
    const deadline = Promise.reject(new ApiError(0, 'deadline'));
    deadline.catch(() => {});
    const { c } = fakeClient(started, [ndjson({ isFinished: false })], deadline);
    const never = { now: () => 0, sleep: () => new Promise<void>(() => {}) };
    await expect(runSearch(c, 'q', range, never)).rejects.toMatchObject({ status: 0 });
  });
});

describe('coverageDays', () => {
  const sec = (ms: number) => Math.floor(ms / 1000);

  it('data in the first 2 days is full coverage (30)', async () => {
    const { c, paths } = fakeClient(started, [ndjson({ isFinished: true }, [{ earliest: sec(range.earliest + 3600_000) }])]);
    expect(await coverageDays(c, 'cribl_metrics', range, autoClock())).toBe(30);
    const url = new URL('https://h' + paths[0]);
    expect(url.searchParams.get('query')).toBe('dataset="cribl_metrics" | summarize earliest=min(_time)');
    expect(Number(url.searchParams.get('latest'))).toBe(sec(range.earliest + 2 * DAY));
    expect(paths).toHaveLength(2);
  });

  it('a head-probe hit on day 2 is still full coverage (30, ruling R4)', async () => {
    const { c } = fakeClient(started, [ndjson({ isFinished: true }, [{ earliest: range.earliest + 2 * DAY - 3600_000 }])]);
    expect(await coverageDays(c, 'cribl_metrics', range, autoClock())).toBe(30);
  });

  it('12 days of history', async () => {
    const { c, paths } = fakeClient(started, [
      ndjson({ isFinished: true }),
      ndjson({ isFinished: true }, [{ earliest: range.latest - 12 * DAY + 3600_000 }]), // epoch ms
    ]);
    expect(await coverageDays(c, 'cribl_logs', range, autoClock())).toBe(12);
    const url = new URL('https://h' + paths[2]);
    expect(Number(url.searchParams.get('earliest'))).toBe(sec(range.earliest));
    expect(Number(url.searchParams.get('latest'))).toBe(sec(range.latest));
  });

  it('accepts _time in seconds', async () => {
    const { c } = fakeClient(started, [
      ndjson({ isFinished: true }),
      ndjson({ isFinished: true }, [{ earliest: sec(range.latest - 12 * DAY) }]),
    ]);
    expect(await coverageDays(c, 'cribl_logs', range, autoClock())).toBe(12);
  });

  it('no rows', async () => {
    const { c } = fakeClient(started, [ndjson({ isFinished: true })]);
    expect(await coverageDays(c, 'cribl_logs', range, autoClock())).toBe(0);
  });

  it('a summary row with a null earliest is no row', async () => {
    const { c } = fakeClient(started, [ndjson({ isFinished: true }, [{ earliest: null }])]);
    expect(await coverageDays(c, 'cribl_logs', range, autoClock())).toBe(0);
  });

  it('a failed search is an error, not 0', async () => {
    const { c } = fakeClient(started, [ndjson({ isFinished: true, status: 'failed' })]);
    expect(await kindOf(coverageDays(c, 'cribl_logs', range, autoClock()))).toBe('failed');
  });
});

describe('reasonOf with Lake errors', () => {
  it('maps LakeError kinds', () => {
    expect(reasonOf(new LakeError('truncated'))).toBe('truncated');
  });
});
