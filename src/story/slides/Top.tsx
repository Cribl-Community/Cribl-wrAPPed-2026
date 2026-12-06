import RankBars from '../backdrops/RankBars';
import { formatBytes, formatWindow } from '../../data/format';
import type { TopItem } from '../../data/types';
import { at } from './slide';
import type { SlideProps } from './slide';
import './slides.css';

const ROWS = 5;

function TopList({ title, rows, step }: { title: string; rows: TopItem[]; step: number }) {
  return (
    <div className="s-top-col">
      <h3 className="s-top-title s-rise" style={at(step)}>{title}</h3>
      <ol className="s-top-list">
        {rows.map((r, i) => {
          const b = formatBytes(r.bytes);
          return (
            <li key={r.id} className="s-row" style={at(step, i)}>
              <span className="s-row-rank" aria-hidden="true">{i + 1}</span>
              <span className="s-row-id" title={r.id}>{r.id}</span>
              <span className="s-row-v">{b.value} {b.unit}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * Slide 4: the top 5 sources and destinations by bytes, labeled with the window used: "last 30
 * days", the real shorter coverage, or "recently (last 24 hours)" for the Monitoring fallback. A
 * side whose read failed is left out. Faint kumquat bars of the real volumes sit behind.
 */
export default function Top({ story, headingId }: SlideProps) {
  const { top } = story.stats;
  const t = top.ok ? top.value : undefined;
  const sources = t && t.failedSide !== 'sources' ? t.sources.slice(0, ROWS) : [];
  const destinations = t && t.failedSide !== 'destinations' ? t.destinations.slice(0, ROWS) : [];
  const short = top.ok ? formatWindow(top.window) : undefined;
  const label = t?.recent ? 'recently (last 24 hours)' : short ? `last ${short}` : 'last 30 days';
  const bars = (sources.length > 0 ? sources : destinations).map((r) => r.bytes);
  return (
    <div className="s s-top">
      {t ? <RankBars values={bars} /> : null}
      <div className="s-inner">
        <h2 id={headingId} className="eyebrow s-rise" style={at(0)}>
          {t ? `Top 5 busiest · ${label}` : 'Top 5 busiest'}
        </h2>
        {sources.length > 0 || destinations.length > 0 ? (
          <div className="s-tops">
            {sources.length > 0 ? <TopList title="Sources" rows={sources} step={1} /> : null}
            {destinations.length > 0 ? <TopList title="Destinations" rows={destinations} step={sources.length > 0 ? 2 : 1} /> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
