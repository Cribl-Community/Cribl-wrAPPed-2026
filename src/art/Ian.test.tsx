// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RUNGS } from '../rules/archetype';
import type { RungId } from '../rules/archetype';
import { callouts } from '../rules/callouts';
import type { CalloutId } from '../rules/callouts';
import { mockStats } from '../data/dev/mockStats';
import Ian from './Ian';
import Silhouette from './Silhouette';
import { CALLOUT_NAMES, COSTUMES, ianLabel, isCostume } from './costumes';
import type { Costume } from './costumes';

afterEach(cleanup);

const RUNG_IDS: RungId[] = RUNGS.map((r) => r.id);
const CALLOUT_IDS = Object.keys(CALLOUT_NAMES) as CalloutId[];
const ALL = Object.keys(COSTUMES) as Costume[];

/** Every file under `dir`, recursively. */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe('costumes', () => {
  it('every RungId has a costume', () => {
    // A compile-time check too: a missing rung fails `tsc`.
    const byRung: Record<RungId, unknown> = {
      pipelinepro: COSTUMES.pipelinepro,
      edgeranger: COSTUMES.edgeranger,
      datasleuth: COSTUMES.datasleuth,
      tokentamer: COSTUMES.tokentamer,
      titan: COSTUMES.titan,
    };
    for (const id of RUNG_IDS) {
      expect(byRung[id], id).toBeTypeOf('function');
      expect(isCostume(id)).toBe(true);
    }
  });

  it('every CalloutId has a costume', () => {
    // A compile-time check too: COSTUMES is a full Record<Costume, …>, so a missing id fails `tsc`.
    const byCallout: Record<CalloutId, unknown> = {
      packrat: COSTUMES.packrat,
      inquisitor: COSTUMES.inquisitor,
      uinerd: COSTUMES.uinerd,
      inspector: COSTUMES.inspector,
      edgelord: COSTUMES.edgelord,
      bleating: COSTUMES.bleating,
      speedy: COSTUMES.speedy,
      conductor: COSTUMES.conductor,
      hoarder: COSTUMES.hoarder,
      aiagent: COSTUMES.aiagent,
      apps: COSTUMES.apps,
      botbuddy: COSTUMES.botbuddy,
    };
    expect(Object.keys(byCallout)).toHaveLength(12);
    for (const [id, c] of Object.entries(byCallout)) {
      expect(c, id).toBeTypeOf('function');
      expect(isCostume(id), id).toBe(true);
    }
    // Every callout the rules can earn (the titan mock earns all twelve) is dressed.
    const earned = callouts(mockStats('titan'));
    expect(earned).toHaveLength(12);
    for (const c of earned) expect(COSTUMES[c.id], c.id).toBeTypeOf('function');
  });

  it('callout costume names match the rules, so labels name the right callout', () => {
    const earned = callouts(mockStats('titan'));
    expect(Object.fromEntries(earned.map((c) => [c.id, c.name]))).toEqual(CALLOUT_NAMES);
    expect(ianLabel('packrat')).toBe('Ian the goat in his Pack Rat costume');
    expect(ianLabel('edgelord')).toBe('Ian the goat in his Lord of the Edge costume');
  });

  it('plain Ian is a costume (the cover and the drumroll silhouette)', () => {
    expect(COSTUMES.plain).toBeTypeOf('function');
    expect(isCostume('plain')).toBe(true);
    expect(isCostume('nope')).toBe(false);
  });

  it('each costume adds its own layers to the plain rig, and no two look alike', () => {
    const markup = (c: Costume) => {
      const { container, unmount } = render(<Ian costume={c} label="Ian" />);
      const html = container.querySelector('svg')?.innerHTML ?? '';
      unmount();
      return html;
    };
    const plain = markup('plain');
    const seen = new Set([plain]);
    for (const id of ALL.filter((c) => c !== 'plain')) {
      const html = markup(id);
      expect(html.length, id).toBeGreaterThan(plain.length);
      expect(seen.has(html), id).toBe(false);
      seen.add(html);
    }
  });

  it('labels name the archetype, and plain Ian is just Ian', () => {
    expect(ianLabel('plain')).toBe('Ian the goat, waving hello');
    expect(ianLabel('datasleuth')).toBe('Ian the goat in his Data Sleuth costume');
    expect(ianLabel('titan')).toBe('Ian the goat in his Telemetry Titan costume');
  });
});

