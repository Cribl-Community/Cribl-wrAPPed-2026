import { describe, expect, it } from 'vitest';
import { ApiError } from './client';
import type { ApiClient } from './client';
import { mergePacks, readSearchConfig } from './searchConfig';
import { fail, ok } from './types';
import { fixture } from '../../test/helpers/fixtures';

type Reply = unknown | Error;

/** Fake client: exact path match; unknown path is a 404. */
function fakeClient(routes: Record<string, Reply>) {
  const paths: string[] = [];
  const getJson = async (path: string) => {
    paths.push(path);
    if (!(path in routes)) throw new ApiError(404, path);
    const r = routes[path];
    if (r instanceof Error) throw r;
    return r;
  };
  return { client: { getJson } as unknown as ApiClient, paths };
}

const L = (list: unknown[]) => ({ items: list, count: list.length });
const S = '/m/default_search';

const empty = (): Record<string, Reply> => ({
  [`${S}/search/dashboards`]: L([]),
  [`${S}/search/saved`]: L([]),
  [`${S}/search/datasets`]: L([]),
  [`${S}/search/notebooks`]: L([]),
  [`${S}/search/local_search/engines`]: L([]),
  [`${S}/packs`]: L([]),
  [`${S}/system/lookups`]: L([]),
  '/products/lake/lakes/default/datasets': L([]),
  '/products/lake/lakes/default/lakehouses': L([]),
  '/version/count': L([{ count: 5 }]),
});

const real = (): Record<string, Reply> => ({
  [`${S}/search/dashboards`]: fixture('search-dashboards'),
  [`${S}/search/saved`]: fixture('search-saved'),
  [`${S}/search/datasets`]: fixture('search-datasets'),
  [`${S}/search/notebooks`]: fixture('search-notebooks'),
  [`${S}/search/local_search/engines`]: fixture('search-engines'),
  [`${S}/packs`]: fixture('search-packs'),
  [`${S}/system/lookups`]: fixture('search-lookups'),
  '/products/lake/lakes/default/datasets': fixture('lake-datasets'),
  '/products/lake/lakes/default/lakehouses': fixture('lakehouses'),
  '/version/count': fixture('version-count'),
});

const withDatasets = (list: unknown[]) => fakeClient({ ...empty(), [`${S}/search/datasets`]: L(list) }).client;

