import { describe, expect, it } from 'vitest';
import { DAY, YEAR_END, YEAR_START } from '../config';
import { computeUsage, reductionPercent } from './usage';
import { fixture } from '../../test/helpers/fixtures';
import { items } from './client';
import type { Usage } from './types';

const row = (startTime: number, inBytes = 10, outBytes = 5) => ({ startTime, inBytes, outBytes });

describe('computeUsage', () => {
  it('a byte count that is not a finite number is a shape failure, never a wrong total', () => {
    const odd = { startTime: YEAR_START + DAY, inBytes: '12' as unknown as number, outBytes: 5 };
    expect(computeUsage([row(YEAR_START), odd])).toEqual({ ok: false, reason: 'shape' });
    expect(computeUsage([row(YEAR_START), { startTime: YEAR_START + DAY, inBytes: 1, outBytes: Number.NaN }]).ok).toBe(false);
    // Missing counts still read as 0.
    expect(computeUsage([row(YEAR_START), { startTime: YEAR_START + DAY }]).ok).toBe(true);
  });

  it('boundaries', () => {
    const s = computeUsage([row(YEAR_START - DAY), row(YEAR_START), row(YEAR_END - DAY), row(YEAR_END)]);
    expect(s.ok && s.window?.days).toBe(2);
  });

  it('sums, busiest day in UTC', () => {
    const s = computeUsage([row(YEAR_START, 10, 4), row(YEAR_START + DAY, 50, 20), row(YEAR_START + 2 * DAY, 30, 6)]);
    if (!s.ok) throw new Error('expected ok');
    expect(s.value.inBytes).toBe(90);
    expect(s.value.outBytes).toBe(30);
    expect(s.value.busiestDay).toEqual({ t: YEAR_START + DAY, inBytes: 50 });
    expect(s.value.firstDay).toBe(YEAR_START);
  });

  it('indexes weeks from YEAR_START and fills gaps with zeros', () => {
    const s = computeUsage([row(YEAR_START, 1, 1), row(YEAR_START + 6 * DAY, 2, 1), row(YEAR_START + 21 * DAY, 4, 2)]);
    if (!s.ok) throw new Error('expected ok');
    expect(s.value.weeks).toEqual([
      { inBytes: 3, outBytes: 2 },
      { inBytes: 0, outBytes: 0 },
      { inBytes: 0, outBytes: 0 },
      { inBytes: 4, outBytes: 2 },
    ]);
  });

  it('mid-year start labels real window', () => {
    const jun1 = Date.UTC(2026, 5, 1);
    const s = computeUsage([row(jun1 + DAY), row(jun1), row(jun1 + 2 * DAY)]);
    if (!s.ok) throw new Error('expected ok');
    expect(s.window?.days).toBe(3);
    expect(s.value.firstDay).toBe(jun1);
  });

  it('none in 2026 fails', () => {
    expect(computeUsage([row(YEAR_START - DAY)])).toEqual({ ok: false, reason: 'no 2026 rows' });
    expect(computeUsage([])).toEqual({ ok: false, reason: 'no 2026 rows' });
  });

  it('treats missing byte fields as 0', () => {
    const s = computeUsage([{ startTime: YEAR_START }]);
    expect(s.ok && s.value.inBytes).toBe(0);
  });

  it('works on the live-shaped fixture', () => {
    const rows = items<{ startTime: number; inBytes?: number; outBytes?: number }>(fixture('licenses-usage'), 'x');
    const s = computeUsage(rows);
    const inRange = rows.filter((r) => r.startTime >= YEAR_START && r.startTime < YEAR_END);
    if (inRange.length === 0) expect(s.ok).toBe(false);
    else expect(s.ok && s.window?.days).toBe(inRange.length);
  });
});

describe('reductionPercent', () => {
  const u = (inBytes: number, outBytes: number): Usage =>
    ({ inBytes, outBytes, firstDay: 0, busiestDay: { t: 0, inBytes: 0 }, weeks: [] });
  it('computes', () => {
    expect(reductionPercent(u(100, 30))).toBeCloseTo(70);
    expect(reductionPercent(u(0, 5))).toBe(0);
    expect(reductionPercent(u(100, 150))).toBeCloseTo(-50);
  });
});
