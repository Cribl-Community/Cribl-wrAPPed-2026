import { describe, expect, it } from 'vitest';
import { ApiError, items } from './client';
import type { ApiClient } from './client';
import { configGroups, readFootprint } from './footprint';
import { fixture } from '../../test/helpers/fixtures';

type Reply = unknown | Error;

/** Fake client: routes by path; records every requested path. */
function fakeClient(routes: Record<string, Reply>) {
  const paths: string[] = [];
  const getJson = async (path: string) => {
    paths.push(path);
    const hit = Object.entries(routes).find(([k]) => {
      const [base, needle] = k.split('|');
      return path.startsWith(base!) && (needle === undefined || path.includes(needle));
    });
    if (!hit) throw new ApiError(404, path);
    if (hit[1] instanceof Error) throw hit[1];
    return hit[1];
  };
  return { client: { getJson } as unknown as ApiClient, paths };
}

const W = encodeURIComponent('info.cribl.distMode=="worker"');
const E = encodeURIComponent('info.cribl.distMode=="managed-edge"');

const live = () => ({
  '/master/groups': fixture('master-groups'),
  '/products/stream-ai/groups': fixture('stream-ai-groups'),
  [`/master/summary/workers|${W}`]: fixture('summary-workers-worker'),
  [`/master/summary/workers|${E}`]: fixture('summary-workers-edge'),
});

const masterItems = items<{ type: string }>(fixture('master-groups'), 'x');

