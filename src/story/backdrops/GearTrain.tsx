import { useId } from 'react';
import type { CSSProperties } from 'react';
import './backdrops.css';

/** A spur gear outline centred on 0,0: z teeth on pitch radius m·z/2, with a hub hole. */
function gearPath(z: number, m: number): string {
  const r = (m * z) / 2;
  const ro = r + m * 0.9; // tip
  const rr = r - m * 1.1; // root
  const pitch = (Math.PI * 2) / z;
  const pt = (a: number, rad: number) => `${(Math.cos(a) * rad).toFixed(2)},${(Math.sin(a) * rad).toFixed(2)}`;
  let d = '';
  for (let k = 0; k < z; k++) {
    const a = k * pitch;
    // root, flank up, flat tip, flank down (the tooth centred on angle a)
    const pts = [pt(a - pitch * 0.5, rr), pt(a - pitch * 0.27, rr), pt(a - pitch * 0.16, ro), pt(a + pitch * 0.16, ro), pt(a + pitch * 0.27, rr)];
    d += (k === 0 ? `M${pts[0]}` : ` L${pts[0]}`) + pts.slice(1).map((p) => ` L${p}`).join('');
  }
  const hole = r * 0.28;
  return `${d} Z M${hole},0 A${hole},${hole} 0 1 0 ${-hole},0 A${hole},${hole} 0 1 0 ${hole},0 Z`;
}

interface GearSpec { z: number; x: number; y: number; rot: number; dir: 1 | -1 }

/** A meshing train: each gear sits on the previous one at the given angle (degrees), phased so teeth interleave. */
function gearTrain(m: number, first: { z: number; x: number; y: number }, chain: { z: number; angle: number }[]): GearSpec[] {
  const out: GearSpec[] = [{ ...first, rot: 0, dir: 1 }];
  for (const next of chain) {
    const prev = out[out.length - 1];
    const dist = (m * (prev.z + next.z)) / 2;
    const th = (next.angle * Math.PI) / 180;
    const pitchPrev = 360 / prev.z;
    // A tooth of the previous gear sits `off` degrees behind the contact line; the matching gap on
    // this gear sits off·(z_prev/z_next) degrees past its own contact direction (angle + 180).
    const off = (((next.angle - prev.rot) % pitchPrev) + pitchPrev) % pitchPrev;
    const rot = next.angle + 180 + off * (prev.z / next.z) - 180 / next.z;
    out.push({ z: next.z, x: prev.x + Math.cos(th) * dist, y: prev.y + Math.sin(th) * dist, rot, dir: prev.dir === 1 ? -1 : 1 });
  }
  return out;
}

const M = 14;
const GEARS = gearTrain(M, { z: 24, x: 0, y: 0 }, [
  { z: 14, angle: -38 },
  { z: 20, angle: -100 },
  { z: 10, angle: 10 },
]);
const PAD = M * 2;
const XS = GEARS.flatMap((g) => [g.x - (M * g.z) / 2 - PAD, g.x + (M * g.z) / 2 + PAD]);
const YS = GEARS.flatMap((g) => [g.y - (M * g.z) / 2 - PAD, g.y + (M * g.z) / 2 + PAD]);
const VIEW_BOX = [Math.min(...XS), Math.min(...YS), Math.max(...XS) - Math.min(...XS), Math.max(...YS) - Math.min(...YS)]
  .map((v) => v.toFixed(1))
  .join(' ');

/**
 * What you built (motion brief): a train of four meshing gears in the lime outline style, low on
 * the right and running off the slide's bottom edge, inside the art band (backdrops.css). They pop in one at a time, then turn slowly while the
 * slide is shown (speeds follow tooth counts; neighbours turn opposite ways). Illustrative, not data.
 */
export default function GearTrain() {
  const id = `gf${useId().replace(/[^\w-]/g, '')}`;
  return (
    <div className="backdrop backdrop-band backdrop-gears loop" aria-hidden="true">
      <svg className="bd-gears" viewBox={VIEW_BOX} preserveAspectRatio="xMaxYMax meet" focusable="false">
        <defs>
          <radialGradient id={id}>
            <stop className="bd-gear-stop" offset="0.3" stopOpacity="0.02" />
            <stop className="bd-gear-stop" offset="1" stopOpacity="0.2" />
          </radialGradient>
        </defs>
        {GEARS.map((g, i) => (
          <g key={i} transform={`translate(${g.x.toFixed(1)} ${g.y.toFixed(1)}) rotate(${g.rot.toFixed(2)})`}>
            <g className="bd-gear-in" style={{ '--i': i } as CSSProperties}>
              <g className="bd-gear loop" style={{ '--z': g.z, '--dir': g.dir === 1 ? 'normal' : 'reverse' } as CSSProperties}>
                <path className="bd-gear-glow" d={gearPath(g.z, M)} />
                <path className="bd-gear-body" d={gearPath(g.z, M)} fill={`url(#${id})`} />
              </g>
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
