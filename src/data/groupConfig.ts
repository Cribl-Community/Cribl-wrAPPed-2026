import { items, ShapeError } from './client';
import type { ApiClient } from './client';
import type { Group } from './footprint';
import { packSource } from './packs';
import { fail, ok, reasonOf } from './types';
import type { PackSource, Stat } from './types';

export interface GroupConfig {
  /** Key "<group>|<type>:<id>"; pack items "<group>|<type>:<pack>.<id>". Undefined if any group or pack read failed. */
  inputs: Map<string, { disabled: boolean }> | undefined;
  outputs: Map<string, { disabled: boolean }> | undefined;
  pipelines: Stat<number>;
  routes: Stat<number>;
  collectors: Stat<number>;
  packs: Stat<{ total: number; bySource: Record<PackSource, number> }>;
  lookups: Stat<number>;
  hoarder: Stat<boolean>;
  guard: Stat<boolean>;
}

const STORAGE_OUTPUTS = new Set(['s3', 'azure_blob', 'google_cloud_storage', 'cribl_lake', 'minio', 'exabeam', 'data_lake']);
const NO_GROUPS = 'no stream groups';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null;
const objs = (j: unknown, path: string): Obj[] => items(j, path).map((x) => {
  if (!isObj(x)) throw new ShapeError(path);
  return x;
});

/** Route tables: each must carry a `routes` array, or the read fails (unknown), never counts 0. */
const routeTables = (j: unknown, path: string): Obj[] => objs(j, path).map((t) => {
  if (!Array.isArray(t.routes)) throw new ShapeError(path);
  return t;
});

interface Io { id: string; type: string; disabled: boolean; connections: Obj[] }
const ios = (j: unknown, path: string): Io[] => objs(j, path).map((o) => ({
  id: String(o.id),
  type: String(o.type),
  disabled: !!o.disabled,
  connections: Array.isArray(o.connections) ? o.connections.filter(isObj) : [],
}));

interface Pack { id: string; source: PackSource | 'inherited'; disabled: boolean }
const packList = (j: unknown, path: string): Pack[] => objs(j, path).map((p) => {
  if (typeof p.id !== 'string') throw new ShapeError(path);
  return {
    id: p.id,
    source: packSource({ source: p.source as string | undefined, author: p.author as string | undefined }),
    disabled: !!p.disabled,
  };
});

interface PackItems { pack: Pack; inputs: Io[]; outputs: Io[] }

interface GroupRead {
  group: Group;
  inputs: Promise<Io[]>;
  outputs: Promise<Io[]>;
  pipelines: Promise<Obj[]>;
  routes: Promise<Obj[]>;
  collectors: Promise<number>;
  packs: Promise<Pack[]>;
  packItems: Promise<PackItems[]>;
  lookups: Promise<number>;
}

function startGroup(c: ApiClient, group: Group): GroupRead {
  const gid = encodeURIComponent(group.id);
  const get = (path: string) => c.getJson(path);
  const at = (suffix: string) => `/m/${gid}${suffix}`;
  const inputs = get(at('/system/inputs')).then((j) => ios(j, at('/system/inputs')));
  const outputs = get(at('/system/outputs')).then((j) => ios(j, at('/system/outputs')));
  const pipelines = get(at('/pipelines')).then((j) => objs(j, at('/pipelines')));
  const routes = get(at('/routes')).then((j) => routeTables(j, at('/routes')));
  const collectors = get(at('/lib/jobs')).then((j) => items(j, at('/lib/jobs')).length);
  const packs = get(at('/packs')).then((j) => packList(j, at('/packs')));
  const lookups = get(at('/system/lookups')).then((j) => items(j, at('/system/lookups')).length);
  const packItems = packs.then((list) =>
    Promise.all(
      list.map(async (pack): Promise<PackItems> => {
        const pid = encodeURIComponent(pack.id);
        const [pi, po] = await Promise.all([
          get(at(`/p/${pid}/system/inputs`)).then((j) => ios(j, at(`/p/${pid}/system/inputs`))),
          get(at(`/p/${pid}/system/outputs`)).then((j) => ios(j, at(`/p/${pid}/system/outputs`))),
        ]);
        return { pack, inputs: pi, outputs: po };
      }),
    ),
  );
  return { group, inputs, outputs, pipelines, routes, collectors, packs, packItems, lookups };
}

type Settled<T> = PromiseSettledResult<T>;

/** Sum over groups; any rejected read makes the whole stat unknown, never lower. */
function sum<T>(rs: Settled<T>[], f: (v: T) => number): Stat<number> {
  let total = 0;
  for (const r of rs) {
    if (r.status === 'rejected') return fail(reasonOf(r.reason));
    total += f(r.value);
  }
  return ok(total);
}

