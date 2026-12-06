import './backdrops.css';
import { useId } from 'react';
import { cumulative, END_X, H, MIN_POINTS, smooth, svgId, toXY, W } from './graph';
import Tip from './Tip';

interface GrowthGraphProps {
  /** One value per period (weekly data in); the graph is their running total. */
  values: number[];
  color?: string;
}

/**
 * Ingested: the running total of weekly data in, climbing to the right. One line with a fill under
 * it and an end dot. Real shape, no markings; decorative, so hidden from assistive tech.
 */
export default function GrowthGraph({ values, color = 'var(--c-cyan)' }: GrowthGraphProps) {
  const id = svgId(useId());
  if (values.length < MIN_POINTS) return null;
  const pts = toXY(cumulative(values));
  const line = smooth(pts);
  const area = `${line} L${END_X},${H} L0,${H} Z`;
  return (
    <div className="backdrop backdrop-graph loop" aria-hidden="true">
      <svg className="bd-graph" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: color, stopOpacity: 0.22 }} />
            <stop offset="1" style={{ stopColor: color, stopOpacity: 0 }} />
          </linearGradient>
          <linearGradient id={`l${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: color, stopOpacity: 0.15 }} />
            <stop offset="0.6" style={{ stopColor: color, stopOpacity: 0.85 }} />
            <stop offset="1" style={{ stopColor: 'var(--c-snow)' }} />
          </linearGradient>
          <clipPath id={`c${id}`}>
            <rect className="bd-wipe" x="0" y="0" width={W} height={H} />
          </clipPath>
        </defs>
        <path d={area} fill={`url(#a${id})`} clipPath={`url(#c${id})`} />
        <g clipPath={`url(#c${id})`}>
          <path className="bd-glow" d={line} style={{ stroke: color }} />
          <path className="bd-line" d={line} stroke={`url(#l${id})`} />
        </g>
      </svg>
      <Tip at={pts.at(-1)} color={color} />
    </div>
  );
}