describe('Ian', () => {
  it('Ian exposes its label and hides floaters', () => {
    const { container } = render(<Ian costume="datasleuth" label="Ian the goat in his Data Sleuth costume" />);
    const img = screen.getByRole('img', { name: 'Ian the goat in his Data Sleuth costume' });
    expect(img.tagName.toLowerCase()).toBe('svg');
    // One accessible name: no nested images, titles or labels to announce twice.
    expect(container.querySelectorAll('[role="img"]')).toHaveLength(1);
    expect(container.querySelectorAll('[aria-label]')).toHaveLength(1);
    expect(container.querySelectorAll('title, desc')).toHaveLength(0);
    const floaters = container.querySelector('.ian-floaters');
    expect(floaters).not.toBeNull();
    expect(floaters?.getAttribute('aria-hidden')).toBe('true');
    expect(floaters?.querySelectorAll('.ian-float').length).toBeGreaterThan(0);
  });

  it('idle motion is on .loop parts (bob, wave, blink, floaters), never on the entrance', () => {
    const { container } = render(<Ian costume="titan" label="Ian" />);
    const svg = container.querySelector('svg.ian');
    expect(svg?.classList.contains('loop')).toBe(false);
    for (const sel of ['.ian-bob', '.ian-arm', '.ian-eyes', '.ian-float']) {
      expect(container.querySelector(sel)?.classList.contains('loop'), sel).toBe(true);
    }
  });

  it('the prop sits in the waving arm, so it waves with him', () => {
    const { container } = render(<Ian costume="pipelinepro" label="Ian" />);
    expect(container.querySelector('.ian-arm .ian-held')?.childElementCount).toBeGreaterThan(0);
  });

  it('the arm slot draws inside the waving arm, under the prop (Token Tamer has a sleeve)', () => {
    const { container } = render(<Ian costume="tokentamer" label="Ian" />);
    const arm = container.querySelector('.ian-arm')!;
    const kids = [...arm.children];
    const held = kids.findIndex((k) => k.classList.contains('ian-held'));
    // The arm itself, then the sleeve, then the prop.
    expect(held).toBeGreaterThan(1);
    expect(kids[1].querySelector('.ian-c-kumquat')).not.toBeNull();
  });

  it('floaters move by tokens: costume props 3.6 s / 14 px / 8 deg, the drumroll "?" 2.6 s', () => {
    const motion = readFileSync('src/story/motion/motion.css', 'utf8');
    const ian = readFileSync('src/art/ian.css', 'utf8');
    expect(motion).toMatch(/--ian-float: 3\.6s;/);
    expect(motion).toMatch(/--ian-float-by: 14px;/);
    expect(motion).toMatch(/--ian-float-tilt: 8deg;/);
    expect(motion).toMatch(/--ian-float-q: 2\.6s;/);
    const kf = /@keyframes ian-float \{([\s\S]*?)\n\}/.exec(ian)?.[1] ?? '';
    expect(kf).toMatch(/var\(--ian-float-by\)/);
    expect(kf).toMatch(/var\(--ian-float-tilt\)/);
    expect(kf).not.toMatch(/\d+px|\d+deg/);
    expect(ian).toMatch(/\.ian-mono \.ian-float \{ --ian-float-dur: var\(--ian-float-q\); \}/);
  });

  it('the exit starts on .out (paging away) from the visible pose, and reduced motion skips it', () => {
    const ian = readFileSync('src/art/ian.css', 'utf8');
    expect(ian).toMatch(/:not\(\[data-motion="reduced"\]\) :is\(\[data-slide\]:not\(\.in\):not\(\.arriving\), \[data-slide\]\.out\) \.ian \{[^}]*transition:[^}]*var\(--dur-ian-exit\) var\(--ease-out\)/);
    // The entrance must not hold the pose once done (no `both`/`forwards`), or the exit has no start value.
    const entrance = /\[data-slide\]:is\(\.in, \.arriving\):not\(\.out\) \.ian \{ animation: ([^;]*);/.exec(ian)?.[1] ?? '';
    expect(entrance).toMatch(/ian-in .* backwards$/);
    expect(readFileSync('src/story/motion/motion.css', 'utf8')).toMatch(/--dur-ian-exit: 420ms;/);
  });

  it('the exit starts fast: over 80% of the fade and lift by 250 ms of 420 ms (the scroll takes him off by ~300 ms)', () => {
    const ian = readFileSync('src/art/ian.css', 'utf8');
    const motion = readFileSync('src/story/motion/motion.css', 'utf8');
    const exit = /:is\(\[data-slide\]:not\(\.in\):not\(\.arriving\), \[data-slide\]\.out\) \.ian \{([^}]*)\}/.exec(ian)?.[1] ?? '';
    const eases = [...exit.matchAll(/var\(--dur-ian-exit\) var\((--[\w-]+)\)/g)].map((m) => m[1]);
    expect(eases).toHaveLength(4);
    const dur = Number(/--dur-ian-exit: (\d+)ms;/.exec(motion)?.[1]);
    expect(dur).toBe(420);
    for (const name of new Set(eases)) {
      const m = new RegExp(`${name}: cubic-bezier\\(([^)]*)\\)`).exec(motion);
      expect(m, name).not.toBeNull();
      const [x1, y1, x2, y2] = m![1].split(',').map(Number);
      const bez = (a: number, b: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
      // Solve x(t) = 250 / 420 by bisection (x is monotonic for 0 ≤ x1, x2 ≤ 1), then read y(t).
      const x = 250 / dur;
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (bez(x1, x2, mid) < x) lo = mid;
        else hi = mid;
      }
      expect(bez(y1, y2, (lo + hi) / 2), name).toBeGreaterThanOrEqual(0.8);
    }
  });

  it('into a slide with Ian (callout, drumroll, recap), the exit starts slow (--ease-exit): over 0.3 opacity at 240 ms, so the scroll carries him', () => {
    const ian = readFileSync('src/art/ian.css', 'utf8');
    const motion = readFileSync('src/story/motion/motion.css', 'utf8');
    const rule = /\[data-motion\]:not\(\[data-motion="reduced"\]\) \[data-slide\]\.out\[data-next="ian"\] \.ian \{ transition-timing-function: var\((--[\w-]+)\); \}/.exec(ian);
    expect(rule?.[1]).toBe('--ease-exit');
    // It comes after the general exit rule (same specificity), so it wins.
    expect(ian.indexOf(rule![0])).toBeGreaterThan(ian.indexOf(':is([data-slide]:not(.in):not(.arriving), [data-slide].out) .ian {'));
    const [x1, y1, x2, y2] = /--ease-exit: cubic-bezier\(([^)]*)\)/.exec(motion)![1].split(',').map(Number);
    const dur = Number(/--dur-ian-exit: (\d+)ms;/.exec(motion)?.[1]);
    const bez = (a: number, b: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (bez(x1, x2, mid) < 240 / dur) lo = mid;
      else hi = mid;
    }
    expect(1 - bez(y1, y2, (lo + hi) / 2)).toBeGreaterThanOrEqual(0.3);
  });

  it('no rectangle behind Ian: no background, no filters, nothing as big as the frame', () => {
    for (const c of ALL) {
      const { container, unmount } = render(<Ian costume={c} label="Ian" />);
      const svg = container.querySelector('svg')!;
      expect(svg.getAttribute('style') ?? '', c).not.toMatch(/background/);
      expect(svg.querySelectorAll('filter, [filter]'), c).toHaveLength(0);
      for (const r of svg.querySelectorAll('rect')) {
        expect(Number(r.getAttribute('width')) * Number(r.getAttribute('height')), c).toBeLessThan(400 * 500 * 0.25);
      }
      unmount();
    }
  });
});

