import type { CSSProperties } from 'react';

const TURN = Array.from({ length: 20 }, (_, k) => k % 10);

/**
 * A big number whose digits roll up to their values when the slide builds, then pop once (motion
 * brief: "Big number"). Digits carry the slide gradient and its sheen; separators stay put. Screen
 * readers get the final value from the parent's label; the strips are hidden.
 */
export default function Odometer({ text }: { text: string }) {
  let di = 0;
  const digits = [...text].filter((c) => /\d/.test(c)).length;
  return (
    <span className="m-odo m-num" role="img" aria-label={text} style={{ '--n': digits } as CSSProperties}>
      {[...text].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="m-col" aria-hidden="true">
            <span className="m-odo-strip" style={{ '--d': Number(ch), '--i': di++ } as CSSProperties}>
              {TURN.map((k, j) => (
                <span key={j} className="m-grad loop">{k}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={i} className="m-odo-sep m-grad loop" aria-hidden="true">{ch}</span>
        ),
      )}
    </span>
  );
}
