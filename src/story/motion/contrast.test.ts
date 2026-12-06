import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AA_BODY, AA_LARGE, contrastOnLuminance, contrastRatio, luminance, maxBgLuminance, parseHex, TEXT_ZONE_CEILING } from './contrast';

describe('contrast math', () => {
  it('parses #rgb and #rrggbb', () => {
    expect(parseHex('#fff')).toEqual([255, 255, 255]);
    expect(parseHex('#020E1B')).toEqual([2, 14, 27]);
    expect(() => parseHex('teal')).toThrow();
  });

  it('matches the WCAG reference values', () => {
    expect(luminance('#000000')).toBe(0);
    expect(luminance('#FFFFFF')).toBe(1);
    expect(contrastRatio('#000', '#fff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#fff', '#fff')).toBe(1);
    // #777 on white is the classic near miss: 4.48:1.
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
    // Order doesn't matter.
    expect(contrastRatio('#5955FF', '#020E1B')).toBe(contrastRatio('#020E1B', '#5955FF'));
  });

  it('rates a color against a background known only by its luminance', () => {
    expect(contrastOnLuminance('#FFFFFF', 0)).toBeCloseTo(21, 5);
    expect(contrastOnLuminance('#5955FF', luminance('#020E1B'))).toBe(contrastRatio('#5955FF', '#020E1B'));
    expect(contrastOnLuminance('#5955FF', TEXT_ZONE_CEILING)).toBeCloseTo(2.61, 2);
    expect(contrastOnLuminance('#FF6600', TEXT_ZONE_CEILING)).toBeCloseTo(4.47, 2);
  });

  it('gives the brightest background a light color can sit on', () => {
    const l = maxBgLuminance('#FFFFFF', AA_BODY);
    expect((1 + 0.05) / (l + 0.05)).toBeCloseTo(AA_BODY, 6);
    expect(maxBgLuminance('#020E1B', AA_BODY)).toBeLessThan(0);
  });
});

/** `--name: value;` pairs from a stylesheet, with `var(--x)` references resolved. */
function tokens(file: string): Map<string, string> {
  const raw = new Map<string, string>();
  for (const m of readFileSync(file, 'utf8').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) raw.set(m[1], m[2].trim());
  const resolve = (v: string, depth = 0): string =>
    depth > 8 ? v : v.replace(/var\((--[\w-]+)\)/g, (_, n: string) => resolve(raw.get(n) ?? `var(${n})`, depth + 1));
  return new Map([...raw].map(([k, v]) => [k, resolve(v)]));
}

const HEX = /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi;

describe('text colors in tokens.css meet WCAG AA on the darkest and the brightest background', () => {
  const t = tokens('src/styles/tokens.css');
  const coal = t.get('--c-coal')!;
  /** Darkest: coal. Brightest: the text-zone glow ceiling (R21). */
  const backgrounds: [string, number][] = [
    ['coal', luminance(coal)],
    [`ceiling L=${TEXT_ZONE_CEILING}`, TEXT_ZONE_CEILING],
  ];
  const onBoth = <T extends unknown[]>(rows: T[]) => rows.flatMap((r) => backgrounds.map(([name, l]) => [...r, name, l]));

  it('coal is the base background', () => {
    expect(coal).toBe('#020E1B');
  });

  const hl = [...t].filter(([k]) => k.startsWith('--hl-'));
  it('there is a highlight color for every palette name', () => {
    for (const c of ['teal', 'violet', 'kumquat', 'cyan', 'lime']) {
      expect(hl.some(([k]) => k.startsWith(`--hl-${c}`)), c).toBe(true);
    }
  });

  it.each(onBoth(hl))('highlight stop %s (%s) is 4.5:1 body text on %s', (_, v, __, l) => {
    expect(contrastOnLuminance(v as string, l as number)).toBeGreaterThanOrEqual(AA_BODY);
  });

  /** Gradients for text: the sheen and any `--grad-*-text`. `--grad-brand` is for bars only. */
  const grads = [...t].filter(([k]) => k === '--grad-sheen' || /^--grad-.*-text$/.test(k));
  it('the text sheen gradient is checked', () => {
    expect(grads.map(([k]) => k)).toContain('--grad-sheen');
  });
  it.each(grads)('swept gradient %s tiles seamlessly: horizontal, first stop equals last', (_, v) => {
    // An angled gradient's tile edges differ in color at the same height, so the repeat shows a seam.
    expect(v).toMatch(/^linear-gradient\(90deg,/);
    const stops = v.match(HEX) ?? [];
    expect(stops.length).toBeGreaterThan(1);
    expect(stops[0]?.toLowerCase()).toBe(stops.at(-1)?.toLowerCase());
  });

  it.each(onBoth(grads.flatMap(([k, v]) => (v.match(HEX) ?? []).map((h) => [k, h]))))(
    'display gradient %s stop %s is 3:1 large text on %s',
    (_, h, __, l) => {
      expect(contrastOnLuminance(h as string, l as number)).toBeGreaterThanOrEqual(AA_LARGE);
    },
  );

  it('raw violet and kumquat miss at the ceiling, which is why the text variants exist', () => {
    expect(contrastRatio(t.get('--c-violet')!, coal)).toBeLessThan(AA_BODY);
    expect(t.get('--hl-violet')).toBe(t.get('--c-violet-soft'));
    expect(contrastOnLuminance(t.get('--c-violet')!, TEXT_ZONE_CEILING)).toBeLessThan(AA_LARGE);
    expect(contrastOnLuminance(t.get('--c-kumquat')!, TEXT_ZONE_CEILING)).toBeLessThan(AA_BODY);
    expect(t.get('--hl-kumquat-mid')).toBe(t.get('--c-kumquat-text'));
  });

  it.each(onBoth([['--text'], ['--text-strong'], ['--text-soft']]))('%s is 4.5:1 on %s', (k, _, l) => {
    expect(contrastOnLuminance(t.get(k as string)!, l as number)).toBeGreaterThanOrEqual(AA_BODY);
  });
});