describe('readFootprint', () => {
  it('matches the fixture counts by hand', async () => {
    const f = await readFootprint(fakeClient(live()).client);
    expect(f.streamGroups).toEqual({ ok: true, value: masterItems.filter((g) => g.type === 'stream').length });
    expect(f.edgeFleets).toEqual({ ok: true, value: masterItems.filter((g) => g.type === 'edge').length });
    expect(f.streamWorkers).toEqual({ ok: true, value: 2 });
    expect(f.edgeNodes).toEqual({ ok: true, value: 2 });
    expect(f.searchGroup).toEqual({ ok: true, value: true });
    expect(f.streamAiGroup).toEqual({ ok: true, value: true });
  });

  it('a stream_ai group from the product path counts as streamAiGroup true and not as a Stream group', async () => {
    const r = live();
    r['/master/groups'] = { items: [{ id: 'default', type: 'stream' }], count: 1 };
    r['/products/stream-ai/groups'] = { items: [{ id: 'ai1', type: 'stream_ai', provisioned: true }] };
    const f = await readFootprint(fakeClient(r).client);
    expect(f.streamAiGroup).toEqual({ ok: true, value: true });
    expect(f.streamGroups).toEqual({ ok: true, value: 1 });
    expect(f.searchGroup).toEqual({ ok: true, value: false });
  });

  it('merges without duplicate ids and ignores unprovisioned stream_ai', async () => {
    const r = live();
    r['/master/groups'] = { items: [{ id: 'ai1', type: 'stream_ai', provisioned: true }, { id: 'ai2', type: 'stream_ai', provisioned: false }] };
    r['/products/stream-ai/groups'] = { items: [{ id: 'ai1', type: 'stream_ai', provisioned: true }, { id: 'ai3', type: 'stream_ai', provisioned: false }, { id: 'x', type: 'stream' }] };
    const f = await readFootprint(fakeClient(r).client);
    const ai = configGroups(f).filter((g) => g.type === 'stream_ai');
    expect(ai.map((g) => g.id)).toEqual(['ai1']);
    expect(configGroups(f).some((g) => g.id === 'x')).toBe(false);
    expect(f.streamGroups).toEqual({ ok: true, value: 0 });
  });

  it('stream_ai false only when both reads succeed and none qualify', async () => {
    const r = live();
    r['/master/groups'] = { items: [{ id: 'default', type: 'stream' }] };
    r['/products/stream-ai/groups'] = { items: [] };
    expect((await readFootprint(fakeClient(r).client)).streamAiGroup).toEqual({ ok: true, value: false });
  });

  it('product path failure alone fails only streamAiGroup (when nothing found)', async () => {
    const r = live();
    r['/master/groups'] = { items: [{ id: 'default', type: 'stream' }, { id: 'e', type: 'edge' }] };
    r['/products/stream-ai/groups'] = new ApiError(403, '/products/stream-ai/groups');
    const f = await readFootprint(fakeClient(r).client);
    expect(f.streamAiGroup).toEqual({ ok: false, reason: '403' });
    expect(f.streamGroups).toEqual({ ok: true, value: 1 });
    expect(f.edgeFleets).toEqual({ ok: true, value: 1 });
  });

  it('product path failure still true when master lists a stream_ai group', async () => {
    const r = live();
    r['/master/groups'] = { items: [{ id: 'ai1', type: 'stream_ai' }] };
    r['/products/stream-ai/groups'] = new ApiError(403, 'p');
    expect((await readFootprint(fakeClient(r).client)).streamAiGroup).toEqual({ ok: true, value: true });
  });

  it('node counts filter by distMode', async () => {
    const { client, paths } = fakeClient(live());
    await readFootprint(client);
    expect(paths.some((p) => p.startsWith('/master/summary/workers?filterExp=') && p.endsWith(W))).toBe(true);
    expect(paths.some((p) => p.startsWith('/master/summary/workers?filterExp=') && p.endsWith(E))).toBe(true);
  });

  it('summary 403 makes only that count fail', async () => {
    const r = live();
    r[`/master/summary/workers|${E}`] = new ApiError(403, 'p');
    const f = await readFootprint(fakeClient(r).client);
    expect(f.edgeNodes).toEqual({ ok: false, reason: '403' });
    expect(f.streamWorkers).toEqual({ ok: true, value: 2 });
    expect(f.streamGroups.ok).toBe(true);
  });

  it("summary reply that isn't a number fails (ShapeError), not 0", async () => {
    const r = live();
    r[`/master/summary/workers|${W}`] = { items: ['two'] };
    const f = await readFootprint(fakeClient(r).client);
    expect(f.streamWorkers.ok).toBe(false);
    r[`/master/summary/workers|${W}`] = { items: [] };
    expect((await readFootprint(fakeClient(r).client)).streamWorkers.ok).toBe(false);
    r[`/master/summary/workers|${W}`] = { nope: 1 };
    expect((await readFootprint(fakeClient(r).client)).streamWorkers).toEqual({ ok: false, reason: 'error' });
  });

  it('a malformed group item fails the group-derived stats (unknown), never a lower count', async () => {
    const { client } = fakeClient({ ...live(), '/master/groups': { items: [{ id: 'default', type: 'stream' }, { id: 7 }] } });
    const f = await readFootprint(client);
    expect(f.streamGroups.ok).toBe(false);
    expect(f.edgeFleets.ok).toBe(false);
    expect(f.groups.ok).toBe(false);
  });

  it('a malformed Stream AI group item fails only streamAiGroup', async () => {
    const { client } = fakeClient({ ...live(), '/products/stream-ai/groups': { items: [{ type: 'stream_ai' }] } });
    const f = await readFootprint(client);
    expect(f.streamGroups.ok).toBe(true);
    expect(f.streamAiGroup.ok).toBe(masterItems.some((g) => g.type === 'stream_ai'));
  });

  it('groups 403 fails every group-derived stat', async () => {
    const r = live();
    r['/master/groups'] = new ApiError(403, 'g');
    const f = await readFootprint(fakeClient(r).client);
    expect(f.groups).toEqual({ ok: false, reason: '403' });
    for (const s of [f.streamGroups, f.edgeFleets, f.searchGroup]) expect(s).toEqual({ ok: false, reason: '403' });
    expect(configGroups(f)).toEqual([]);
    expect(f.streamWorkers.ok).toBe(true);
    expect(f.streamAiGroup).toEqual({ ok: true, value: true }); // product path still found one
  });

  it('searchGroup also true for type search without isSearch', async () => {
    const r = live();
    r['/master/groups'] = { items: [{ id: 's', type: 'search' }] };
    expect((await readFootprint(fakeClient(r).client)).searchGroup).toEqual({ ok: true, value: true });
  });
});
