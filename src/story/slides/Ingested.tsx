import Odometer from '../motion/Odometer';
import Words from '../motion/Words';
import GrowthGraph from '../backdrops/GrowthGraph';
import { DAY, YEAR_START } from '../../config';
import { formatBytes } from '../../data/format';
import { at } from './slide';
import type { SlideProps } from './slide';
import './slides.css';

/** A UTC calendar date, like "July 7" (usage rows are UTC days). */
const utcDay = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

/**
 * Slide 2: the calendar-year total as one extra-large number, plus the busiest day, over a quiet
 * graph of the running total. When the rows don't reach back to Jan 1, the label says since when.
 */
export default function Ingested({ story, headingId }: SlideProps) {
  const { usage, year } = story.stats;
  const u = usage.ok ? usage.value : undefined;
  const late = u !== undefined && u.firstDay >= YEAR_START + DAY;
  const total = u ? formatBytes(u.inBytes) : undefined;
  const busiest = u && u.busiestDay.inBytes > 0 ? formatBytes(u.busiestDay.inBytes) : undefined;
  return (
    <div className="s s-ingested">
      {u ? <GrowthGraph values={u.weeks.map((w) => w.inBytes)} /> : null}
      <div className="s-inner">
        <h2 id={headingId} className="eyebrow s-rise" style={at(0)}>
          {u && late ? `Data ingested since ${utcDay(u.firstDay)}, ${year}` : `Data ingested in ${year}`}
        </h2>
        {total ? (
          <>
            <p className="s-big s-step" style={at(1)} role="img" aria-label={`${total.value} ${total.unit}`}>
              {/* The wrapper carries the one accessible name; the number's own label stays out of the tree. */}
              <span aria-hidden="true"><Odometer text={total.value} /></span>
              <span className="s-unit" aria-hidden="true">{total.unit}</span>
            </p>
            <p className="lede s-step" style={at(2)}>
              <Words text="flowed through Cribl." hl={[{ w: 'Cribl', c: 'teal' }]} />
            </p>
          </>
        ) : null}
        {u && busiest ? (
          <p className="note s-rise" style={at(3)}>
            Busiest day: {utcDay(u.busiestDay.t)} ({busiest.value} {busiest.unit})
          </p>
        ) : null}
      </div>
    </div>
  );
}
