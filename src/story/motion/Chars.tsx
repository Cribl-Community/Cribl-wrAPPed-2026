import type { CSSProperties } from 'react';

interface CharsProps {
  text: string;
  /** Paint the letters with the slide's gradient (`--grad`) and its sheen. */
  gradient?: boolean;
}

/**
 * A hero title that tilts up letter by letter out of a mask when its slide builds (motion brief:
 * "Hero title"). Words never break inside. With `gradient`, one sweep runs across the whole title:
 * each letter offsets the shared gradient by its index times an average letter advance
 * (`--ch-advance`), an approximation, since letters are proportional. Screen readers get the title from the parent's label;
 * the letters are hidden.
 */
export default function Chars({ text, gradient = false }: CharsProps) {
  let n = 0;
  const words = text.split(/\s+/).filter(Boolean);
  const letters = words.reduce((sum, w) => sum + [...w].length, 0);
  return (
    <span className="m-chars" role="img" aria-label={text} style={{ '--n': letters } as CSSProperties}>
      {words.map((w, wi) => (
        <span key={wi} aria-hidden="true">
          <span className="m-cword">
            {[...w].map((ch, ci) => (
              <span key={ci} className="m-mask">
                <span className={gradient ? 'm-ch m-grad loop' : 'm-ch'} style={{ '--i': n++ } as CSSProperties}>
                  {ch}
                </span>
              </span>
            ))}
          </span>
          {wi < words.length - 1 ? ' ' : null}
        </span>
      ))}
    </span>
  );
}
