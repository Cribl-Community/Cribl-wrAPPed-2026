import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { boot } from '../cache/boot';
import { loadStats } from './load';
import { BASE_URL, fakeClock, fakeCribl, FIXTURE_NOW, onLake } from '../../test/helpers/fakeCribl';
import type { FakeRequest } from '../../test/helpers/fakeCribl';
import { fakeKv } from '../../test/helpers/fakeKv';

interface Policy { object: string; actions: string[] }

/** A small reader for config/policies.yml: only the `object:` and `actions:` lines. */
function readPolicies(): Policy[] {
  const out: Policy[] = [];
  for (const line of readFileSync('config/policies.yml', 'utf8').split('\n')) {
    const o = /^\s*-\s*object:\s*'([^']+)'/.exec(line);
    if (o) { out.push({ object: o[1], actions: [] }); continue; }
    const a = /^\s*actions:\s*\[(.*)\]/.exec(line);
    if (a && out.length) out[out.length - 1].actions = a[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter(Boolean);
  }
  return out;
}

/**
 * Whether a policy path matches a real path.
 * - A `:name` segment, or a `*` that is not last, matches exactly one segment.
 * - A trailing `*` matches one or more remaining segments. Live evidence (Task 4, through the real proxy): under the
 *   policies at the time, GET /m/default_search/search/jobs/{id}/results returned 200 though only `/m/*\/search/jobs/*`
 *   granted it, and GET /products/lake/lakes/default/datasets and /lakehouses returned 200 though only
 *   `/products/lake/lakes/*` granted them.
 * - Any other segment must be equal.
 */
export function pathMatches(policy: string, path: string): boolean {
  const p = policy.split('/');
  const r = path.split('/');
  const lastIdx = p.length - 1;
  const trailingStar = p[lastIdx] === '*';
  if (trailingStar ? r.length < p.length : r.length !== p.length) return false;
  for (let i = 0; i < p.length; i++) {
    if (i === lastIdx && trailingStar) return true;
    if (p[i] === '*' || p[i].startsWith(':')) { if (!r[i]) return false; continue; }
    if (p[i] !== r[i]) return false;
  }
  return true;
}

const allows = (pol: Policy, method: string, path: string) =>
  (pol.actions.includes('*') || pol.actions.includes(method)) && pathMatches(pol.object, path);

describe('pathMatches', () => {
  it('a :name segment matches exactly one segment', () => {
    expect(pathMatches('/m/:gid/pipelines', '/m/default/pipelines')).toBe(true);
    expect(pathMatches('/m/:gid/pipelines', '/m/default/pipelines/x')).toBe(false);
    expect(pathMatches('/m/:gid/pipelines', '/m/pipelines')).toBe(false);
  });
  it('a non-trailing * matches exactly one segment', () => {
    expect(pathMatches('/m/*/packs/*', '/m/default/packs/p1')).toBe(true);
    expect(pathMatches('/m/*/packs/*', '/m/a/b/packs/p1')).toBe(false);
  });
  it('a trailing * matches one or more segments, not zero', () => {
    expect(pathMatches('/m/*/search/jobs/*', '/m/default_search/search/jobs/j1')).toBe(true);
    expect(pathMatches('/m/*/search/jobs/*', '/m/default_search/search/jobs/j1/results')).toBe(true);
    expect(pathMatches('/products/lake/lakes/*', '/products/lake/lakes/default/datasets')).toBe(true);
    expect(pathMatches('/products/lake/lakes/*', '/products/lake/lakes')).toBe(false);
  });
  it('other segments must be equal', () => {
    expect(pathMatches('/master/groups', '/master/groups')).toBe(true);
    expect(pathMatches('/master/groups', '/master/workers')).toBe(false);
    expect(pathMatches('/master/groups', '/master/groups/x')).toBe(false);
  });
});

/** Every request the app makes: a full boot, plus a load where the Lake activity search fails (Monitoring fallback). */
async function recorded(): Promise<FakeRequest[]> {
  const seen: FakeRequest[] = [];
  const clock = fakeClock(FIXTURE_NOW);
  const cribl = fakeCribl();
  const kv = fakeKv(cribl.fetch);
  await clock.run(boot({ fetch: kv.fetch, baseUrl: BASE_URL, now: clock.now, sleep: clock.sleep }, () => {}));
  seen.push(...cribl.log);

  const clock2 = fakeClock(FIXTURE_NOW);
  const fail = { status: 400, body: { status: 'error' } };
  const cribl2 = fakeCribl([onLake('activity-input', 'start', fail), onLake('activity-output', 'start', fail)]);
  await clock2.run(loadStats({ fetch: cribl2.fetch, baseUrl: BASE_URL, now: clock2.now, sleep: clock2.sleep }));
  seen.push(...cribl2.log);
  return seen;
}

describe('policies', () => {
  it('› declares every path the data layer calls, and nothing else', async () => {
    const policies = readPolicies();
    const reqs = (await recorded()).filter((r) => !r.pathname.startsWith('/kvstore'));
    expect(reqs.length).toBeGreaterThan(20);

    const uncovered =reqs.filter((r) => !policies.some((p) => allows(p, r.method, r.pathname)));
    expect(uncovered.map((r) => `${r.method} ${r.pathname}`)).toEqual([]);

    // Reverse: an entry must match a recorded request, or be the item path (`.../*` that extends another entry) of
    // a collection that does. The platform needs the collection and the item path together.
    const used = (p: Policy) => reqs.some((r) => allows(p, r.method, r.pathname));
    const same = (a: string, b: string) => {
      const x = a.split('/');
      const y = b.split('/');
      const wild = (seg: string) => seg === '*' || seg.startsWith(':');
      return x.length === y.length && x.every((seg, i) => seg === y[i] || wild(seg) || wild(y[i]));
    };
    const unused = policies.filter((p) => {
      if (used(p)) return false;
      if (!p.object.endsWith('/*')) return true;
      const collection = p.object.slice(0, -2);
      return !policies.some((q) => q !== p && same(q.object, collection) && used(q));
    });
    expect(unused.map((p) => p.object)).toEqual([]);
  });
});
