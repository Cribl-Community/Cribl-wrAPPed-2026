/**
 * Which background palette each slide uses (from the prototype). A slide's own `palette` wins;
 * `buildStory` sets one on the recap from the archetype.
 */
import type { RungId } from '../rules/archetype';
import type { SlideSpec } from '../story/model';
import type { Palette } from './shader';

const FIXED: Partial<Record<SlideSpec['id'], Palette>> = {
  cover: 'teal',
  ingested: 'teal',
  reduced: 'violet',
  top: 'kumquat',
  hoofprint: 'cyan',
  built: 'lime',
  search: 'violet',
  ai: 'lime',
  products: 'teal',
  explore: 'kumquat',
  // Fixed: the archetype's own color would hint at it.
  drumroll: 'violet',
  recap: 'teal',
};

/** Callout slides rotate through the brand colors, in story order. */
export const CALLOUT_ROTATION: Palette[] = ['kumquat', 'lime', 'violet', 'cyan', 'teal'];

/** Each archetype's color, used by the recap. */
export const ARCHETYPE_PALETTE: Record<RungId, Palette> = {
  pipelinepro: 'teal',
  edgeranger: 'cyan',
  datasleuth: 'violet',
  tokentamer: 'lime',
  titan: 'kumquat',
};

/** The palette for `slides[index]`. */
export function slidePalette(slides: SlideSpec[], index: number): Palette {
  const s = slides[index];
  if (!s) return 'teal';
  if (s.palette) return s.palette;
  if ('callout' in s) {
    const n = slides.slice(0, index).filter((x) => 'callout' in x).length;
    return CALLOUT_ROTATION[n % CALLOUT_ROTATION.length];
  }
  return FIXED[s.id] ?? 'teal';
}
