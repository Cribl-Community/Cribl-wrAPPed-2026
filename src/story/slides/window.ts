import { formatWindow } from '../../data/format';
import type { Stat } from '../../data/types';

/** "the last 30 days", or the real shorter coverage ("the last 12 days", "the last 24 hours"). */
export function lastWindow(s: Stat<unknown>): string {
  return `the last ${(s.ok ? formatWindow(s.window) : undefined) ?? '30 days'}`;
}
