import './backdrops.css';
import { useId } from 'react';
import { cumulative, END_X, H, MIN_POINTS, reversed, smooth, svgId, toXY, W } from './graph';
import Tip from './Tip';

interface SavedGraphProps {
  inValues: number[];
  outValues: number[];
  /** The saved band between the lines. */
  band?: string;
  /** The data-out line. */
  color?: string;
}

/**
 * Reduced: running totals of data in (faint white line) and data out (bright line); the widening
 * band between them is the data saved. Both scale to the total in, so the gap is honest.
 */
export default function SavedGraph({ inValues, outValues, band = 'var(--c-violet)', color = 'var(--c-cyan)' }: SavedGraphProps) {
  const id = svgId(useId());
  const n = Math.min(inValues.length, outValues.length);
  if (n < MIN_POINTS) return null;
  const total = inValues.slice(0, n).reduce((a, v) => a + Math.max(0, v), 0);
  const inPts = toXY(cumulative(inValues.slice(0, n), total));
  const outPts = toXY(cumulative(outValues.slice(0, n), total));
  const inLine = smooth(inPts);
  const outLine = smooth(outPts);
  const between = `${inLine} ${reversed(outPts)} Z`;
  const under = `${outLine} L${END_X},${H} L0,${H} Z`;
  return (
    <div className="backdrop backdrop-graph loop" aria-hidden="true">
      <svg className="bd-graph" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: band, stopOpacity: 0.18 }} />
            <stop offset="1" style={{ stopColor: band, stopOpacity: 0.5 }} />
          </linearGradient>
          <linearGradient id={`u${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: color, stopOpacity: 0.1 }} />
            <stop offset="1" style={{ stopColor: color, stopOpacity: 0 }} />
          </linearGradient>
          <clipPath id={`c${id}`}>
            <rect className="bd-wipe" x="0" y="0" width={W} height={H} />
          </clipPath>
        </defs>
        <path d={under} fill={`url(#u${id})`} clipPath={`url(#c${id})`} />
        <path d={between} fill={`url(#b${id})`} clipPath={`url(#c${id})`} />
        <g clipPath={`url(#c${id})`}>
          <path className="bd-line bd-faint" d={inLine} />
          <path className="bd-glow" d={outLine} style={{ stroke: color }} />
          <path className="bd-line" d={outLine} style={{ stroke: color }} />
        </g>
      </svg>
      <Tip at={inPts.at(-1)} color={band} faint />
      <Tip at={outPts.at(-1)} color={color} />
    </div>
  );
}
