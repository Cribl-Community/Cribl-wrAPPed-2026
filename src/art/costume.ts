import type { CalloutId } from '../rules/callouts';
import { RUNGS } from '../rules/archetype';
import type { RungId } from '../rules/archetype';

/** Each callout's name, for Ian's label (kept equal to the rules' names by Ian.test.tsx). */
export const CALLOUT_NAMES: Record<CalloutId, string> = {
  packrat: 'Pack Rat',
  inquisitor: 'Inquisitor',
  uinerd: 'UI Nerd',
  inspector: 'Inspector',
  edgelord: 'Lord of the Edge',
  bleating: 'Bleating Edge',
  speedy: 'Speedy Searcher',
  conductor: 'Data Conductor',
  hoarder: 'Data Hoarder',
  aiagent: 'AI Agent',
  apps: 'App Enthusiast',
  botbuddy: 'Bot Buddy',
};

/** What Ian can wear: a callout's costume, an archetype's, or nothing. */
export type Costume = CalloutId | RungId | 'plain';

/** Every costume id: plain Ian, the five archetypes and the twelve callouts. */
export const COSTUME_IDS: readonly Costume[] = [
  'plain',
  'pipelinepro', 'edgeranger', 'datasleuth', 'tokentamer', 'titan',
  'packrat', 'inquisitor', 'uinerd', 'inspector', 'edgelord', 'bleating',
  'speedy', 'conductor', 'hoarder', 'aiagent', 'apps', 'botbuddy',
];

/** Whether `v` names a costume Ian can wear today. */
export const isCostume = (v: unknown): v is Costume =>
  typeof v === 'string' && (COSTUME_IDS as readonly string[]).includes(v);

/** Whether a costume is a callout's. */
const isCalloutId = (c: Costume): c is CalloutId => Object.prototype.hasOwnProperty.call(CALLOUT_NAMES, c);

/** Ian's accessible name in a costume. */
export function ianLabel(c: Costume): string {
  if (c === 'plain') return 'Ian the goat';
  const name = isCalloutId(c) ? CALLOUT_NAMES[c] : RUNGS.find((r) => r.id === c)?.name;
  return name ? `Ian the goat in his ${name} costume` : 'Ian the goat in costume';
}
