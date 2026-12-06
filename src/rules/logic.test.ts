import { describe, expect, it } from 'vitest';
import { and, gte, isZero, len, not, or } from './logic';
import { fail, ok } from '../data/types';
import type { Stat } from '../data/types';

const T = ok(true);
const F = ok(false);
const X: Stat<boolean> = fail('x');
const show = (s: Stat<boolean>) => (s.ok ? s.value : 'fail');

describe('logic', () => {
  it('and/or three-valued truth table', () => {
    const cases: [Stat<boolean>, Stat<boolean>, boolean | 'fail', boolean | 'fail'][] = [
      [T, T, true, true],
      [T, F, false, true],
      [F, F, false, false],
      [T, X, 'fail', true],
      [F, X, false, 'fail'],
      [X, X, 'fail', 'fail'],
    ];
    for (const [a, b, wantAnd, wantOr] of cases) {
      expect(show(and(a, b))).toBe(wantAnd);
      expect(show(and(b, a))).toBe(wantAnd);
      expect(show(or(a, b))).toBe(wantOr);
      expect(show(or(b, a))).toBe(wantOr);
    }
  });
  it('and/or of nothing is the identity', () => {
    expect(show(and())).toBe(true);
    expect(show(or())).toBe(false);
  });
  it('not', () => {
    expect(show(not(T))).toBe(false);
    expect(show(not(F))).toBe(true);
    expect(show(not(X))).toBe('fail');
  });
  it('gte', () => {
    expect(show(gte(ok(5), 5))).toBe(true);
    expect(show(gte(ok(4), 5))).toBe(false);
    expect(show(gte(fail('x'), 5))).toBe('fail');
  });
  it('isZero needs a confirmed read', () => {
    expect(show(isZero(ok(0)))).toBe(true);
    expect(show(isZero(ok(1)))).toBe(false);
    expect(show(isZero(fail('x')))).toBe('fail');
    expect(show(isZero(ok(0, { days: 6 })))).toBe('fail');
    expect(show(isZero(ok(0, { days: 7 })))).toBe(true);
    expect(show(isZero(ok(3, { days: 6 })))).toBe(false);
  });
  it('len keeps failure and window', () => {
    expect(len(ok(['a'], { days: 9 }))).toEqual(ok(1, { days: 9 }));
    expect(show(gte(len(fail('x')), 1))).toBe('fail');
  });
});
