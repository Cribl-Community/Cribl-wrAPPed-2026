import { DAY, YEAR_END, YEAR_START } from '../config';
import { fail, ok } from './types';
import type { Stat, Usage } from './types';

const WEEK = 7 * DAY;

/** A missing count reads as 0; anything else that isn't a finite number is an odd reply shape. */
const bytesOk = (v: unknown): boolean => v === undefined || v === null || (typeof v === 'number' && Number.isFinite(v));

export function computeUsage(rows: { startTime: number; inBytes?: number; outBytes?: number }[]): Stat<Usage> {
  const kept = rows.filter((r) => r.startTime >= YEAR_START && r.startTime < YEAR_END);
  if (kept.length === 0) return fail('no 2026 rows');
  // A string would concatenate into the Ingested headline: unknown, never a wrong number.
  if (!kept.every((r) => bytesOk(r.inBytes) && bytesOk(r.outBytes))) return fail('shape');

  let inBytes = 0;
  let outBytes = 0;
  let firstDay = Infinity;
  let busiest = { t: kept[0]!.startTime, inBytes: -1 };
  const weeks: { inBytes: number; outBytes: number }[] = [];
  for (const r of kept) {
    const i = r.inBytes ?? 0;
    const o = r.outBytes ?? 0;
    inBytes += i;
    outBytes += o;
    firstDay = Math.min(firstDay, r.startTime);
    if (i > busiest.inBytes) busiest = { t: r.startTime, inBytes: i };
    const w = Math.floor((r.startTime - YEAR_START) / WEEK);
    while (weeks.length <= w) weeks.push({ inBytes: 0, outBytes: 0 });
    weeks[w]!.inBytes += i;
    weeks[w]!.outBytes += o;
  }
  return ok({ inBytes, outBytes, firstDay, busiestDay: busiest, weeks }, { days: kept.length });
}

/** (1 - out/in) * 100, or 0 when nothing came in. Callers hide it at <= 0. */
export function reductionPercent(u: Usage): number {
  return u.inBytes > 0 ? (1 - u.outBytes / u.inBytes) * 100 : 0;
}
