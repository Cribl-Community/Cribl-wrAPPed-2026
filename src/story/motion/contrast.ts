/**
 * WCAG 2.x contrast math for the story's text colors. Pure, so the color choices in tokens.css can
 * be checked in tests (`contrast.test.ts`).
 */

/** Normal body text. */
export const AA_BODY = 4.5;
/** Large display text: at least 24px, or 18.66px bold. */
export const AA_LARGE = 3;
/** The brightest the glow may get behind text (relative luminance; ruling R21). */
export const TEXT_ZONE_CEILING = 0.03;

/** `#rgb` or `#rrggbb` to 0–255 channels. */
export function parseHex(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`not a hex color: ${hex}`);
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

const linear = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/** Relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const ratio = (la: number, lb: number) => (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);

/** Contrast ratio between two colors, 1 to 21, in either order. */
export function contrastRatio(a: string, b: string): number {
  return ratio(luminance(a), luminance(b));
}

/** Contrast ratio of `fg` on a background known only by its relative luminance `bgL`. */
export function contrastOnLuminance(fg: string, bgL: number): number {
  return ratio(luminance(fg), bgL);
}

/**
 * The brightest background (as relative luminance) that a lighter text color `fg` still meets
 * `ratio` on. Negative means no background works. This is the ceiling a glow behind the text has to
 * stay under.
 */
export function maxBgLuminance(fg: string, ratio: number): number {
  return (luminance(fg) + 0.05) / ratio - 0.05;
}
