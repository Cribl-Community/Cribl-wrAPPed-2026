import { STATS_VERSION } from '../config';
import { createClient } from '../data/client';
import { loadStats } from '../data/load';
import type { LoadDeps, Progress } from '../data/load';
import type { WrappedStats } from '../data/types';
import { createKv } from './kv';
import { planBoot, shouldPublish, staleDays } from './policy';
import { CACHE_KEY, LOCK_KEY, parseLock, parseRecord, serialize } from './record';
import type { CacheRecord, Lock } from './record';

/** The loading screen adds its "taking a while" note after this long. */
const SLOW_NOTE_MS = 20_000;
/** While another visitor's refresh holds the lock, re-read the record and lock this often. */
const WAIT_POLL_MS = 5_000;

export type BootState =
  | { phase: 'loading'; progress?: Progress; slow: boolean }
  | { phase: 'ready'; stats: WrappedStats; staleDays?: number };

export interface BootDeps extends LoadDeps { load?: typeof loadStats }

/**
 * Shows the cached story when there is one, otherwise computes it, and keeps the KV cache fresh.
 * Never throws and never deletes. KV read errors count as "no record"; KV write errors are swallowed.
 * Resolves once any save has finished.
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

  /**
   * Re-reads the record right before writing, so a concurrent refresh that already saved a
   * healthier record is not replaced. A failed re-read skips the write. Then releases the lock.
   */
  const save = async (next: WrappedStats, startedAt: number): Promise<void> => {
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
    await put(LOCK_KEY, JSON.stringify({ startedAt, finishedAt: d.now() }));
  };

  // Loading screen state: one slow-note timer from the first loading frame.
  let loading = false;
  let done = false;
  let slow = false;
  let progress: Progress | undefined;
  const emitLoading = () => {
    if (!done) emit(progress ? { phase: 'loading', progress, slow } : { phase: 'loading', slow });
  };
  const startLoading = () => {
    if (loading) return;
    loading = true;
    emitLoading();
    void d.sleep(SLOW_NOTE_MS).then(() => {
      if (done) return;
      slow = true;
      emitLoading();
    });
  };
  const ready = (stats: WrappedStats, stale?: number) => {
    done = true;
    emit(stale === undefined ? { phase: 'ready', stats } : { phase: 'ready', stats, staleDays: stale });
  };

  let record = await readRecord();
  let lock = await readLock();
  for (;;) {
    const now = d.now();
    const plan = planBoot({ record, lock, now });
    if (plan.kind === 'show') {
      ready(plan.record.stats, staleDays(plan.record, now));
      if (!plan.refresh) return;
      // Background refresh: the screen never changes during this visit.
      const startedAt = d.now();
      await put(LOCK_KEY, JSON.stringify({ startedAt }));
      const next = await load(d);
      await save(next, startedAt);
      return;
    }
    if (plan.kind === 'compute') {
      startLoading();
      const startedAt = d.now();
      if (plan.save) await put(LOCK_KEY, JSON.stringify({ startedAt }));
      const next = await load(d, (p) => {
        progress = p;
        emitLoading();
      });
      ready(next);
      if (plan.save) await save(next, startedAt);
      return;
    }
    // wait: another visitor is refreshing. Show its record as soon as it lands; compute once its lock lapses.
    startLoading();
    await d.sleep(WAIT_POLL_MS);
    record = await readRecord();
    lock = await readLock();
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
  });
}

/** Test only: forget the page's boot. */
export function __resetBootOnce(): void {
  once = undefined;
}
