import type { RungId } from '../../rules/archetype';
import Silhouette from '../../art/Silhouette';
import Chars from '../motion/Chars';
import Words from '../motion/Words';
import { at } from './slide';
import './slides.css';

/** The heading id Shell labels this slide with (`slide-${id}-title`). */
export const DRUMROLL_HEADING_ID = 'slide-drumroll-title';

const QUESTION = 'Who were you this year?';

/**
 * The drumroll (spec "The drumroll and the reveal"): "One more thing…", "Who were you this year?"
 * letter by letter, "We added it all up. Your Cribl type is ready." and "Drumroll, please…" with
 * bouncing dots, beside a glowing, trembling silhouette of the user's own archetype with "?" marks floating around
 * him. It gives nothing away: it takes only the archetype id (the outline), never its name or
 * colors, and its palette is a fixed violet (bg/palette.ts). Ian enters from the click (`.arriving`), so he
 * cross-fades with the last callout's Ian.
 */
export default function Drumroll({ archetype }: { archetype: RungId }) {
  return (
    <div className="s s-ian s-drumroll">
      <div className="s-inner">
        <p className="eyebrow s-rise" style={at(0)}>One more thing…</p>
        <h2 id={DRUMROLL_HEADING_ID} className="s-drumroll-q s-step" style={at(1)} aria-label={QUESTION}>
          <span aria-hidden="true"><Chars text={QUESTION} gradient /></span>
        </h2>
        <p className="lede s-step" style={at(2)}>
          <Words text="We added it all up. Your Cribl type is ready." />
        </p>
        <p className="s-drumroll-cue s-rise" style={at(3)}>
          Drumroll, please
          <span className="sr-only">…</span>
          <span className="s-drumroll-dots" aria-hidden="true">
            <i className="loop">.</i>
            <i className="loop">.</i>
            <i className="loop">.</i>
          </span>
        </p>
      </div>
      {/* After the copy, so screen readers hear the question first. */}
      <div className="ian-spot">
        <Silhouette archetype={archetype} />
      </div>
    </div>
  );
}
