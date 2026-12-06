import { describe, expect, it } from 'vitest';
import { ApiError } from './client';
import type { ApiClient } from './client';
import { readGroupConfig } from './groupConfig';
import type { Group } from './footprint';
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
const stream: Group = { id: 'default', type: 'stream' };
const edge: Group = { id: 'fleet', type: 'edge' };

/** Empty but valid replies for one group. */
const empty = (g: string): Record<string, Reply> => ({
  [`/m/${g}/system/inputs`]: L([]),
  [`/m/${g}/system/outputs`]: L([]),
  [`/m/${g}/pipelines`]: L([]),
  [`/m/${g}/routes`]: L([]),
  [`/m/${g}/lib/jobs`]: L([]),
  [`/m/${g}/packs`]: L([]),
  [`/m/${g}/system/lookups`]: L([]),
});

const real = (): Record<string, Reply> => ({
  '/m/default/system/inputs': fixture('group-inputs'),
  '/m/default/system/outputs': fixture('group-outputs'),
  '/m/default/pipelines': fixture('group-pipelines'),
  '/m/default/routes': fixture('group-routes'),
  '/m/default/lib/jobs': fixture('group-jobs'),
  '/m/default/packs': fixture('group-packs'),
  '/m/default/system/lookups': fixture('group-lookups'),
  '/m/fleet/system/inputs': fixture('edge-group-inputs'),
  '/m/fleet/system/outputs': fixture('edge-group-outputs'),
  '/m/fleet/pipelines': fixture('edge-group-pipelines'),
  '/m/fleet/routes': fixture('edge-group-routes'),
  '/m/fleet/lib/jobs': fixture('edge-group-jobs'),
  '/m/fleet/packs': fixture('edge-group-packs'),
  '/m/fleet/system/lookups': fixture('edge-group-lookups'),
  ...Object.fromEntries(
    Array.from({ length: 8 }, (_, i) => `pack_${i + 1}`).flatMap((p) => [
      [`/m/default/p/${p}/system/inputs`, fixture('pack-inputs')],
      [`/m/default/p/${p}/system/outputs`, fixture('pack-outputs')],
    ]),
  ),
});

