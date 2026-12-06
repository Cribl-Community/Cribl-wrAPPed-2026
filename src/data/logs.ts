import { APP_ID } from '../config';
import { ShapeError } from './client';
import { fail, ok, reasonOf, type AiUse, type Coverage, type Stat } from './types';

type Row = Record<string, unknown>;

const ASSISTANT_NAMES: Record<string, string> = {
  copilot_editor: 'AI chat',
  'pipeline-generator-agent': 'Pipeline builder',
  'kql-agent': 'Search query helper',
  get_recommended_schemas: 'Schema recommender',
};

const bad = (): never => {
  throw new ShapeError('lake');
};

/** A required numeric column: present, a finite number. Anything else is a shape error. */
const num = (row: Row | undefined, key: string): number => {
  const v = row?.[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : bad();
};

/** Runs a parser body and maps a throw to a fail reason. */
const guard = <T>(f: () => Stat<T>): Stat<T> => {
  try {
    return f();
  } catch (e) {
    return fail(e instanceof ShapeError ? 'shape' : reasonOf(e));
  }
};

/** Zero rows from a count() summary is a real 0. */
export const parseSearches = (rows: Row[], w: Coverage): Stat<number> =>
  guard(() => ok(rows.length === 0 ? 0 : num(rows[0], 'n'), w));

export const parseApps = (rows: Row[], w: Coverage): Stat<string[]> =>
  guard(() => {
    const ids = new Set<string>();
    for (const r of rows) {
      const id = r.appId;
      if (id === null) continue;
      if (typeof id !== 'string') bad();
      if (id === '' || id === APP_ID || (id as string).startsWith('__dev__')) continue;
      ids.add(id as string);
    }
    return ok([...ids], w);
  });

export const parseAiUse = (byAssistant: Stat<Row[]>, conversations: Stat<Row[]>, w: Coverage): Stat<AiUse> => {
  if (!byAssistant.ok) return fail(byAssistant.reason);
  if (!conversations.ok) return fail(conversations.reason);
  const per = byAssistant.value;
  const global = conversations.value;
  return guard(() => {
    let requests = 0;
    let tokens = 0;
    const assistants: string[] = [];
    for (const r of per) {
      requests += num(r, 'requests');
      if (r.tokens !== null && r.tokens !== undefined) tokens += num(r, 'tokens');
      if (typeof r.channel !== 'string') bad();
      const slug = (r.channel as string).replace(/^agent:/, '');
      const name = Object.hasOwn(ASSISTANT_NAMES, slug) ? ASSISTANT_NAMES[slug] : slug;
      if (!assistants.includes(name)) assistants.push(name);
    }
    const total = global.length === 0 ? 0 : num(global[0], 'conversations');
    return ok({ conversations: total, requests, tokens, assistants }, w);
  });
};

/** Off or on from successful rows wins; otherwise sec_ocsf is the fallback; otherwise unknown. */
export const parseDetect = (rows: Stat<Row[]>, secOcsf: Stat<boolean>): Stat<boolean> => {
  if (rows.ok) {
    const messages = rows.value.map((r) => r.message).filter((m): m is string => typeof m === 'string');
    if (messages.some((m) => m.includes('Cribl Detect is not enabled'))) return ok(false);
    if (messages.some((m) =>
      m.startsWith('detection alerts: run') || m.startsWith('detection alerts: pass') || m === 'signal notifications: run complete')) {
      return ok(true);
    }
  }
  if (secOcsf.ok && secOcsf.value) return ok(true);
  return fail('unknown');
};

export const parseLakehouseSearched = (rows: Row[], ids: string[], w: Coverage): Stat<string[]> => {
  if (ids.length === 0) return ok([]);
  return guard(() => {
    if (rows.length === 0) return ok([], w);
    const found = ids.filter((_, i) => num(rows[0], `d${i}`) > 0);
    return ok(found, w);
  });
};
