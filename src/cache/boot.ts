import { STATS_VERSION } from '../config';
import { createClient } from '../data/client';
import { loadStats } from '../data/load';
import type { LoadDeps, Progress } from '../data/load';
import { fail, STAT_KEYS } from '../data/types';
import type { WrappedStats } from '../data/types';
import { createKv } from './kv';
import { planBoot, shouldPublish, staleDays } from './policy';
import { CACHE_KEY, LOCK_KEY, parseLock, parseRecord, serialize } from './record';
import type { CacheRecord, Lock } from './record';

/** The loading screen adds its "taking a while" note after this long. */
const SLOW_NOTE_MS = 20_000;
/** If the cache read hasn't settled the plan by then, show the loading screen, not a blank one. */
const STARTING_MS = 1_000;
/** While another visitor's refresh holds the lock, re-read the record and lock this often. */
const WAIT_POLL_MS = 5_000;

export type BootState =
  | { phase: 'loading'; progress?: Progress; slow: boolean; waiting?: boolean }
  | { phase: 'ready'; stats: WrappedStats; staleDays?: number };

export interface BootDeps extends LoadDeps { load?: typeof loadStats }

/** Every stat failed: what a compute shows when the load itself throws. */
function failedStats(reason: string): WrappedStats {
  const out: Record<string, unknown> = { year: 2026 };
  for (const k of STAT_KEYS) out[k] = fail(reason);
  return out as unknown as WrappedStats;
}

/**
 * Shows the cached story when there is one, otherwise computes it, and keeps the KV cache fresh.
 * Never throws and never deletes. KV read errors count as "no record"; KV write errors are swallowed.
 * A compute whose load throws shows every stat failed and saves nothing; a background refresh that
 * throws changes nothing on screen. A lock this run wrote is always released. Resolves once any save has finished.
 */
export async function boot(d: BootDeps, on: (s: BootState) => void): Promise<void> {
  const load = d.load ?? loadStats;
  // No deadlineAt: a save after a load that hit its deadline must still go through.
  const kv = createKv(createClient({ fetch: d.fetch, baseUrl: d.baseUrl, now: d.now, sleep: d.sleep }));

  const emit = (s: BootState) => {
    try {
      on(s);
    } catch {
      // a broken listener must not break the boot
    }
  };
  const readRecord = async (): Promise<CacheRecord | undefined> => {
    try {
      return parseRecord(await kv.get(CACHE_KEY));
    } catch {
      return undefined;
    }
  };
  const readLock = async (): Promise<Lock | undefined> => {
    try {
      return parseLock(await kv.get(LOCK_KEY));
    } catch {
      return undefined;
    }
  };
  const put = async (key: string, text: string): Promise<void> => {
    try {
      await kv.put(key, text);
    } catch {
      // best effort: the story still shows
    }
  };

  /** Set once this run writes the lock; the finally below releases it. */
  let lockedAt: number | undefined;
  const takeLock = async (): Promise<void> => {
    const startedAt = d.now();
    lockedAt = startedAt;
    await put(LOCK_KEY, JSON.stringify({ startedAt }));
  };

  /**
   * Re-reads the record right before writing, so a concurrent refresh that already saved a
   * healthier record is not replaced. A failed re-read skips the write.
   */
  const save = async (next: WrappedStats): Promise<void> => {
    let current: CacheRecord | undefined;
    let readable = true;
    try {
      current = parseRecord(await kv.get(CACHE_KEY));
    } catch {
      readable = false;
    }
    const now = d.now();
    if (readable && shouldPublish(next, current, now)) {
      await put(CACHE_KEY, serialize({ version: STATS_VERSION, year: 2026, computedAt: now, stats: next }));
    }
  };

  // Loading screen state: one slow-note timer from the first loading frame.
  let loading = false;
  let done = false;
  let slow = false;
  let progress: Progress | undefined;
  /** True while another visit holds the refresh lock and this one only polls. */
  let waiting = false;
  const emitLoading = () => {
    if (done) return;
    const s: BootState = progress ? { phase: 'loading', progress, slow } : { phase: 'loading', slow };
    emit(waiting ? { ...s, waiting: true } : s);
  };
  const startLoading = () => {
    if (loading) return;
    loading = true;
    emitLoading();
    void d.sleep(SLOW_NOTE_MS).then(() => {
      if (done) return;
      slow = true;
      emitLoading();
    }).catch(() => {});
  };
  const ready = (stats: WrappedStats, stale?: number) => {
    done = true;
    emit(stale === undefined ? { phase: 'ready', stats } : { phase: 'ready', stats, staleDays: stale });
  };

  const run = async (): Promise<void> => {
    // A slow KV read (up to the request timeout) shows the loading screen after STARTING_MS.
    let planned = false;
    void d.sleep(STARTING_MS).then(() => {
      if (!planned && !done) startLoading();
    }).catch(() => {});
    let [record, lock] = await Promise.all([readRecord(), readLock()]);
    for (;;) {
      const now = d.now();
      const plan = planBoot({ record, lock, now });
      planned = true;
      if (plan.kind === 'show') {
        ready(plan.record.stats, staleDays(plan.record, now));
        if (!plan.refresh) return;
        // Background refresh: the screen never changes during this visit.
        await takeLock();
        await save(await load(d));
        return;
      }
      if (plan.kind === 'compute') {
        const wasWaiting = waiting;
        waiting = false;
        startLoading();
        if (wasWaiting) emitLoading();
        if (plan.save) await takeLock();
        const next = await load(d, (p) => {
          progress = p;
          emitLoading();
        });
        ready(next);
        if (plan.save) await save(next);
        return;
      }
      // wait: another visitor is refreshing. Show its record as soon as it lands; compute once its lock lapses.
      waiting = true;
      startLoading();
      await d.sleep(WAIT_POLL_MS);
      [record, lock] = await Promise.all([readRecord(), readLock()]);
    }
  };

  try {
    await run();
  } catch {
    // A throwing load (or clock) must not leave the loading screen up; a refresh failure changes nothing.
    if (!done) ready(failedStats('error'));
  } finally {
    if (lockedAt !== undefined) {
      try {
        await put(LOCK_KEY, JSON.stringify({ startedAt: lockedAt, finishedAt: d.now() }));
      } catch {
        // a throwing clock: the lock lapses on its own after LOCK_MS
      }
    }
  }
}

let once: { listener: (s: BootState) => void; latest?: BootState } | undefined;

/**
 * One boot per page. A later caller (a StrictMode remount) replaces the listener and is
 * handed the latest state at once; the earlier listener gets nothing more.
 */
export function bootOnce(d: BootDeps, on: (s: BootState) => void): void {
  if (once) {
    once.listener = on;
    if (once.latest) on(once.latest);
    return;
  }
  const memo: { listener: (s: BootState) => void; latest?: BootState } = { listener: on };
  once = memo;
  void boot(d, (s) => {
    memo.latest = s;
    memo.listener(s);
  }).catch(() => {});
}

/** Test only: forget the page's boot. */
export function __resetBootOnce(): void {
  once = undefined;
}
