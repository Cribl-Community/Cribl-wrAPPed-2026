import { items, ShapeError } from './client';
import type { ApiClient } from './client';
import { fail, ok, reasonOf } from './types';
import type { Stat } from './types';

export interface Group {
  id: string;
  type: 'stream' | 'edge' | 'stream_ai' | 'search' | string;
  isSearch?: boolean;
  provisioned?: boolean;
}

export interface Footprint {
  groups: Stat<Group[]>;
  streamGroups: Stat<number>;
  edgeFleets: Stat<number>;
  streamWorkers: Stat<number>;
  edgeNodes: Stat<number>;
  searchGroup: Stat<boolean>;
  streamAiGroup: Stat<boolean>;
}

const GROUPS = '/master/groups';
const AI_GROUPS = '/products/stream-ai/groups';
const workersPath = (distMode: string) =>
  `/master/summary/workers?filterExp=${encodeURIComponent(`info.cribl.distMode=="${distMode}"`)}`;

const isGroup = (g: unknown): g is Group =>
  typeof g === 'object' && g !== null && typeof (g as Group).id === 'string' && typeof (g as Group).type === 'string';

const qualifyingAi = (g: Group) => g.type === 'stream_ai' && g.provisioned !== false;

/** Every item must be a group: a malformed one makes the read fail (unknown), never a lower count. */
const groupsOf = (j: unknown, path: string): Group[] => items(j, path).map((g) => {
  if (!isGroup(g)) throw new ShapeError(path);
  return g;
});

async function readGroups(c: ApiClient): Promise<Group[]> {
  return groupsOf(await c.getJson(GROUPS), GROUPS);
}

async function readAiGroups(c: ApiClient): Promise<Group[]> {
  return groupsOf(await c.getJson(AI_GROUPS), AI_GROUPS).filter(qualifyingAi);
}

async function readNodeCount(c: ApiClient, path: string): Promise<number> {
  const n = items(await c.getJson(path), path)[0];
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new ShapeError(path);
  return n;
}

export async function readFootprint(c: ApiClient): Promise<Footprint> {
  const [g, ai, w, e] = await Promise.allSettled([
    readGroups(c),
    readAiGroups(c),
    readNodeCount(c, workersPath('worker')),
    readNodeCount(c, workersPath('managed-edge')),
  ]);

  const fromGroups = <T>(f: (list: Group[]) => T): Stat<T> =>
    g.status === 'fulfilled' ? ok(f(g.value)) : fail(reasonOf(g.reason));
  const num = (r: PromiseSettledResult<number>): Stat<number> =>
    r.status === 'fulfilled' ? ok(r.value) : fail(reasonOf(r.reason));

  // Merge both sources by id, keeping only provisioned stream_ai groups.
  const masterAi = g.status === 'fulfilled' ? g.value.filter(qualifyingAi) : [];
  const productAi = ai.status === 'fulfilled' ? ai.value : [];
  const merged = new Map<string, Group>();
  for (const x of [...masterAi, ...productAi]) if (!merged.has(x.id)) merged.set(x.id, x);

  let streamAiGroup: Stat<boolean>;
  if (merged.size > 0) streamAiGroup = ok(true);
  else if (g.status === 'fulfilled' && ai.status === 'fulfilled') streamAiGroup = ok(false);
  else streamAiGroup = fail(reasonOf(ai.status === 'rejected' ? ai.reason : (g as PromiseRejectedResult).reason));

  return {
    groups: fromGroups((list) => [...list.filter((x) => !qualifyingAi(x) && x.type !== 'stream_ai'), ...merged.values()]),
    streamGroups: fromGroups((list) => list.filter((x) => x.type === 'stream').length),
    edgeFleets: fromGroups((list) => list.filter((x) => x.type === 'edge').length),
    streamWorkers: num(w),
    edgeNodes: num(e),
    searchGroup: fromGroups((list) => list.some((x) => x.isSearch === true || x.type === 'search')),
    streamAiGroup,
  };
}

/** Stream, Edge and Stream AI groups; empty when the group read failed. */
export function configGroups(f: Footprint): Group[] {
  return f.groups.ok ? f.groups.value.filter((x) => x.type === 'stream' || x.type === 'edge' || x.type === 'stream_ai') : [];
}
