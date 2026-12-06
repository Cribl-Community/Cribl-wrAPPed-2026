import type { ArchetypeResult } from '../../rules/archetype';

/**
 * The recap's room-to-grow line (spec "Room to grow"): "Next stop: {name}" as an invitation, or
 * "You've walked the whole trail" for a Telemetry Titan; undefined when the next stop is hidden.
 * Shared with the share card (Task 25).
 */
export function nextStopText(a: ArchetypeResult): string | undefined {
  if (a.next === 'done') return "You've walked the whole trail";
  return a.next ? `Next stop: ${a.next.name}` : undefined;
}

/**
 * The reveal's lead-in (ruling R36): "You were an…" before a vowel-sounding name (Edge Ranger),
 * "You were a…" before the rest. Shared with the share card.
 */
export function youWere(name: string): string {
  return `You were ${/^[aeiou]/i.test(name.trim()) ? 'an' : 'a'}…`;
}

/**
 * The recap's build order, in steps of `--step-gap` (motion brief: "Recap card"). "Level N" pops at
 * about 1.1 s; everything after it is packed close so the whole build, 12 badges included, ends
 * within `--build-budget` (slides.test.tsx checks the worst case from the tokens).
 */
export const RECAP_STEPS = { you: 0, name: 1, level: 5.5, line: 5.75, trail: 6.25, next: 6.5, spots: 6.75, badges: 7.25 } as const;
/** The stagger between badges, as a fraction of `--stagger-stat`. */
export const BADGE_STAGGER = 0.3;

const rise = (s: number, j: number) => `calc(${s} * var(--step-gap) + ${j} * var(--stagger-stat) + var(--dur-block))`;

/** What the recap shows that affects when its build ends. */
export interface RecapBuild { name: string; level: boolean; trailStops: number; next: boolean; spots: number; badges: number }

/**
 * When the recap's last element has settled, as a CSS time (a `max()` over each part's end, from
 * the motion tokens). The Share slot waits for it, so it appears only after the build.
 */
export function recapBuildEnd(b: RecapBuild): string {
  const S = RECAP_STEPS;
  const letters = [...b.name.replace(/\s+/g, '')].length;
  const ends = [
    rise(S.you, 0),
    `calc(var(--lead-letter) + ${S.name} * var(--step-gap) + ${Math.max(0, letters - 1)} * var(--stagger-letter) + var(--dur-letter))`,
    'calc(var(--ian-xfade-at) + var(--dur-ian-in))',
    rise(S.line, 0),
  ];
  if (b.level) ends.push(`calc(${S.level} * var(--step-gap) + max(var(--dur-block), var(--dur-pop)))`);
  if (b.trailStops > 0) ends.push(`calc(${S.trail} * var(--step-gap) + ${b.trailStops - 1} * var(--stagger-row) + var(--dur-row))`);
  if (b.next) ends.push(rise(S.next, 0));
  if (b.spots > 0) ends.push(rise(S.spots, b.spots - 1));
  if (b.badges > 0) ends.push(rise(S.badges, (b.badges - 1) * BADGE_STAGGER));
  return `max(${ends.join(', ')})`;
}
