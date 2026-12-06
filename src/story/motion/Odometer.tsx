import type { CSSProperties } from 'react';

const TURN = Array.from({ length: 20 }, (_, k) => k % 10);

/** Cell width in `ch`: digits are tabular (1ch); separators get a fixed narrow cell. */
const cellWidth = (ch: string) => (/\d/.test(ch) ? 1 : /[,.:\s]/.test(ch) ? 0.5 : 1);

/**
 * A big number whose digits roll up to their values when the slide builds, then pop once (motion
 * brief: "Big number"). Digits carry the slide gradient and its sheen; separators stay put. Every
 * character sits in a fixed-width cell, so each one offsets the shared gradient by its cell's
 * position (`--x`) and the sweep runs continuously across the whole number. Screen readers get the
 * final value from the parent's label; the strips are hidden.
 */
export default function Odometer({ text }: { text: string }) {
  const chars = [...text];
  let di = 0;
  let x = 0;
  const cells = chars.map((ch) => {
    const cell = { ch, x, w: cellWidth(ch) };
    x += cell.w;
    return cell;
  });
  const digits = chars.filter((c) => /\d/.test(c)).length;
  return (
    <span className="m-odo m-num" role="img" aria-label={text} style={{ '--n': digits, '--w': x } as CSSProperties}>
      {cells.map(({ ch, x: cx, w }, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="m-col" aria-hidden="true" style={{ '--x': cx, '--cw': w } as CSSProperties}>
            <span className="m-odo-strip" style={{ '--d': Number(ch), '--i': di++ } as CSSProperties}>
              {TURN.map((k, j) => (
                <span key={j} className="m-grad loop">{k}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={i} className="m-odo-sep m-grad loop" aria-hidden="true" style={{ '--x': cx, '--cw': w } as CSSProperties}>
            {ch}
          </span>
        ),
      )}
    </span>
  );
}
