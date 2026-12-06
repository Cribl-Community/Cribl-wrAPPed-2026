import { confirmed, fail, ok } from '../data/types';
import type { Stat } from '../data/types';

/** Three-valued AND: a known false decides; otherwise any failed input fails the result. */
export function and(...xs: Stat<boolean>[]): Stat<boolean> {
  if (xs.some((x) => x.ok && !x.value)) return ok(false);
  const bad = xs.find((x) => !x.ok);
  return bad && !bad.ok ? fail(bad.reason) : ok(true);
}

/** Three-valued OR: a known true decides; otherwise any failed input fails the result. */
export function or(...xs: Stat<boolean>[]): Stat<boolean> {
  if (xs.some((x) => x.ok && x.value)) return ok(true);
  const bad = xs.find((x) => !x.ok);
  return bad && !bad.ok ? fail(bad.reason) : ok(false);
}

export const not = (s: Stat<boolean>): Stat<boolean> => (s.ok ? ok(!s.value) : fail(s.reason));

export const gte = (s: Stat<number>, n: number): Stat<boolean> =>
  s.ok ? ok(s.value >= n) : fail(s.reason);

/** A negative claim: "none" needs a confirmed read (a short window cannot show it). Any use is known regardless. */
export const isZero = (s: Stat<number>): Stat<boolean> => {
  if (!s.ok) return fail(s.reason);
  if (s.value !== 0) return ok(false);
  return confirmed(s) ? ok(true) : fail('coverage');
};

/** Maps a stat's value, keeping failure and coverage. */
export const map = <T, U>(s: Stat<T>, f: (v: T) => U): Stat<U> =>
  s.ok ? ok(f(s.value), s.window) : fail(s.reason);

export const len = (s: Stat<unknown[]>): Stat<number> => map(s, (v) => v.length);

/** True only on a known true. */
export const isTrue = (s: Stat<boolean>): boolean => s.ok && s.value;

/** Smallest window across the windowed inputs, or undefined when none is windowed. */
export function minWindow(...xs: Stat<unknown>[]): number | undefined {
  const days = xs.flatMap((x) => (x.ok && x.window ? [x.window.days] : []));
  return days.length ? Math.min(...days) : undefined;
}
