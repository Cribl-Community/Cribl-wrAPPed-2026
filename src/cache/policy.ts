import { DAY, FRESH_MS, LOCK_MS, STALE_NOTE_MS, YEAR_END } from '../config';
import { availableCount } from '../data/types';
import type { WrappedStats } from '../data/types';
import { visibleStatSlides } from '../rules/availability';
import type { CacheRecord, Lock } from './record';

/** From Jan 1 2027 on, nothing is refreshed or saved. */
export const frozen = (now: number): boolean => now >= YEAR_END;

/** A lock this far in the future comes from a skewed clock and is ignored. */
const SKEW_MS = 60_000;

/**
 * A refresh is in progress: started under LOCK_MS ago and not finished. A start more than a minute
 * ahead (a client clock running fast) is no lock, so it can't strand visitors on the wait screen.
 */
export const lockActive = (lock: Lock | undefined, now: number): boolean =>
  lock !== undefined && lock.finishedAt === undefined && lock.startedAt <= now + SKEW_MS && now - lock.startedAt < LOCK_MS;

export type BootPlan =
  | { kind: 'show'; record: CacheRecord; refresh: boolean }
  | { kind: 'compute'; save: boolean }
  | { kind: 'wait' };

export function planBoot(a: { record?: CacheRecord; lock?: Lock; now: number }): BootPlan {
  const { record, now } = a;
  const active = lockActive(a.lock, now);
  if (record) {
    return { kind: 'show', record, refresh: !frozen(now) && now - record.computedAt >= FRESH_MS && !active };
  }
  if (frozen(now)) return { kind: 'compute', save: false };
  if (active) return { kind: 'wait' };
  return { kind: 'compute', save: true };
}

/**
 * Whether `next` may replace `current`. `now` is the time of the save, not of the boot.
 * Windowed stats come from activityRange, which never ends after YEAR_END; with the freeze
 * check here, nothing computed over a range past the year is ever published.
 */
export function shouldPublish(next: WrappedStats, current: CacheRecord | undefined, now: number): boolean {
  if (frozen(now)) return false;
  if (visibleStatSlides(next).length < 3) return false;
  if (!current) return true;
  return availableCount(next) >= availableCount(current.stats) || now - current.computedAt > 2 * DAY;
}

/** Whole days of age, only once the record is older than STALE_NOTE_MS. */
export function staleDays(r: CacheRecord, now: number): number | undefined {
  const age = now - r.computedAt;
  return age > STALE_NOTE_MS ? Math.floor(age / DAY) : undefined;
}
