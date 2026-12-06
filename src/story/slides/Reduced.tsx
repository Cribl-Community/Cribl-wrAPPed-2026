import Scramble from '../motion/Scramble';
import Words from '../motion/Words';
import SavedGraph from '../backdrops/SavedGraph';
import { formatBytes } from '../../data/format';
import { reductionPercent } from '../../data/usage';
import { at } from './slide';
import type { SlideProps } from './slide';
import './slides.css';

/** Below this the percent would round to 0, and the slide never brags "0% reduced" (availability.ts). */
const MIN_PERCENT = 0.5;

/**
 * Slide 3: percent reduced (extra-large) and the data saved, over a quiet graph of data in vs out
 * with the saved band between them. Nothing but the heading when the percent would round to 0.
 */
export default function Reduced({ story, headingId }: SlideProps) {
  const { usage } = story.stats;
  const u = usage.ok && reductionPercent(usage.value) >= MIN_PERCENT ? usage.value : undefined;
  const pct = u ? Math.round(reductionPercent(u)) : 0;
  const saved = u ? formatBytes(u.inBytes - u.outBytes) : undefined;
  return (
    <div className="s s-reduced">
      {u ? <SavedGraph inValues={u.weeks.map((w) => w.inBytes)} outValues={u.weeks.map((w) => w.outBytes)} /> : null}
      <div className="s-inner">
        <h2 id={headingId} className="eyebrow s-rise" style={at(0)}>Data reduced</h2>
        {u && saved ? (
          <>
            <p className="s-big s-step" style={at(1)}>
              <Scramble value={pct} suffix="%" />
            </p>
            <p className="lede s-step" style={at(2)}>
              <Words
                text={`${saved.value} ${saved.unit} your destinations never had to store.`}
                hl={[{ w: saved.value, c: 'violet' }, { w: saved.unit, c: 'violet' }]}
              />
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}
