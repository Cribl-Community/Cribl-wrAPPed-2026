import { STAT_KEYS, fail } from '../../src/data/types';
import type { WrappedStats } from '../../src/data/types';

export function failedStats(): WrappedStats {
  const out: Record<string, unknown> = { year: 2026 };
  for (const k of STAT_KEYS) out[k] = fail('x');
  return out as unknown as WrappedStats;
}

export function withStats(patch: Partial<WrappedStats>): WrappedStats {
  return { ...failedStats(), ...patch };
}