describe('readSearchConfig', () => {
  it('datasets skip built-ins and samples', async () => {
    const r = await readSearchConfig(withDatasets([
      { id: 'a', provider: 'cribl_edge' },
      { id: 'b', provider: 'cribl_leader' },
      { id: 'c', provider: 'cribl_meta' },
      { id: 'd', provider: 'cribl_s3sample_provider' },
      { id: 'x_flowlogs', provider: 'p' },
      { id: 'y', provider: 'q_flowlogs' },
      { id: 'm', provider: 'p', managedBy: 'engine' },
      { id: 'cribl_logs', provider: 'cribl_lake' },
      { id: 'mine', provider: 'p' },
      { id: 'cribl_logs', provider: 'other' },
    ]));
    expect(r.searchDatasets).toEqual(ok(2));
  });

  it('lake datasets skip the six built-ins', async () => {
    const ids = ['cribl_logs', 'cribl_metrics', 'default_events', 'default_logs', 'default_metrics', 'default_spans', 'mine', 'default_other'];
    const { client } = fakeClient({ ...empty(), '/products/lake/lakes/default/datasets': L(ids.map((id) => ({ id }))) });
    expect((await readSearchConfig(client)).lakeDatasets).toEqual(ok(2));
  });

  it('alerts need targets and not turned off', async () => {
    const n = (notifications: unknown) => ({ schedule: { notifications } });
    const { client } = fakeClient({
      ...empty(),
      [`${S}/search/saved`]: L([
        n({ items: [{}] }),
        n({ disabled: false, items: [{}] }),
        n({ disabled: true, items: [{}] }),
        n({ items: [] }),
        n({}),
        {},
      ]),
    });
    expect((await readSearchConfig(client)).alerts).toEqual(ok(2));
  });

  it('saved excludes cribl library', async () => {
    const { client } = fakeClient({ ...empty(), [`${S}/search/saved`]: L([{ lib: 'cribl' }, {}, { lib: 'user' }]) });
    expect((await readSearchConfig(client)).savedSearches).toEqual(ok(2));
  });

  it('lakehouse ids exclude deleted engines', async () => {
    const r = await readSearchConfig(withDatasets([
      { id: 'Keep-1', provider: 'lakehouse', engine: 'e1' },
      { id: 'gone', provider: 'lakehouse', engine: 'e2', engineDeleted: true },
      { id: 'noengine', provider: 'lakehouse' },
      { id: 'other', provider: 'p', engine: 'e1' },
    ]));
    expect(r.lakehouseDatasetIds).toEqual(ok(['Keep-1']));
  });

  it('hasSecOcsf is true on a sec_ocsf_ id, false otherwise, failed when datasets failed', async () => {
    expect((await readSearchConfig(withDatasets([{ id: 'sec_ocsf_x', provider: 'p' }]))).hasSecOcsf).toEqual(ok(true));
    expect((await readSearchConfig(withDatasets([{ id: 'x', provider: 'p' }]))).hasSecOcsf).toEqual(ok(false));
    const { client } = fakeClient({ ...empty(), [`${S}/search/datasets`]: new ApiError(403, 'x') });
    const r = await readSearchConfig(client);
    expect(r.hasSecOcsf).toEqual(fail('403'));
    expect(r.lakehouseDatasetIds).toEqual(fail('403'));
    expect(r.searchDatasets).toEqual(fail('403'));
    expect(r.dashboards.ok).toBe(true);
  });

  it('search packs count by source and skip inherited', async () => {
    const { client } = fakeClient({
      ...empty(),
      [`${S}/packs`]: L([
        { id: 'a', source: 'https://packs.cribl.io/a.crbl' },
        { id: 'b', source: 'group:default' },
        { id: 'c', author: 'Cribl, Inc.' },
      ]),
    });
    expect((await readSearchConfig(client)).searchPacks).toEqual(ok({
      total: 2,
      bySource: { dispensary: 1, file: 0, built: 0, preinstalled: 1 },
    }));
  });

  it('commits must be a number', async () => {
    const { client } = fakeClient({ ...empty(), '/version/count': L([{ count: '7' }]) });
    expect((await readSearchConfig(client)).commits.ok).toBe(false);
    const { client: c2 } = fakeClient({ ...empty(), '/version/count': L([]) });
    expect((await readSearchConfig(c2)).commits.ok).toBe(false);
  });

  it('malformed 200 is a failed read, not 0', async () => {
    const { client } = fakeClient({ ...empty(), [`${S}/search/dashboards`]: {} });
    const r = await readSearchConfig(client);
    expect(r.dashboards).toEqual(fail('error'));
    expect(r.notebooks).toEqual(ok(0));
  });

  it('fixture counts', async () => {
    const { client, paths } = fakeClient(real());
    const r = await readSearchConfig(client);
    expect(r.dashboards).toEqual(ok(5));
    expect(r.notebooks).toEqual(ok(1));
    expect(r.engines).toEqual(ok(0));
    expect(r.lookups).toEqual(ok(5));
    expect(r.savedSearches).toEqual(ok(3));
    expect(r.alerts).toEqual(ok(2));
    expect(r.searchDatasets).toEqual(ok(20));
    expect(r.searchPacks).toEqual(ok({ total: 1, bySource: { dispensary: 1, file: 0, built: 0, preinstalled: 0 } }));
    expect((r.lakehouseDatasetIds as { value: string[] }).value).toHaveLength(1);
    expect(r.hasSecOcsf).toEqual(ok(false));
    expect(r.lakeDatasets).toEqual(ok(14));
    expect(r.lakehouses).toEqual(ok(0));
    expect(r.commits).toEqual(ok(2007));
    expect(paths).toHaveLength(10);
  });
});

describe('mergePacks', () => {
  const a = ok({ total: 2, bySource: { dispensary: 1, file: 0, built: 1, preinstalled: 0 } });
  const b = ok({ total: 1, bySource: { dispensary: 0, file: 1, built: 0, preinstalled: 0 } });
  it('sums', () => {
    expect(mergePacks(a, b)).toEqual(ok({ total: 3, bySource: { dispensary: 1, file: 1, built: 1, preinstalled: 0 } }));
  });
  it('unknown if either unknown', () => {
    expect(mergePacks(a, fail('403'))).toEqual(fail('403'));
    expect(mergePacks(fail('500'), b)).toEqual(fail('500'));
  });
});