function configMap(
  groups: GroupRead[],
  top: Settled<Io[]>[],
  packSide: Settled<PackItems[]>[],
  side: 'inputs' | 'outputs',
): Map<string, { disabled: boolean }> | undefined {
  const map = new Map<string, { disabled: boolean }>();
  for (let i = 0; i < groups.length; i++) {
    const t = top[i]!;
    const p = packSide[i]!;
    if (t.status === 'rejected' || p.status === 'rejected') return undefined;
    const gid = groups[i]!.group.id;
    for (const x of t.value) map.set(`${gid}|${x.type}:${x.id}`, { disabled: x.disabled });
    for (const pi of p.value) {
      for (const x of pi[side]) map.set(`${gid}|${x.type}:${pi.pack.id}.${x.id}`, { disabled: x.disabled || pi.pack.disabled });
    }
  }
  return map;
}

const hasScanner = (p: Obj): boolean => {
  const conf = p.conf;
  const fns = isObj(conf) && Array.isArray(conf.functions) ? conf.functions : [];
  return fns.some((f) => isObj(f) && f.id === 'sensitive_data_scanner' && !f.disabled);
};

/** Three-valued: true on positive evidence, false only when every dependency was read, else the first failure. */
function verdict(found: boolean, deps: Settled<unknown>[]): Stat<boolean> {
  if (found) return ok(true);
  const bad = deps.find((d): d is PromiseRejectedResult => d.status === 'rejected');
  return bad ? fail(reasonOf(bad.reason)) : ok(false);
}

export async function readGroupConfig(c: ApiClient, groups: Group[]): Promise<GroupConfig> {
  if (groups.length === 0) {
    const f = fail(NO_GROUPS);
    return { inputs: undefined, outputs: undefined, pipelines: f, routes: f, collectors: f, packs: f, lookups: f, hoarder: f, guard: f };
  }
  const reads = groups.map((g) => startGroup(c, g));
  const all = async <T>(pick: (r: GroupRead) => Promise<T>): Promise<Settled<T>[]> =>
    Promise.allSettled(reads.map(pick));
  const [inputs, outputs, pipelines, routes, collectors, packs, packItems, lookups] = await Promise.all([
    all((r) => r.inputs),
    all((r) => r.outputs),
    all((r) => r.pipelines),
    all((r) => r.routes),
    all((r) => r.collectors),
    all((r) => r.packs),
    all((r) => r.packItems),
    all((r) => r.lookups),
  ]);

  let packStat: GroupConfig['packs'];
  const bySource: Record<PackSource, number> = { dispensary: 0, file: 0, built: 0, preinstalled: 0 };
  let total = 0;
  const badPack = packs.find((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (badPack) packStat = fail(reasonOf(badPack.reason));
  else {
    for (const r of packs) {
      for (const p of (r as PromiseFulfilledResult<Pack[]>).value) {
        if (p.source === 'inherited') continue;
        total++;
        bySource[p.source]++;
      }
    }
    packStat = ok({ total, bySource });
  }

  // Guard: any enabled sensitive_data_scanner function in any pipeline.
  const guardFound = pipelines.some((r) => r.status === 'fulfilled' && r.value.some(hasScanner));

  // Hoarder: an enabled input connection with no pipeline or passthru into storage, or an enabled passthru route into storage.
  let hoardFound = false;
  groups.forEach((_, i) => {
    const o = outputs[i]!;
    if (o.status !== 'fulfilled') return;
    const storage = new Set(o.value.filter((x) => STORAGE_OUTPUTS.has(x.type)).map((x) => x.id));
    const inp = inputs[i]!;
    if (inp.status === 'fulfilled') {
      for (const x of inp.value) {
        if (x.disabled || x.type === 'cribl' || x.type === 'criblmetrics') continue;
        for (const cn of x.connections) {
          if (typeof cn.output === 'string' && storage.has(cn.output) && (!cn.pipeline || cn.pipeline === 'passthru')) hoardFound = true;
        }
      }
    }
    const rt = routes[i]!;
    if (rt.status === 'fulfilled') {
      for (const table of rt.value) {
        const list = Array.isArray(table.routes) ? table.routes.filter(isObj) : [];
        for (const r of list) {
          if (!r.disabled && r.pipeline === 'passthru' && typeof r.output === 'string' && storage.has(r.output)) hoardFound = true;
        }
      }
    }
  });

  return {
    inputs: configMap(reads, inputs as Settled<Io[]>[], packItems, 'inputs'),
    outputs: configMap(reads, outputs as Settled<Io[]>[], packItems, 'outputs'),
    pipelines: sum(pipelines, (v) => v.filter((p) => !String(p.id).startsWith('pack:')).length),
    routes: sum(routes, (v) => v.reduce((a, t) => a + (Array.isArray(t.routes) ? t.routes.length : 0), 0)),
    collectors: sum(collectors, (n) => n),
    packs: packStat,
    lookups: sum(lookups, (n) => n),
    hoarder: verdict(hoardFound, [...inputs, ...outputs, ...routes]),
    guard: verdict(guardFound, pipelines),
  };
}
