import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AA_BODY, AA_LARGE, contrastRatio, luminance, maxBgLuminance, parseHex } from './contrast';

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

describe('text colors in tokens.css meet WCAG AA on the darkest background', () => {
  const t = tokens('src/styles/tokens.css');
  const coal = t.get('--c-coal')!;

  it('coal is the base background', () => {
    expect(coal).toBe('#020E1B');
  });

  const hl = [...t].filter(([k]) => k.startsWith('--hl-'));
  it('there is a highlight color for every palette name', () => {
    for (const c of ['teal', 'violet', 'kumquat', 'cyan', 'lime']) {
      expect(hl.some(([k]) => k.startsWith(`--hl-${c}`)), c).toBe(true);
    }
  });

  it.each(hl)('highlight stop %s (%s) is 4.5:1 body text on coal', (_, v) => {
    expect(contrastRatio(v, coal)).toBeGreaterThanOrEqual(AA_BODY);
  });

  const grads = [...t].filter(([k]) => k.startsWith('--grad-'));
  it.each(grads.flatMap(([k, v]) => (v.match(HEX) ?? []).map((h) => [k, h])))(
    'display gradient %s stop %s is 3:1 large text on coal',
    (_, h) => {
      expect(contrastRatio(h, coal)).toBeGreaterThanOrEqual(AA_LARGE);
    },
  );

  it('violet itself is under 4.5:1, which is why body highlights use the fallback', () => {
    expect(contrastRatio(t.get('--c-violet')!, coal)).toBeLessThan(AA_BODY);
    expect(t.get('--hl-violet')).toBe(t.get('--c-violet-soft'));
  });

  it.each(['--text', '--text-strong', '--text-soft'])('%s is 4.5:1 on coal', (k) => {
    expect(contrastRatio(t.get(k)!, coal)).toBeGreaterThanOrEqual(AA_BODY);
  });
});
