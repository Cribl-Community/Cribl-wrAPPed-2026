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
