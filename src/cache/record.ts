import { STATS_VERSION } from '../config';
import { STAT_KEYS } from '../data/types';
import type { WrappedStats } from '../data/types';

export interface CacheRecord { version: typeof STATS_VERSION; year: 2026; computedAt: number; stats: WrappedStats }

/** The only place KV keys are built. */
export const CACHE_KEY = `stats/v${STATS_VERSION}`;
export const LOCK_KEY = 'stats/refreshing';

export const serialize = (r: CacheRecord): string => JSON.stringify(r);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

const parse = (text: string | undefined): unknown => {
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

/** A Stat's shape: ok with a value (and an optional numeric window), or failed with a string reason. */
function isStat(v: unknown): boolean {
  if (!isObj(v)) return false;
  if (v.ok === true) {
    if (!('value' in v) || v.value === undefined) return false;
    return v.window === undefined || (isObj(v.window) && isNum(v.window.days));
  }
  return v.ok === false && typeof v.reason === 'string';
}

/** undefined on bad JSON, a wrong version or year, or any stat missing or not a valid Stat. */
export function parseRecord(text: string | undefined): CacheRecord | undefined {
  const r = parse(text);
  if (!isObj(r)) return undefined;
  if (r.version !== STATS_VERSION || r.year !== 2026 || !isNum(r.computedAt)) return undefined;
  const s = r.stats;
  if (!isObj(s) || s.year !== 2026) return undefined;
  if (!STAT_KEYS.every((k) => isStat(s[k]))) return undefined;
  return r as unknown as CacheRecord;
}

export interface Lock { startedAt: number; finishedAt?: number }

export function parseLock(text: string | undefined): Lock | undefined {
  const l = parse(text);
  if (!isObj(l) || !isNum(l.startedAt)) return undefined;
  if (l.finishedAt === undefined) return { startedAt: l.startedAt };
  return isNum(l.finishedAt) ? { startedAt: l.startedAt, finishedAt: l.finishedAt } : undefined;
}
