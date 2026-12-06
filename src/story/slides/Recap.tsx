import { useCallback, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import Ian from '../../art/Ian';
import { ARCHETYPE_PALETTE } from '../../bg/palette';
import Chars from '../motion/Chars';
import Trail from '../Trail';
import { BADGE_STAGGER, RECAP_STEPS as S, nextStopText, recapBuildEnd, youWere } from './recapText';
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
 * The closing recap, which is the reveal (spec "Archetype reveal and closing recap"): "You were a…"
 * ("an…" before Edge Ranger, ruling R36),
 * the archetype's name letter by letter while Ian springs in wearing its costume, "Level N" popping
 * in (never "of 5"), the archetype's line, the trail with the next stop, up to three bright spots,
 * then the callout badges (names only; the row is hidden when there are none). With no level and no
 * bright spots it says "Your journey starts here", so nothing on it is a 0. The Share slot appears
 * after the build (`recapBuildEnd`). Ian's label leaves the name out, so the heading alone names
 * it. The whole build fits `--build-budget` (RECAP_STEPS). The slide glows in the archetype's own color (buildStory), and so does its name.
 */
export default function Recap({ story, headingId, share }: RecapProps) {
  const { archetype: a, callouts } = story;
  const palette = ARCHETYPE_PALETTE[a.rung.id];
  const next = nextStopText(a);
  const startsHere = a.level === undefined && a.brightSpots.length === 0;
  const [ian, setIan] = useState<SVGSVGElement | null>(null);
  const spot = useCallback((el: HTMLDivElement | null) => setIan(el?.querySelector('svg') ?? null), []);
  const lead = youWere(a.rung.name);
  const shareAt = recapBuildEnd({
    name: a.rung.name,
    level: a.level !== undefined,
    trailStops: a.trail.length,
    next: next !== undefined,
    spots: a.brightSpots.length,
    badges: callouts.length,
  });
  return (
    <div className={`s s-ian s-recap s-recap-${palette}`} style={{ '--len': longestWord(a.rung.name) } as CSSProperties}>
      <div className="s-inner s-scroll">
        <p className="eyebrow s-rise" style={at(0)}>My {story.stats.year} in Cribl</p>
        <h2 id={headingId} className="s-recap-title" aria-label={`${lead} ${a.rung.name}`}>
          <span className="s-recap-you s-rise" aria-hidden="true" style={at(S.you)}>{lead}</span>
          <span className="s-recap-name s-step" aria-hidden="true" style={at(S.name)}>
            <Chars text={a.rung.name} gradient />
          </span>
        </h2>
        {a.level !== undefined ? <p className="s-recap-level" style={at(S.level)}>Level {a.level}</p> : null}
        <p className="s-recap-line s-rise" style={at(S.line)}>{a.rung.line}</p>
        {startsHere ? <p className="s-recap-start s-rise" style={at(S.line)}>Your journey starts here</p> : null}
        <Trail trail={a.trail} step={S.trail} />
        {next ? <p className="s-recap-next s-rise" style={at(S.next)}>{next}</p> : null}
        {a.brightSpots.length > 0 ? (
          <ul className="s-recap-spots" aria-label="Bright spots">
            {a.brightSpots.map((b, i) => (
              <li key={b.key} className="s-recap-spot s-rise" style={at(S.spots, i)}>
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
              <li key={c.id} className="s-recap-badge s-rise" style={at(S.badges, i * BADGE_STAGGER)}>{c.name}</li>
            ))}
          </ul>
        ) : null}
        {share ? (
          <div className="s-recap-share" style={{ '--share-at': shareAt } as CSSProperties}>{share(ian)}</div>
        ) : null}
      </div>
      {/* After the copy, so screen readers hear the reveal first. */}
      <div className="ian-spot" ref={spot}>
        <Ian costume={a.rung.id} label="Ian the goat in costume" />
      </div>
    </div>
  );
}