describe('readGroupConfig', () => {
  it('fixture totals match hand counts', async () => {
    const c = await readGroupConfig(fakeClient(real()).client, [stream, edge]);
    // default: 36 pipelines of which 8 are pack: ids = 28; edge: 10 -> 38
    expect(c.pipelines).toEqual({ ok: true, value: 28 + 10 });
    // default: 8 routes in one table; edge: 1
    expect(c.routes).toEqual({ ok: true, value: 8 + 1 });
    expect(c.collectors).toEqual({ ok: true, value: 3 + 0 });
    expect(c.lookups).toEqual({ ok: true, value: 7 + 3 });
    // default packs: pack_1 preinstalled; pack_5, pack_7 file; pack_2/3/4 dispensary; pack_6, pack_8 built
    expect(c.packs).toEqual({ ok: true, value: { total: 8, bySource: { dispensary: 3, file: 2, built: 2, preinstalled: 1 } } });
    // inputs: 17 + 12 group items, plus 2 items in each of 8 packs
    expect(c.inputs?.size).toBe(17 + 12 + 16);
    // outputs: 12 + 2, plus 3 in each of 8 packs
    expect(c.outputs?.size).toBe(12 + 2 + 24);
    expect(c.inputs?.get('default|cribl_tcp:input_5')).toEqual({ disabled: false });
    expect(c.inputs?.get('default|http:input_3')).toEqual({ disabled: true });
    // fixtures keep no function ids, so Guard is false
    expect(c.guard).toEqual({ ok: true, value: false });
  });

  it('keys pack items as type:<pack>.<id> and a disabled pack disables them', async () => {
    const r = empty('default');
    r['/m/default/packs'] = L([{ id: 'pk', source: 'file:pk' }, { id: 'off', source: 'file:off', disabled: true }]);
    r['/m/default/p/pk/system/inputs'] = L([{ id: 'a', type: 'http', disabled: false }, { id: 'b', type: 'tcp', disabled: true }]);
    r['/m/default/p/pk/system/outputs'] = L([{ id: 'o', type: 's3' }]);
    r['/m/default/p/off/system/inputs'] = L([{ id: 'a', type: 'http', disabled: false }]);
    r['/m/default/p/off/system/outputs'] = L([{ id: 'o', type: 's3', disabled: false }]);
    const c = await readGroupConfig(fakeClient(r).client, [stream]);
    expect(c.inputs?.get('default|http:pk.a')).toEqual({ disabled: false });
    expect(c.inputs?.get('default|tcp:pk.b')).toEqual({ disabled: true });
    expect(c.inputs?.get('default|http:off.a')).toEqual({ disabled: true });
    expect(c.outputs?.get('default|s3:pk.o')).toEqual({ disabled: false });
    expect(c.outputs?.get('default|s3:off.o')).toEqual({ disabled: true });
  });

  it('partial group failure makes summed stat unknown, not lower', async () => {
    const r = { ...empty('default'), ...empty('fleet') };
    r['/m/default/pipelines'] = L([{ id: 'p1' }]);
    r['/m/fleet/pipelines'] = new ApiError(403, '/m/fleet/pipelines');
    const c = await readGroupConfig(fakeClient(r).client, [stream, edge]);
    expect(c.pipelines).toEqual({ ok: false, reason: '403' });
    expect(c.routes).toEqual({ ok: true, value: 0 });
  });

  it('a route table without a routes array fails routes (unknown), never counts 0', async () => {
    const r = empty('default');
    r['/m/default/routes'] = L([{ id: 'default' }]);
    const c = await readGroupConfig(fakeClient(r).client, [stream]);
    expect(c.routes.ok).toBe(false);
    expect(c.pipelines.ok).toBe(true);
  });

  it('malformed 200 fails the area', async () => {
    const r = empty('default');
    r['/m/default/pipelines'] = {};
    r['/m/default/system/inputs'] = { items: 'x' };
    const c = await readGroupConfig(fakeClient(r).client, [stream]);
    expect(c.pipelines.ok).toBe(false);
    expect(c.inputs).toBeUndefined();
    expect(c.outputs).toBeDefined();
    expect(c.routes.ok).toBe(true);
  });

  it('a failed pack read leaves the maps undefined and the pack count intact', async () => {
    const r = empty('default');
    r['/m/default/packs'] = L([{ id: 'pk', source: 'file:pk' }]);
    r['/m/default/p/pk/system/inputs'] = L([]);
    r['/m/default/p/pk/system/outputs'] = new ApiError(500, 'x');
    const c = await readGroupConfig(fakeClient(r).client, [stream]);
    expect(c.outputs).toBeUndefined();
    expect(c.inputs).toBeUndefined();
    expect(c.packs.ok).toBe(true);
  });

  it('no config groups hides Stream-only stats', async () => {
    const { client, paths } = fakeClient({});
    const c = await readGroupConfig(client, []);
    expect(paths).toEqual([]);
    expect(c.inputs).toBeUndefined();
    expect(c.outputs).toBeUndefined();
    for (const k of ['pipelines', 'routes', 'collectors', 'packs', 'lookups', 'hoarder', 'guard'] as const) {
      expect(c[k]).toEqual({ ok: false, reason: 'no stream groups' });
    }
  });

  it('inherited packs not counted but their items are read; same pack in two groups counts twice', async () => {
    const r = { ...empty('default'), ...empty('fleet') };
    r['/m/default/packs'] = L([{ id: 'shared', source: 'file:shared.crbl' }, { id: 'copy', source: 'group:other' }]);
    r['/m/fleet/packs'] = L([{ id: 'shared', source: 'file:shared.crbl' }]);
    for (const g of ['default', 'fleet']) {
      r[`/m/${g}/p/shared/system/inputs`] = L([]);
      r[`/m/${g}/p/shared/system/outputs`] = L([]);
    }
    r['/m/default/p/copy/system/inputs'] = L([{ id: 'a', type: 'http', disabled: false }]);
    r['/m/default/p/copy/system/outputs'] = L([{ id: 'o', type: 's3' }]);
    const { client } = fakeClient(r);
    const c = await readGroupConfig(client, [stream, edge]);
    expect(c.inputs?.get('default|http:copy.a')).toEqual({ disabled: false });
    expect(c.outputs?.get('default|s3:copy.o')).toEqual({ disabled: false });
    expect(c.packs).toEqual({ ok: true, value: { total: 2, bySource: { dispensary: 0, file: 2, built: 0, preinstalled: 0 } } });
  });

  it('guard true only for enabled sensitive_data_scanner', async () => {
    const mk = (fn: Record<string, unknown>) => {
      const r = empty('default');
      r['/m/default/pipelines'] = L([{ id: 'p', conf: { functions: [{ id: 'eval' }, fn] } }]);
      return readGroupConfig(fakeClient(r).client, [stream]);
    };
    expect((await mk({ id: 'sensitive_data_scanner' })).guard).toEqual({ ok: true, value: true });
    expect((await mk({ id: 'sensitive_data_scanner', disabled: true })).guard).toEqual({ ok: true, value: false });
    expect((await mk({ id: 'mask' })).guard).toEqual({ ok: true, value: false });
  });

  it('guard: true despite another group failing; false only when every read succeeded; else fail', async () => {
    const r = { ...empty('default'), ...empty('fleet') };
    r['/m/default/pipelines'] = L([{ id: 'p', conf: { functions: [{ id: 'sensitive_data_scanner' }] } }]);
    r['/m/fleet/pipelines'] = new ApiError(500, 'x');
    expect((await readGroupConfig(fakeClient(r).client, [stream, edge])).guard).toEqual({ ok: true, value: true });
    r['/m/default/pipelines'] = L([]);
    expect((await readGroupConfig(fakeClient(r).client, [stream, edge])).guard).toEqual({ ok: false, reason: '500' });
  });

  describe('hoarder', () => {
    const base = () => {
      const r = empty('default');
      r['/m/default/system/outputs'] = L([{ id: 'lake', type: 'cribl_lake' }, { id: 'wh', type: 'webhook' }]);
      return r;
    };
    const run = (r: Record<string, Reply>) => readGroupConfig(fakeClient(r).client, [stream]).then((c) => c.hoarder);

    it('via QuickConnect with no pipeline or passthru', async () => {
      const r = base();
      r['/m/default/system/inputs'] = L([{ id: 'i', type: 'http', connections: [{ output: 'lake' }] }]);
      expect(await run(r)).toEqual({ ok: true, value: true });
      r['/m/default/system/inputs'] = L([{ id: 'i', type: 'http', connections: [{ output: 'lake', pipeline: 'passthru' }] }]);
      expect(await run(r)).toEqual({ ok: true, value: true });
    });

    it('via an enabled passthru route into storage', async () => {
      const r = base();
      r['/m/default/routes'] = L([{ id: 'default', routes: [{ name: 'r', pipeline: 'passthru', output: 'lake' }] }]);
      expect(await run(r)).toEqual({ ok: true, value: true });
    });

    it('not via a real pipeline, a non-storage output, a disabled input or a disabled route', async () => {
      const r = base();
      r['/m/default/system/inputs'] = L([
        { id: 'i', type: 'http', connections: [{ output: 'lake', pipeline: 'real' }] },
        { id: 'j', type: 'http', connections: [{ output: 'wh' }] },
        { id: 'k', type: 'http', disabled: true, connections: [{ output: 'lake' }] },
      ]);
      r['/m/default/routes'] = L([{ id: 'default', routes: [
        { name: 'a', pipeline: 'real', output: 'lake' },
        { name: 'b', pipeline: 'passthru', output: 'lake', disabled: true },
        { name: 'c', pipeline: 'passthru', output: 'wh' },
      ] }]);
      expect(await run(r)).toEqual({ ok: true, value: false });
    });

    it('true despite a failed read elsewhere; fail when no match and a read failed', async () => {
      const r = base();
      r['/m/default/routes'] = new ApiError(403, 'x');
      r['/m/default/system/inputs'] = L([{ id: 'i', type: 'http', connections: [{ output: 'lake' }] }]);
      expect(await run(r)).toEqual({ ok: true, value: true });
      r['/m/default/system/inputs'] = L([]);
      expect(await run(r)).toEqual({ ok: false, reason: '403' });
    });
  });
});