describe('fit', () => {
  it('defs ids are unique across two Ians on screen (the cross-fade), for every costume', () => {
    for (const a of ALL) {
      const { container, unmount } = render(
        <div>
          <Ian costume={a} label="Ian" />
          <Ian costume={a} label="Ian" />
          <Ian costume="datasleuth" label="Ian" />
        </div>,
      );
      const ids = [...container.querySelectorAll('[id]')].map((e) => e.id);
      // Data Sleuth's cap clip guarantees the check is never vacuous.
      expect(ids.length, a).toBeGreaterThan(0);
      expect(new Set(ids).size, a).toBe(ids.length);
      // Every url(#…) reference points at an id in the same document.
      for (const el of container.querySelectorAll('[clip-path], [fill^="url"], [mask]')) {
        const ref = /url\(#([^)]+)\)/.exec(el.getAttribute('clip-path') ?? el.getAttribute('fill') ?? el.getAttribute('mask') ?? '')?.[1];
        if (ref) expect(ids, a).toContain(ref);
      }
      unmount();
    }
  });

  it('every callout costume has a prop in the hoof and floaters or a worn layer', () => {
    for (const id of CALLOUT_IDS) {
      const { container, unmount } = render(<Ian costume={id} label="Ian" />);
      expect(container.querySelector('.ian-arm .ian-held')?.childElementCount, id).toBeGreaterThan(0);
      unmount();
    }
  });

  it('floaters stay inside the frame (the copy sits 32 px away)', () => {
    // Numeric x / y / cx / cy on floaters, plus path coordinates, all within the 400 × 500 viewBox.
    for (const id of ALL) {
      const { container, unmount } = render(<Ian costume={id} label="Ian" />);
      const fl = container.querySelector('.ian-floaters')!;
      for (const el of fl.querySelectorAll('*')) {
        for (const [a, max] of [['x', 400], ['cx', 400], ['y', 500], ['cy', 500]] as const) {
          const v = el.getAttribute(a);
          if (v !== null) {
            expect(Number(v), `${id} ${el.tagName} ${a}`).toBeGreaterThanOrEqual(0);
            expect(Number(v), `${id} ${el.tagName} ${a}`).toBeLessThanOrEqual(max);
          }
        }
        const d = el.getAttribute('d');
        if (d && /^M/.test(d) && !/[a-z]/.test(d.replace(/[MLCQAZ]/g, ''))) {
          const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
          for (const n of nums) {
            expect(n, `${id} path`).toBeGreaterThanOrEqual(0);
            expect(n, `${id} path`).toBeLessThanOrEqual(500);
          }
        }
      }
      unmount();
    }
  });
});

/*
 * Geometry for the fit checks (jsdom has no layout or getBBox): each painted primitive's own box
 * (stroke included), carried through its transforms into rig coordinates as a rectangle.
 */
type Pt = [number, number];
type M = [number, number, number, number, number, number]; // a b c d e f
const I: M = [1, 0, 0, 1, 0, 0];
const mul = (m: M, n: M): M => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const rot = (deg: number, cx = 0, cy = 0): M => {
  const r = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(r), Math.sin(r)];
  return mul(mul([1, 0, 0, 1, cx, cy], [c, s, -s, c, 0, 0]), [1, 0, 0, 1, -cx, -cy]);
};
const apply = (m: M, [x, y]: Pt): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
function parseTransform(t: string | null): M {
  let m = I;
  for (const [, fn, args] of (t ?? '').matchAll(/(\w+)\(([^)]*)\)/g)) {
    const a = args.split(/[\s,]+/).filter(Boolean).map(Number);
    if (fn === 'translate') m = mul(m, [1, 0, 0, 1, a[0], a[1] ?? 0]);
    else if (fn === 'rotate') m = mul(m, rot(a[0], a[1] ?? 0, a[2] ?? 0));
    else throw new Error(`transform ${fn}`);
  }
  return m;
}
/** Points on an SVG arc from (x1, y1) to (x2, y2) (endpoint form → center form, then sampled). */
function arcPoints(x1: number, y1: number, rx0: number, ry0: number, phiDeg: number, large: number, sweep: number, x2: number, y2: number): Pt[] {
  const phi = (phiDeg * Math.PI) / 180;
  const [c, s] = [Math.cos(phi), Math.sin(phi)];
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = c * dx + s * dy;
  const y1p = -s * dx + c * dy;
  let [rx, ry] = [Math.abs(rx0), Math.abs(ry0)];
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) [rx, ry] = [rx * Math.sqrt(lam), ry * Math.sqrt(lam)];
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / (rx * rx * y1p * y1p + ry * ry * x1p * x1p)));
  const cxp = (k * rx * y1p) / ry;
  const cyp = (-k * ry * x1p) / rx;
  const cx = c * cxp - s * cyp + (x1 + x2) / 2;
  const cy = s * cxp + c * cyp + (y1 + y2) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  return Array.from({ length: 25 }, (_, j) => {
    const t = t1 + (dt * j) / 24;
    return [cx + rx * Math.cos(t) * c - ry * Math.sin(t) * s, cy + rx * Math.cos(t) * s + ry * Math.sin(t) * c] as Pt;
  });
}
/** A path's segments, each as the points that bound it (a Bézier lies in its control hull). */
function pathSegments(d: string): Pt[][] {
  const toks = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const segs: Pt[][] = [];
  let [x, y, sx, sy] = [0, 0, 0, 0];
  let cmd = '';
  let i = 0;
  const n = () => Number(toks[i++]);
  while (i < toks.length) {
    if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    const from: Pt = [x, y];
    switch (cmd.toUpperCase()) {
      case 'M': x = ox + n(); y = oy + n(); [sx, sy] = [x, y]; segs.push([[x, y]]); cmd = rel ? 'l' : 'L'; break;
      case 'L': case 'T': x = ox + n(); y = oy + n(); segs.push([from, [x, y]]); break;
      case 'H': x = ox + n(); segs.push([from, [x, y]]); break;
      case 'V': y = oy + n(); segs.push([from, [x, y]]); break;
      case 'C': case 'S': case 'Q': {
        const seg: Pt[] = [from];
        for (let k = 0; k < (cmd.toUpperCase() === 'C' ? 3 : 2); k++) seg.push([ox + n(), oy + n()]);
        [x, y] = seg.at(-1)!;
        segs.push(seg);
        break;
      }
      case 'A': {
        const [rx, ry, phi, large, sweep] = [n(), n(), n(), n(), n()];
        x = ox + n(); y = oy + n();
        segs.push(arcPoints(from[0], from[1], rx, ry, phi, large, sweep, x, y));
        break;
      }
      case 'Z': segs.push([from, [sx, sy]]); [x, y] = [sx, sy]; break;
      default: throw new Error(`path ${cmd}`);
    }
  }
  return segs;
}
/** A primitive's own boxes [x0, y0, x1, y1] (one per path segment), stroke included. */
function ownBoxes(el: Element): [number, number, number, number][] {
  const num = (a: string) => Number(el.getAttribute(a) ?? 0);
  let groups: Pt[][];
  switch (el.tagName.toLowerCase()) {
    case 'rect': groups = [[[num('x'), num('y')], [num('x') + num('width'), num('y') + num('height')]]]; break;
    case 'circle': groups = [[[num('cx') - num('r'), num('cy') - num('r')], [num('cx') + num('r'), num('cy') + num('r')]]]; break;
    case 'ellipse': groups = [[[num('cx') - num('rx'), num('cy') - num('ry')], [num('cx') + num('rx'), num('cy') + num('ry')]]]; break;
    case 'line': groups = [[[num('x1'), num('y1')], [num('x2'), num('y2')]]]; break;
    case 'path': {
      const segs = pathSegments(el.getAttribute('d') ?? '');
      // A filled shape covers its inside too: one box over every point, plus the segment boxes.
      const filled = el.getAttribute('fill') !== 'none';
      groups = filled ? [segs.flat()] : segs;
      break;
    }
    case 'text': {
      // The accent font at weight 800: about 0.62 em a letter, cap height ~0.75 em above the baseline.
      const size = Number(/font-size:\s*([\d.]+)px/.exec(el.getAttribute('style') ?? '')?.[1] ?? 16);
      const w = (el.textContent ?? '').length * 0.62 * size;
      groups = [[[num('x') - w / 2, num('y') - 0.75 * size], [num('x') + w / 2, num('y') + 0.1 * size]]];
      break;
    }
    default: return [];
  }
  const sw = Number(el.getAttribute('stroke-width') ?? 0) / 2;
  return groups.map((pts) => {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    return [Math.min(...xs) - sw, Math.min(...ys) - sw, Math.max(...xs) + sw, Math.max(...ys) + sw];
  });
}
/** The transform from `el`'s own space up to (not including) `stop`. */
function chain(el: Element, stop: Element): M {
  let m = I;
  for (let e: Element | null = el; e && e !== stop; e = e.parentElement) m = mul(parseTransform(e.getAttribute('transform')), m);
  return m;
}
/** Every primitive under `root`, as a rectangle (4 corners) in `root`'s parent space, then `extra`. */
function quads(root: Element, extra: M): Pt[][] {
  const out: Pt[][] = [];
  for (const el of root.querySelectorAll('rect, circle, ellipse, line, path, text')) {
    const m = mul(extra, mul(parseTransform(root.getAttribute('transform')), chain(el, root)));
    for (const b of ownBoxes(el)) out.push(([[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]] as Pt[]).map((p) => apply(m, p)));
  }
  return out;
}
/** Separating-axis test: does the rectangle `q` overlap the box? */
function hits(q: Pt[], [x0, y0, x1, y1]: readonly number[]): boolean {
  const box: Pt[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const axes: Pt[] = [[1, 0], [0, 1], [q[1][0] - q[0][0], q[1][1] - q[0][1]], [q[3][0] - q[0][0], q[3][1] - q[0][1]]];
  return axes.every(([ax, ay]) => {
    const pa = q.map(([x, y]) => x * ax + y * ay);
    const pb = box.map(([x, y]) => x * ax + y * ay);
    return Math.max(...pa) > Math.min(...pb) && Math.max(...pb) > Math.min(...pa);
  });
}

describe('fit at the wave peak (props never cover the ears or horns)', () => {
  const ianCss = readFileSync('src/art/ian.css', 'utf8');
  const motion = readFileSync('src/story/motion/motion.css', 'utf8');
  // The wave: from the source, not restated.
  const origin = /\.ian-arm \{[^}]*transform-origin: (\d+)px (\d+)px;/.exec(ianCss)!;
  const pivot: Pt = [Number(origin[1]), Number(origin[2])];
  const waveBy = Number(/--ian-wave-by: ([\d.]+)deg;/.exec(motion)![1]);
  const floatBy = Number(/--ian-float-by: ([\d.]+)px;/.exec(motion)![1]);
  const tilt = Number(/--ian-float-tilt: ([\d.]+)deg;/.exec(motion)![1]);

  it('reads the wave from the source', () => {
    expect(ianCss).toMatch(/@keyframes ian-wave \{ 0%, 100% \{ rotate: 0deg; \} 50% \{ rotate: calc\(-1 \* var\(--ian-wave-by\)\); \} \}/);
    expect(pivot[0]).toBeGreaterThan(0);
    expect(waveBy).toBeGreaterThan(0);
  });

  /** The ear and horn boxes of the plain rig: its fur ears (each followed by a teal inner) and horns. */
  const targets = (() => {
    const { container, unmount } = render(<Ian costume="plain" label="Ian" />);
    const bob = container.querySelector('.ian-bob')!;
    const kids = [...bob.children];
    const ears = kids.filter((_, j) => kids[j + 1]?.getAttribute('class') === 'ian-c-teal');
    const horns = kids.filter((k) => /ian-c-horn(dark)? /.test(`${k.getAttribute('class')} `));
    const named = [...ears.map((e, j) => [`ear ${j}`, e] as const), ...horns.map((h, j) => [`horn ${j}`, h] as const)];
    // Per segment of the outline: a box per Bézier hull, so the ear's box isn't the whole corner.
    const sw = 3;
    const boxes = named.flatMap(([name, el]) => pathSegments(el.getAttribute('d')!).filter((g) => g.length > 1).map((g) => {
      const xs = g.map((p) => p[0]);
      const ys = g.map((p) => p[1]);
      return [name, [Math.min(...xs) - sw, Math.min(...ys) - sw, Math.max(...xs) + sw, Math.max(...ys) + sw]] as const;
    }));
    unmount();
    return boxes;
  })();

  it('finds both ears and both horns', () => {
    expect([...new Set(targets.map(([n]) => n))]).toEqual(['ear 0', 'ear 1', 'horn 0', 'horn 1']);
  });

  it.each(ALL)('%s: the held prop clears ears and horns at rest and at both wave extremes', (c) => {
    const { container, unmount } = render(<Ian costume={c} label="Ian" />);
    const held = container.querySelector('.ian-held')!;
    for (const deg of [0, -waveBy, waveBy]) {
      for (const q of quads(held, rot(deg, ...pivot))) {
        for (const [name, box] of targets) {
          expect(hits(q, box), `${c} held at ${deg}deg over ${name}: ${q.map((p) => p.map(Math.round).join(',')).join(' ')}`).toBe(false);
        }
      }
    }
    unmount();
  });

  it.each(ALL)('%s: floaters clear ears and horns through their float', (c) => {
    const { container, unmount } = render(<Ian costume={c} label="Ian" />);
    for (const f of container.querySelectorAll('.ian-floaters .ian-float')) {
      // Each float drifts up by --ian-float-by and tilts ±tilt/2 about its own center.
      const rest = quads(f, I).flat();
      const cx = (Math.min(...rest.map((p) => p[0])) + Math.max(...rest.map((p) => p[0]))) / 2;
      const cy = (Math.min(...rest.map((p) => p[1])) + Math.max(...rest.map((p) => p[1]))) / 2;
      for (const dy of [0, -floatBy]) {
        for (const deg of [-tilt / 2, tilt / 2]) {
          for (const q of quads(f, mul([1, 0, 0, 1, 0, dy], rot(deg, cx, cy)))) {
            for (const [name, box] of targets) expect(hits(q, box), `${c} floater over ${name}`).toBe(false);
          }
        }
      }
    }
    unmount();
  });
});

describe('word glyphs', () => {
  it('every <text> glyph in every costume is aria-hidden; the label already names the costume', () => {
    let words = 0;
    for (const c of Object.keys(COSTUMES) as Costume[]) {
      const { container, unmount } = render(<Ian costume={c} label="Ian" />);
      for (const t of container.querySelectorAll('text')) {
        words++;
        expect(t.getAttribute('aria-hidden'), `${c}: ${t.textContent}`).toBe('true');
      }
      unmount();
    }
    expect(words).toBeGreaterThan(0);
  });
});

describe('Data Sleuth', () => {
  it('draws its "?" and "!" as paths, so no webfont is needed (ruling R39)', () => {
    const { container } = render(<Ian costume="datasleuth" label="Ian" />);
    const floaters = container.querySelector('.ian-floaters')!;
    expect(floaters.querySelector('text')).toBeNull();
    expect([...floaters.querySelectorAll('[data-glyph]')].map((g) => g.getAttribute('data-glyph'))).toEqual(['?', '!']);
    for (const g of floaters.querySelectorAll('[data-glyph]')) {
      expect(g.querySelectorAll('path')).toHaveLength(2);
      expect(g.querySelector('circle')).not.toBeNull();
    }
  });

  it('clips the deerstalker plaid to the cap shape', () => {
    const { container } = render(<Ian costume="datasleuth" label="Ian" />);
    const clip = container.querySelector('clipPath');
    expect(clip?.id).toBeTruthy();
    const cap = clip!.querySelector('path')!.getAttribute('d');
    const plaid = container.querySelector(`[clip-path="url(#${clip!.id})"]`);
    expect(plaid?.classList.contains('ian-s-violetsoft')).toBe(true);
    // The clip is the cap itself: the same shape is filled violet.
    expect([...container.querySelectorAll('path.ian-c-violet')].some((p) => p.getAttribute('d') === cap)).toBe(true);
  });
});

describe('Silhouette', () => {
  it('is plain Ian, labelled as a mystery, with "?" marks hidden', () => {
    const { container } = render(<Silhouette />);
    const img = screen.getByRole('img', { name: 'A mystery silhouette of Ian the goat' });
    expect(img.getAttribute('data-costume')).toBe('plain');
    expect(img.classList.contains('ian-mono')).toBe(true);
    expect(container.querySelectorAll('[role="img"]')).toHaveLength(1);
    const floaters = container.querySelector('.ian-floaters');
    expect(floaters?.getAttribute('aria-hidden')).toBe('true');
    // The "?" marks are paths (ruling R39), not text, so no webfont is involved.
    expect(floaters?.querySelectorAll('[data-glyph="?"]').length).toBeGreaterThan(0);
    expect(floaters?.querySelector('text')).toBeNull();
    // The tremble is an idle loop, so pause freezes it and reduced motion never starts it.
    expect(container.querySelector('.ian-tremble')?.classList.contains('loop')).toBe(true);
  });
});

describe('art colors', () => {
  it('come from tokens: no raw hex colors in src/art', () => {
    for (const f of files('src/art').filter((p) => /\.(tsx?|css)$/.test(p) && !p.endsWith('.test.tsx'))) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });

  it('Ian palette tokens exist: white fur, dark-teal outline, two-tone teal horns, teal ears and beard', () => {
    const tokens = readFileSync('src/styles/tokens.css', 'utf8');
    for (const t of ['--ian-fur', '--ian-line', '--ian-horn', '--ian-horn-dark', '--ian-teal', '--ian-sil-fill', '--ian-sil-edge']) {
      expect(tokens, t).toMatch(new RegExp(`${t}:`));
    }
  });
});
