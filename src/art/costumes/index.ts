import type { FC } from 'react';
import type { CalloutId } from '../../rules/callouts';
import { RUNGS } from '../../rules/archetype';
import type { RungId } from '../../rules/archetype';
import { DataSleuth, EdgeRanger, PipelinePro, Plain, TokenTamer, Titan } from './archetypes';
import { AiAgent, Apps, Bleating, BotBuddy, Conductor, EdgeLord, Hoarder, Inquisitor, Inspector, PackRat, Speedy, UiNerd } from './callouts';
import type { CostumeProps } from './paint';

export type { CostumeProps, Slot } from './paint';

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

/**
 * Each costume is a layer on the shared rig: a component the rig renders once per slot (paint.ts),
 * drawing that slot's parts or nothing: plain Ian, the five archetypes and the twelve callouts.
 * A full record, so a missing id fails `tsc`.
 */
export const COSTUMES: Record<Costume, FC<CostumeProps>> = {
  plain: Plain,
  pipelinepro: PipelinePro,
  edgeranger: EdgeRanger,
  datasleuth: DataSleuth,
  tokentamer: TokenTamer,
  titan: Titan,
  packrat: PackRat,
  inquisitor: Inquisitor,
  uinerd: UiNerd,
  inspector: Inspector,
  edgelord: EdgeLord,
  bleating: Bleating,
  speedy: Speedy,
  conductor: Conductor,
  hoarder: Hoarder,
  aiagent: AiAgent,
  apps: Apps,
  botbuddy: BotBuddy,
};

/** Whether `v` names a costume Ian can wear today. */
export const isCostume = (v: unknown): v is Costume =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(COSTUMES, v);

/** Whether a costume is a callout's. */
const isCalloutId = (c: Costume): c is CalloutId => Object.prototype.hasOwnProperty.call(CALLOUT_NAMES, c);

/** Ian's accessible name in a costume. */
export function ianLabel(c: Costume): string {
  if (c === 'plain') return 'Ian the goat, waving hello';
  const name = isCalloutId(c) ? CALLOUT_NAMES[c] : RUNGS.find((r) => r.id === c)?.name;
  return name ? `Ian the goat in his ${name} costume` : 'Ian the goat in costume';
}
