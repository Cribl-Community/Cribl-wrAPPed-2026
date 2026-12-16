import type { FC } from 'react';
import type { Costume } from '../costume';
import { DataSleuth, EdgeRanger, PipelinePro, Plain, TokenTamer, Titan } from './archetypes';
import { AiAgent, Apps, Bleating, BotBuddy, Conductor, EdgeLord, Hoarder, Inquisitor, Inspector, PackRat, Speedy, UiNerd } from './callouts';
import type { CostumeProps } from './paint';

export type { CostumeProps, Slot } from './paint';
export { CALLOUT_NAMES, isCostume, ianLabel } from '../costume';
export type { Costume } from '../costume';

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
