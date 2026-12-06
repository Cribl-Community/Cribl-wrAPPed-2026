import { useMemo } from 'react';
import type { CSSProperties } from 'react';

/** Random glyphs each digit flickers through before it lands. */
const STEPS = 8;

interface ScrambleProps {
  value: number;
  /** Static text after the number, such as "%" or " GB". */
  suffix?: string;
  /** Random source in [0, 1). Defaults to a PRNG seeded by the value, so renders are repeatable. */
  rng?: () => number;
}

/** mulberry32: a tiny seeded PRNG. */
function seeded(seed: string): () => number {
  let a = 0;
  for (const c of seed) a = (Math.imul(a, 31) + c.charCodeAt(0)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A short number whose digits flicker through random glyphs and lock in left to right when the
 * slide builds (motion brief: the Scramble alternative to the odometer). The glyphs are picked once
 * at render; the flicker itself is a CSS stepped transition, so there are no timers, it starts only
 * under `.in`, and reduced motion shows the final value. Screen readers get the final value from the
 * parent's label; the strips are hidden.
 */
export default function Scramble({ value, suffix = '', rng }: ScrambleProps) {
  const final = value.toLocaleString('en-US') + suffix;
  const num = value.toLocaleString('en-US');
  const strips = useMemo(() => {
    const r = rng ?? seeded(final);
    return [...num].map((ch) =>
      /\d/.test(ch) ? [...Array.from({ length: STEPS }, () => String(Math.floor(r() * 10) % 10)), ch] : null,
    );
  }, [num, final, rng]);
  let di = 0;
  const digits = strips.filter(Boolean).length;
  return (
    <span className="m-scr m-num" role="img" aria-label={final} style={{ '--n': digits } as CSSProperties}>
      {[...num].map((ch, i) => {
        const glyphs = strips[i];
        return glyphs ? (
          <span key={i} className="m-col" aria-hidden="true">
            <span className="m-scr-strip" style={{ '--k': STEPS, '--i': di++ } as CSSProperties}>
              {glyphs.map((g, j) => (
                <span key={j}>{g}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={i} className="m-scr-sep" aria-hidden="true">{ch}</span>
        );
      })}
      {suffix ? <span className="m-scr-sep" aria-hidden="true">{suffix}</span> : null}
    </span>
  );
}
