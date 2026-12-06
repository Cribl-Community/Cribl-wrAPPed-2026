import type { CSSProperties } from 'react';
import Ian from '../../art/Ian';
import { ianLabel } from '../../art/costumes';
import { CALLOUT_ROTATION, slidePalette } from '../../bg/palette';
import type { Callout as CalloutData } from '../../rules/callouts';
import Chars from '../motion/Chars';
import Words from '../motion/Words';
import { at } from './slide';
import type { SlideProps } from './slide';
import './slides.css';

interface CalloutProps extends SlideProps {
  callout: CalloutData;
}

/** The longest word in `text`, in letters: the name never breaks inside a word, so it sets the size. */
const longestWord = (text: string) => Math.max(1, ...text.split(/\s+/).filter(Boolean).map((w) => [...w].length));

/**
 * One earned callout (spec "Callouts"): its name in huge gradient letters, its line, and Ian in
 * that callout's costume in his own zone on the right (`.s-ian`, ruling R30). Callout pages rotate
 * palettes (bg/palette.ts); the name's gradient follows the slide's palette. Ian enters from the
 * click (Shell's `.arriving`) rather than last, so he cross-fades with the outgoing Ian.
 */
export default function Callout({ story, headingId, callout }: CalloutProps) {
  const index = story.slides.findIndex((s) => s.id === `callout-${callout.id}`);
  // A callout not in the story (never, from buildStory) still gets a callout palette.
  const palette = index >= 0 ? slidePalette(story.slides, index) : CALLOUT_ROTATION[0];
  return (
    <div className={`s s-ian s-callout s-callout-${palette}`} style={{ '--len': longestWord(callout.name) } as CSSProperties}>
      <div className="s-inner">
        <h2 id={headingId} className="s-callout-name s-step" style={at(0)} aria-label={callout.name}>
          <span aria-hidden="true"><Chars text={callout.name} gradient /></span>
        </h2>
        <p className="lede s-callout-line s-step" style={at(1)}>
          <Words text={callout.line} />
        </p>
      </div>
      {/* After the copy, so screen readers hear the name first. */}
      <div className="ian-spot">
        <Ian costume={callout.id} label={ianLabel(callout.id)} />
      </div>
    </div>
  );
}
