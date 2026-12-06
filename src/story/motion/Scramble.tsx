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
  /** Paint the number with the slide's gradient (`--grad`) and its sheen, like Odometer. */
  gradient?: boolean;
}

/** Cell width in `ch`: digits are tabular (1ch); separators get a narrow cell (as in Odometer). */
const cellWidth = (ch: string) => (/\d/.test(ch) ? 1 : /[,.:\s]/.test(ch) ? 0.5 : 1);
/** The suffix's estimated advance in `ch`, for the gradient offsets only ("%" is about 1.5 digits wide). */
const suffixWidth = (s: string) => [...s].reduce((w, ch) => w + (ch === '%' ? 1.5 : /\s/.test(ch) ? 0.5 : 1.1), 0);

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
export default function Scramble({ value, suffix = '', rng, gradient = false }: ScrambleProps) {
  const final = value.toLocaleString('en-US') + suffix;
  const num = value.toLocaleString('en-US');
  const strips = useMemo(() => {
    const r = rng ?? seeded(final);
    return [...num].map((ch) =>
      /\d/.test(ch) ? [...Array.from({ length: STEPS }, () => String(Math.floor(r() * 10) % 10)), ch] : null,
    );
  }, [num, final, rng]);
  let di = 0;
  let x = 0;
  const cells = [...num].map((ch) => {
    const cell = { ch, x, w: cellWidth(ch) };
    x += cell.w;
    return cell;
  });
  const suffixX = x;
  const total = x + suffixWidth(suffix);
  const digits = strips.filter(Boolean).length;
  const ink = gradient ? 'm-grad loop' : undefined;
  const cellStyle = (cx: number, w: number) => (gradient ? ({ '--x': cx, '--cw': w } as CSSProperties) : undefined);
  return (
    <span
      className={gradient ? 'm-scr m-num m-scr-g' : 'm-scr m-num'}
      role="img"
      aria-label={final}
      style={{ '--n': digits, ...(gradient ? { '--w': total } : {}) } as CSSProperties}
    >
      {cells.map(({ ch, x: cx, w }, i) => {
        const glyphs = strips[i];
        return glyphs ? (
          <span key={i} className="m-col" aria-hidden="true" style={cellStyle(cx, w)}>
            <span className="m-scr-strip" style={{ '--k': STEPS, '--i': di++ } as CSSProperties}>
              {glyphs.map((g, j) => (
                <span key={j} className={ink}>{g}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={i} className={gradient ? 'm-scr-sep m-grad loop' : 'm-scr-sep'} aria-hidden="true" style={cellStyle(cx, w)}>{ch}</span>
        );
      })}
      {suffix ? (
        <span className={gradient ? 'm-scr-sep m-scr-suf m-grad loop' : 'm-scr-sep m-scr-suf'} aria-hidden="true" style={gradient ? ({ '--x': suffixX } as CSSProperties) : undefined}>
          {suffix}
        </span>
      ) : null}
    </span>
  );
}
