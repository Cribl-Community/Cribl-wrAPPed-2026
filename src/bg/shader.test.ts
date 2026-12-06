// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TEXT_ZONE_CEILING } from '../story/motion/contrast';
import {
  FALLBACK_ALPHA,
  GLOW_CAP,
  PALETTES,
  capColor,
  capLuminance,
  peakColor,
  relLuminance,
  startShader,
} from './shader';
import type { Palette, RGB } from './shader';

const NAMES = Object.keys(PALETTES) as Palette[];
const COAL: RGB = [2 / 255, 14 / 255, 27 / 255];

/** Worst-case 8-bit output: every channel rounded up to the next step. */
const quantizeUp = (c: RGB) => c.map((v) => Math.min(1, Math.ceil(v * 255 - 1e-9) / 255)) as RGB;

/** CSS blending in sRGB: `c` at alpha `a` over `under`. */
const over = (under: RGB, c: RGB, a: number) => under.map((u, i) => u * (1 - a) + c[i] * a) as RGB;

/** Both fallback blobs at their centers, overlapping, for one palette pair and alpha pair. */
const fallbackPeak = (c1: RGB, a1: number, c2: RGB, a2: number) => relLuminance(over(over(COAL, c1, a1), c2, a2));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('background luminance cap (R21)', () => {
  it('the cap curve never reaches the ceiling, however bright the input', () => {
    for (const y of [0, 0.01, GLOW_CAP, 0.05, 0.2, 1, 100]) {
      expect(capLuminance(y)).toBeLessThan(GLOW_CAP + 1e-12);
      expect(capLuminance(y)).toBeLessThan(TEXT_ZONE_CEILING);
    }
    expect(capLuminance(0.01)).toBe(0.01); // below the knee, untouched
  });

  it.each(NAMES)('%s: the brightest shader pixel stays under the text-zone ceiling', (p) => {
    const raw = peakColor(p);
    // Without the cap the peak would be far too bright, so the cap is doing real work.
    expect(relLuminance(raw.map((v) => Math.min(1, v)) as RGB)).toBeGreaterThan(TEXT_ZONE_CEILING);
    expect(relLuminance(quantizeUp(capColor(raw)))).toBeLessThanOrEqual(TEXT_ZONE_CEILING);
  });

  it('pure white still caps under the ceiling', () => {
    expect(relLuminance(quantizeUp(capColor([1, 1, 1])))).toBeLessThanOrEqual(TEXT_ZONE_CEILING);
  });

  it.each(NAMES)('%s: the CSS fallback blobs stay under the ceiling where they overlap', (p) => {
    const [c1, c2] = PALETTES[p];
    const [a1, a2] = FALLBACK_ALPHA[p];
    expect(fallbackPeak(c1, a1, c2, a2)).toBeLessThanOrEqual(TEXT_ZONE_CEILING);
  });

  it('the CSS fallback stays under the ceiling midway through any palette change', () => {
    // Color transitions interpolate premultiplied rgba, so sample along each pair's path.
    for (const from of NAMES) {
      for (const to of NAMES) {
        for (let k = 0; k <= 1; k += 0.1) {
          const blob = (i: 0 | 1): [RGB, number] => {
            const a = FALLBACK_ALPHA[from][i] * (1 - k) + FALLBACK_ALPHA[to][i] * k;
            const pre = PALETTES[from][i].map((v, j) => v * FALLBACK_ALPHA[from][i] * (1 - k) + PALETTES[to][i][j] * FALLBACK_ALPHA[to][i] * k);
            return [pre.map((v) => v / a) as RGB, a];
          };
          const [c1, a1] = blob(0);
          const [c2, a2] = blob(1);
          expect(fallbackPeak(c1, a1, c2, a2)).toBeLessThanOrEqual(TEXT_ZONE_CEILING);
        }
      }
    }
  });
});

describe('startShader', () => {
  it('returns null without WebGL', () => {
    const canvas = document.createElement('canvas');
    expect(startShader(canvas, { still: false })).toBeNull();
  });

  it('returns null when context creation gives nothing', () => {
    vi.stubGlobal('WebGLRenderingContext', function WebGLRenderingContext() {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(startShader(document.createElement('canvas'), { still: true })).toBeNull();
  });

  it('returns null when context creation throws', () => {
    vi.stubGlobal('WebGLRenderingContext', function WebGLRenderingContext() {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('no GPU');
    });
    expect(startShader(document.createElement('canvas'), { still: true })).toBeNull();
  });
});
