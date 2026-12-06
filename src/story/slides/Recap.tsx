import { useCallback, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import Ian from '../../art/Ian';
import { ianLabel } from '../../art/costumes';
import { ARCHETYPE_PALETTE } from '../../bg/palette';
import Chars from '../motion/Chars';
import Trail from '../Trail';
import { nextStopText } from './recapText';
import { at } from './slide';
import type { SlideProps } from './slide';
import './slides.css';

interface RecapProps extends SlideProps {
  /**
   * The Share slot (Task 25 fills it with the share menu). Called with the recap's Ian (his
   * `<svg>`, for the share card to rasterize; null until he has mounted). It shows only once the
   * recap has built (slides.css `.s-recap-share`); nothing renders when it's left out, so there's
   * never a dead button.
   */
  share?: (ian: SVGSVGElement | null) => ReactNode;
}

/** The longest word in `text`, in letters: the name never breaks inside a word, so it sets the size. */
const longestWord = (text: string) => Math.max(1, ...text.split(/\s+/).filter(Boolean).map((w) => [...w].length));

/**
 * The closing recap, which is the reveal (spec "Archetype reveal and closing recap"): "You were a…",
 * the archetype's name letter by letter while Ian springs in wearing its costume, "Level N" popping
 * in (never "of 5"), the archetype's line, the trail with the next stop, up to three bright spots,
 * then the callout badges (names only; the row is hidden when there are none). With no level and no
 * bright spots it says "Your journey starts here", so nothing on it is a 0. The Share slot appears
 * after the build. The slide glows in the archetype's own color (buildStory), and so does its name.
 */
export default function Recap({ story, headingId, share }: RecapProps) {
  const { archetype: a, callouts } = story;
  const palette = ARCHETYPE_PALETTE[a.rung.id];
  const next = nextStopText(a);
  const startsHere = a.level === undefined && a.brightSpots.length === 0;
  const [ian, setIan] = useState<SVGSVGElement | null>(null);
  const spot = useCallback((el: HTMLDivElement | null) => setIan(el?.querySelector('svg') ?? null), []);
  return (
    <div className={`s s-ian s-recap s-recap-${palette}`} style={{ '--len': longestWord(a.rung.name) } as CSSProperties}>
      <div className="s-inner s-scroll">
        <p className="eyebrow s-rise" style={at(0)}>My {story.stats.year} in Cribl</p>
        <h2 id={headingId} className="s-recap-title" aria-label={`You were a… ${a.rung.name}`}>
          <span className="s-recap-you s-rise" aria-hidden="true" style={at(0)}>You were a…</span>
          <span className="s-recap-name s-step" aria-hidden="true" style={at(1)}>
            <Chars text={a.rung.name} gradient />
          </span>
        </h2>
        {a.level !== undefined ? <p className="s-recap-level" style={at(5)}>Level {a.level}</p> : null}
        <p className="s-recap-line s-rise" style={at(6)}>{a.rung.line}</p>
        {startsHere ? <p className="s-recap-start s-rise" style={at(6)}>Your journey starts here</p> : null}
        <Trail trail={a.trail} step={7} />
        {next ? <p className="s-recap-next s-rise" style={at(7)}>{next}</p> : null}
        {a.brightSpots.length > 0 ? (
          <ul className="s-recap-spots" aria-label="Bright spots">
            {a.brightSpots.map((b, i) => (
              <li key={b.key} className="s-recap-spot s-rise" style={at(8, i)}>
                <span className="s-recap-spot-n">
                  {b.value}
                  {b.unit ? <span className="s-recap-unit">{b.unit}</span> : null}
                </span>
                <span className="s-recap-spot-l">
                  {b.label}
                  {b.window ? <span className="s-recap-spot-w"> · {b.window}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {callouts.length > 0 ? (
          <ul className="s-recap-badges" aria-label="Callouts earned">
            {callouts.map((c, i) => (
              <li key={c.id} className="s-recap-badge s-rise" style={at(9, i / 2)}>{c.name}</li>
            ))}
          </ul>
        ) : null}
        {share ? <div className="s-recap-share">{share(ian)}</div> : null}
      </div>
      {/* After the copy, so screen readers hear the reveal first. */}
      <div className="ian-spot" ref={spot}>
        <Ian costume={a.rung.id} label={ianLabel(a.rung.id)} />
      </div>
    </div>
  );
}
