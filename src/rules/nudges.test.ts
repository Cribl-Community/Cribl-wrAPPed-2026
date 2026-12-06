import { describe, expect, it } from 'vitest';
import { nudges } from './nudges';
import { explore } from './explore';
import { fail, ok } from '../data/types';
import type { WrappedStats } from '../data/types';
import { failedStats, withStats } from '../../test/helpers/testStats';

const W = { days: 30 };
const packs = (total: number) => ok({ total, bySource: { dispensary: 0, file: 0, built: 0, preinstalled: 0 } });
const ai = (conversations: number) => ok({ conversations, requests: 0, tokens: 0, assistants: [] }, W);
const run = (s: WrappedStats) => nudges(s, explore(s));
const ids = (s: WrappedStats) => run(s).map((n) => n.id);

describe('nudges', () => {
  it('packrat at 0', () => {
    const n = run(withStats({ packs: packs(0) })).find((x) => x.id === 'packrat')!;
    expect(n).toEqual({ id: 'packrat', slide: 'built', text: 'No packs yet? Browse the Packs Dispensary', href: 'https://marketplace.cribl.io/' });
    expect(ids(withStats({ packs: packs(1) }))).not.toContain('packrat');
  });
  it('botbuddy at 0', () => {
    const s = withStats({ aiEnabled: ok(true), aiUse: ai(0) });
    expect(run(s).find((x) => x.id === 'botbuddy')).toEqual({ id: 'botbuddy', slide: 'products', text: 'Your AI assistant is on. Say hi to it', href: 'https://docs.cribl.io/stream-ai/' });
    expect(ids(withStats({ aiEnabled: ok(false), aiUse: ai(0) }))).not.toContain('botbuddy');
    expect(ids(withStats({ aiEnabled: ok(true), aiUse: ai(1) }))).not.toContain('botbuddy');
    expect(ids(withStats({ aiEnabled: ok(true), aiUse: ok({ conversations: 0, requests: 0, tokens: 0, assistants: [] }, { days: 6 }) }))).not.toContain('botbuddy');
  });
  it('hoarder when false', () => {
    // Lake explore is hidden here (lakehouses non-zero), so the nudge stays.
    const s = withStats({ hoarder: ok(false), lakehouses: ok(1) });
    expect(run(s).find((x) => x.id === 'hoarder')).toEqual({ id: 'hoarder', slide: 'built', text: 'Want a full-fidelity copy? Send a source straight to storage', href: 'https://docs.cribl.io/lake/' });
    expect(ids(withStats({ hoarder: ok(true), lakehouses: ok(1) }))).not.toContain('hoarder');
  });
  it('uinerd at 0 dashboards with searches', () => {
    const s = withStats({ dashboards: ok(0), searchesRun: ok(1, W) });
    expect(run(s).find((x) => x.id === 'uinerd')).toEqual({ id: 'uinerd', slide: 'search', text: 'Turn a favorite search into a dashboard', href: 'https://docs.cribl.io/search/' });
    expect(ids(withStats({ dashboards: ok(1), searchesRun: ok(1, W) }))).not.toContain('uinerd');
    expect(ids(withStats({ dashboards: ok(0), searchesRun: ok(0, W) }))).not.toContain('uinerd');
  });
  it('failed read never nudges', () => {
    expect(run(failedStats())).toEqual([]);
    expect(ids(withStats({ packs: fail('x'), hoarder: fail('x'), dashboards: fail('x'), searchesRun: ok(3, W) }))).toEqual([]);
  });
  it('UI Nerd dropped with Search item; Data Hoarder dropped with Lake item; Bot Buddy kept with Stream AI item', () => {
    const lakeNone = { lakeDatasets: ok(0), lakehouses: ok(0), lakehouseSearched: ok([], W) };
    const s = withStats({
      ...lakeNone, hoarder: ok(false), dashboards: ok(0), searchesRun: ok(0, W),
      aiEnabled: ok(true), streamAiGroup: ok(false), aiUse: ai(0),
    });
    const items = explore(s).map((e) => e.id);
    expect(items).toContain('search');
    expect(items).toContain('lake');
    expect(items).toContain('streamai');
    expect(ids(s)).toEqual(['botbuddy']);
    // UI Nerd would apply (searches >= 1) only when Search item hidden, so show it via 1 search
    const s2 = withStats({ ...lakeNone, hoarder: ok(false), dashboards: ok(0), searchesRun: ok(1, W) });
    expect(ids(s2)).toEqual(['uinerd']);
  });
  it('explicit drop uses the passed explore list', () => {
    const s = withStats({ dashboards: ok(0), searchesRun: ok(1, W), hoarder: ok(false) });
    const fake = explore(withStats({ lakeDatasets: ok(0), lakehouses: ok(0), lakehouseSearched: ok([], W) }));
    expect(nudges(s, fake).map((n) => n.id)).toEqual(['uinerd']);
    expect(nudges(s, []).map((n) => n.id).sort()).toEqual(['hoarder', 'uinerd']);
  });
});
