import type { CSSProperties } from 'react';

export type HighlightColor = 'teal' | 'violet' | 'kumquat' | 'cyan' | 'lime';

interface WordsProps {
  text: string;
  /** Words to color, matched ignoring case and punctuation; `at` limits one to that word index. */
  hl?: { w: string; c: HighlightColor; at?: number }[];
}

/** Lowercase, no punctuation, and no sentence period ("it." is "it"; "2.5" keeps its point). */
const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}%.]/gu, '').replace(/\.+$/, '');

/**
 * A body line that rises word by word out of a mask when its slide builds (motion brief: "Body
 * line"). Highlight words carry their color and a looping sheen. Screen readers get the whole line
 * from the parent's label; the split words are hidden.
 */
export default function Words({ text, hl = [] }: WordsProps) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span className="m-words" role="img" aria-label={text}>
      {words.map((w, i) => {
        const h = hl.find((x) => (x.at === undefined || x.at === i) && norm(x.w) === norm(w));
        return (
          <span key={i} aria-hidden="true">
            <span className="m-mask">
              <span className={h ? `m-word m-hl m-hl-${h.c}` : 'm-word'} style={{ '--i': i } as CSSProperties}>
                {h ? <span className="m-ink loop">{w}</span> : w}
              </span>
            </span>
            {i < words.length - 1 ? ' ' : null}
          </span>
        );
      })}
    </span>
  );
}
