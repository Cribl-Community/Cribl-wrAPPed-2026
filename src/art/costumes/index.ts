import type { FC } from 'react';
import type { CalloutId } from '../../rules/callouts';
import { RUNGS } from '../../rules/archetype';
import type { RungId } from '../../rules/archetype';
import { DataSleuth, EdgeRanger, PipelinePro, Plain, TokenTamer, Titan } from './archetypes';
import type { CostumeProps } from './paint';

export type { CostumeProps, Slot } from './paint';

/** What Ian can wear: a callout's costume, an archetype's, or nothing. */
export type Costume = CalloutId | RungId | 'plain';

/**
 * Each costume is a layer on the shared rig: a component the rig renders once per slot (paint.ts),
 * drawing that slot's parts or nothing. This task fills plain Ian and the five archetypes; the
 * twelve callout costumes join later.
 */
export const COSTUMES: Partial<Record<Costume, FC<CostumeProps>>> = {
  plain: Plain,
  pipelinepro: PipelinePro,
  edgeranger: EdgeRanger,
  datasleuth: DataSleuth,
  tokentamer: TokenTamer,
  titan: Titan,
};

/** Whether `v` names a costume Ian can wear today. */
export const isCostume = (v: unknown): v is Costume =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(COSTUMES, v);

/** Ian's accessible name in a costume. */
export function ianLabel(c: Costume): string {
  if (c === 'plain') return 'Ian the goat, waving hello';
  const rung = RUNGS.find((r) => r.id === c);
  return rung ? `Ian the goat in his ${rung.name} costume` : 'Ian the goat in costume';
}
