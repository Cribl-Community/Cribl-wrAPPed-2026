/*
 * Shared drawing vocabulary for Ian's rig and costumes. Colors are CSS classes backed by tokens
 * (ian.css), never raw values, so the drumroll silhouette can repaint every part in one rule.
 */

/** A token color Ian or a costume can use (ian.css maps each to a `--ian-*` or `--c-*` token). */
export type Paint =
  | 'fur' | 'shade' | 'line' | 'horn' | 'horndark' | 'teal' | 'muzzle' | 'blush' | 'glass'
  | 'kumquat' | 'lime' | 'violet' | 'violetsoft' | 'cyan';

/**
 * Where a costume part sits on the rig, back to front:
 * - `back`: behind the body (capes);
 * - `body`: over the body (jackets, straps, armor);
 * - `head`: over the head (hats, glasses);
 * - `arm`: over the waving arm, under the prop (sleeves), so it waves too;
 * - `held`: in the raised hoof, drawn around the origin, so it waves with the arm;
 * - `float`: floating props around Ian, hidden from assistive tech.
 */
export type Slot = 'back' | 'body' | 'head' | 'arm' | 'held' | 'float';

export interface CostumeProps { slot: Slot }

/** A filled shape with Ian's dark-teal outline (`w` units wide). */
export const fill = (c: Paint, w = 6) => ({ className: `ian-c-${c} ian-ln`, strokeWidth: w });

/** A filled shape with no outline. */
export const solid = (c: Paint) => ({ className: `ian-c-${c}` });

/** An open line in a color. */
export const stroke = (c: Paint, w = 6) => ({
  className: `ian-s-${c}`,
  fill: 'none',
  strokeWidth: w,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});
