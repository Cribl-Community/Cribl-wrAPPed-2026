import Ian from '../../art/Ian';
import { ianLabel } from '../../art/costumes';
import type { Costume } from '../../art/costumes';
import Chars from '../motion/Chars';
import Words from '../motion/Words';
import { workspaceFromApiUrl } from '../../data/format';
import { at } from './slide';
import type { SlideProps } from './slide';
import './slides.css';

interface CoverProps extends SlideProps {
  /** Where the workspace name comes from; defaults to the platform's API URL. */
  apiUrl?: string;
  /** What Ian wears; plain on the cover (the `?costume=` dev switch can dress him). */
  costume?: Costume;
}

/**
 * Slide 1: "Your 2026 in the main workspace", with a huge multi-color year as the hero. The
 * workspace line is left out when there's no Cloud workspace name. The name shows on screen only.
 * Plain Ian waves from his own zone on the right; the slide pads its copy clear of it (`.s-ian`,
 * ruling R30), and he arrives after the copy (motion brief: "Ian or marks" last).
 */
export default function Cover({ story, headingId, apiUrl = window.CRIBL_API_URL, costume = 'plain' }: CoverProps) {
  const ws = typeof apiUrl === 'string' ? workspaceFromApiUrl(apiUrl) : undefined;
  const year = String(story.stats.year);
  const wsLine = ws ? `in the ${ws} workspace` : undefined;
  const title = wsLine ? `Your ${year} ${wsLine}` : `Your ${year}`;
  return (
    <div className="s s-cover s-ian">
      <div className="s-inner">
        <p className="eyebrow s-rise" style={at(0)}>Cribl Wrapped</p>
        <h1 id={headingId} className="s-cover-title" aria-label={title}>
          <span className="s-cover-your s-rise" aria-hidden="true" style={at(0)}>Your</span>
          <span className="s-cover-year s-step" aria-hidden="true" style={at(1)}>
            <Chars text={year} gradient />
          </span>
          {wsLine && ws ? (
            <span className="s-cover-ws s-step" aria-hidden="true" style={at(2)}>
              <Words text={wsLine} hl={[{ w: ws, c: 'lime' }]} />
            </span>
          ) : null}
        </h1>
        <p className="lede s-step" style={at(3)}>
          <Words
            text="Scroll to see what you built, moved and tamed this year."
            hl={[{ w: 'built', c: 'teal' }, { w: 'moved', c: 'violet' }, { w: 'tamed', c: 'kumquat' }]}
          />
        </p>
      </div>
      {/* After the copy, so screen readers hear the heading first. */}
      <div className="ian-spot" style={at(4)}>
        <Ian costume={costume} label={ianLabel(costume)} />
      </div>
    </div>
  );
}
