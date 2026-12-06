import { items, ShapeError } from './client';
import type { ApiClient } from './client';
import { packSource } from './packs';
import { fail, ok, reasonOf } from './types';
import type { PackSource, Stat } from './types';

type Packs = { total: number; bySource: Record<PackSource, number> };

export interface SearchConfig {
  dashboards: Stat<number>;
  notebooks: Stat<number>;
  engines: Stat<number>;
  lookups: Stat<number>;
  savedSearches: Stat<number>;
  alerts: Stat<number>;
  searchDatasets: Stat<number>;
  searchPacks: Stat<Packs>;
  /** Ids exactly as returned; the query builder escapes them. */
  lakehouseDatasetIds: Stat<string[]>;
  hasSecOcsf: Stat<boolean>;
  lakeDatasets: Stat<number>;
  lakehouses: Stat<number>;
  commits: Stat<number>;
}

const S = '/m/default_search';
const BUILTIN_PROVIDERS = new Set(['cribl_edge', 'cribl_leader', 'cribl_meta', 'cribl_s3sample_provider']);
const LAKE_BUILTIN = /^(cribl_(logs|metrics)|default_(events|logs|metrics|spans))$/;
const FLOWLOGS = /_flowlogs$/;

export type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null;
const objs = (j: unknown, path: string): Obj[] => items(j, path).map((x) => {
  if (!isObj(x)) throw new ShapeError(path);
  return x;
});

const list = async (c: ApiClient, path: string): Promise<Obj[]> => objs(await c.getJson(path), path);

type Settled<T> = PromiseSettledResult<T>;
/** Maps a settled read to a Stat; a rejection becomes a failed stat with its reason. */
function stat<T, R>(r: Settled<T>, f: (v: T) => R): Stat<R> {
  if (r.status === 'rejected') return fail(reasonOf(r.reason));
  try {
    return ok(f(r.value));
  } catch (e) {
    return fail(reasonOf(e));
  }
}

const notifications = (q: Obj): Obj | undefined => {
  const s = q.schedule;
  const n = isObj(s) ? s.notifications : undefined;
  return isObj(n) ? n : undefined;
};

const isAlert = (q: Obj): boolean => {
  const n = notifications(q);
  return !!n && n.disabled !== true && Array.isArray(n.items) && n.items.length > 0;
};

const isOwnDataset = (d: Obj): boolean =>
  !BUILTIN_PROVIDERS.has(String(d.provider))
  && !FLOWLOGS.test(String(d.id))
  && !FLOWLOGS.test(String(d.provider))
  && !d.managedBy
  && !(d.provider === 'cribl_lake' && LAKE_BUILTIN.test(String(d.id)));

/** The Search datasets list. Read once and shared, so the Lakehouse search can start early. */
export const readDatasets = (c: ApiClient): Promise<Obj[]> => list(c, `${S}/search/datasets`);

/** Lakehouse-engine dataset ids whose engine still exists, exactly as returned. */
export const lakehouseIdsOf = (datasets: Obj[]): string[] =>
  datasets.filter((d) => d.provider === 'lakehouse' && d.engine && !d.engineDeleted).map((d) => String(d.id));

/** `datasets` is an already-started readDatasets(c); without it the datasets are read here. */
export async function readSearchConfig(c: ApiClient, datasets?: Promise<Obj[]>): Promise<SearchConfig> {
  const [dash, saved, ds, nbs, engines, packs, lookups, lakeDs, lakehouses, count] = await Promise.allSettled([
    list(c, `${S}/search/dashboards`),
    list(c, `${S}/search/saved`),
    datasets ?? readDatasets(c),
    list(c, `${S}/search/notebooks`),
    list(c, `${S}/search/local_search/engines`),
    list(c, `${S}/packs`),
    list(c, `${S}/system/lookups`),
    list(c, '/products/lake/lakes/default/datasets'),
    list(c, '/products/lake/lakes/default/lakehouses'),
    c.getJson('/version/count').then((j) => items(j, '/version/count')),
  ]);
  const len = (a: Obj[]) => a.length;

  return {
    dashboards: stat(dash, len),
    notebooks: stat(nbs, len),
    engines: stat(engines, len),
    lookups: stat(lookups, len),
    savedSearches: stat(saved, (v) => v.filter((q) => q.lib !== 'cribl').length),
    alerts: stat(saved, (v) => v.filter(isAlert).length),
    searchDatasets: stat(ds, (v) => v.filter(isOwnDataset).length),
    searchPacks: stat(packs, (v) => {
      const bySource: Record<PackSource, number> = { dispensary: 0, file: 0, built: 0, preinstalled: 0 };
      let total = 0;
      for (const p of v) {
        const src = packSource({ source: p.source as string | undefined, author: p.author as string | undefined });
        if (src === 'inherited') continue;
        total++;
        bySource[src]++;
      }
      return { total, bySource };
    }),
    lakehouseDatasetIds: stat(ds, lakehouseIdsOf),
    hasSecOcsf: stat(ds, (v) => v.some((d) => /^sec_ocsf_/.test(String(d.id)))),
    lakeDatasets: stat(lakeDs, (v) => v.filter((d) => !LAKE_BUILTIN.test(String(d.id))).length),
    lakehouses: stat(lakehouses, len),
    commits: stat(count, (v) => {
      const n = isObj(v[0]) ? v[0].count : undefined;
      if (typeof n !== 'number') throw new ShapeError('/version/count');
      return n;
    }),
  };
}

/** Sums two pack stats; unknown if either is unknown. */
export function mergePacks(a: Stat<Packs>, b: Stat<Packs>): Stat<Packs> {
  if (!a.ok) return a;
  if (!b.ok) return b;
  const bySource: Record<PackSource, number> = { dispensary: 0, file: 0, built: 0, preinstalled: 0 };
  for (const k of Object.keys(bySource) as PackSource[]) bySource[k] = a.value.bySource[k] + b.value.bySource[k];
  return ok({ total: a.value.total + b.value.total, bySource });
}
