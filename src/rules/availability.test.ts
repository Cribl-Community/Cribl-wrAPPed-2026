import { describe, expect, it } from 'vitest';
import { visibleStatSlides } from './availability';
import { fail, ok } from '../data/types';
import type { Usage } from '../data/types';
import { failedStats, withStats } from '../../test/helpers/testStats';

const W30 = { days: 30 };
const usage = (inBytes: number, outBytes: number): Usage =>
  ({ inBytes, outBytes, firstDay: 0, busiestDay: { t: 0, inBytes: 0 }, weeks: [] });
const ai = (conversations: number) => ok({ conversations, requests: 1, tokens: 1, assistants: [] }, W30);

describe('visibleStatSlides', () => {
  it('none when everything failed', () => {
    expect(visibleStatSlides(failedStats())).toEqual([]);
  });
  it('› reduced hidden below 0.5%', () => {
    expect(visibleStatSlides(withStats({ usage: ok(usage(1000, 996)) }))).toEqual(['ingested']);
    expect(visibleStatSlides(withStats({ usage: ok(usage(1000, 995)) }))).toEqual(['ingested', 'reduced']);
    expect(visibleStatSlides(withStats({ usage: ok(usage(0, 0)) }))).toEqual(['ingested']);
  });
  it('› ai hidden at 0 conversations', () => {
    expect(visibleStatSlides(withStats({ aiUse: ai(0) }))).toEqual([]);
    expect(visibleStatSlides(withStats({ aiUse: ai(1) }))).toEqual(['ai']);
  });
  it('top needs a row on a side that did not fail', () => {
    const top = (sources: number, destinations: number, failedSide?: 'sources' | 'destinations') => withStats({
      top: ok({
        sources: Array.from({ length: sources }, (_, i) => ({ id: `s${i}`, bytes: 1 })),
        destinations: Array.from({ length: destinations }, (_, i) => ({ id: `d${i}`, bytes: 1 })),
        recent: false,
        ...(failedSide ? { failedSide } : {}),
      }, W30),
    });
    expect(visibleStatSlides(top(0, 0))).toEqual([]);
    expect(visibleStatSlides(top(1, 0))).toEqual(['top']);
    expect(visibleStatSlides(top(0, 1))).toEqual(['top']);
    expect(visibleStatSlides(top(0, 1, 'destinations'))).toEqual([]);
    expect(visibleStatSlides(top(1, 0, 'sources'))).toEqual([]);
    expect(visibleStatSlides(top(0, 1, 'sources'))).toEqual(['top']);
  });
  it('hoofprint, built and search from any one of their counts', () => {
    expect(visibleStatSlides(withStats({ streamWorkers: ok(0) }))).toEqual(['hoofprint']);
    expect(visibleStatSlides(withStats({ commits: ok(3) }))).toEqual(['built']);
    expect(visibleStatSlides(withStats({ lakeDatasets: ok(0) }))).toEqual(['search']);
    expect(visibleStatSlides(withStats({ searchesRun: ok(2, W30) }))).toEqual(['search']);
  });
  it('products when any product use is known', () => {
    expect(visibleStatSlides(withStats({ insights: ok(false) }))).toEqual(['products']);
    expect(visibleStatSlides(withStats({ insights: fail('403') }))).toEqual([]);
  });
  it('slides in story order', () => {
    const s = withStats({
      usage: ok(usage(100, 50)), streamGroups: ok(1), pipelines: ok(1), dashboards: ok(1), aiUse: ai(2), insights: ok(true),
      top: ok({ sources: [{ id: 'a', bytes: 1 }], destinations: [], recent: true }),
    });
    expect(visibleStatSlides(s)).toEqual(['ingested', 'reduced', 'top', 'hoofprint', 'built', 'search', 'ai', 'products']);
  });
});
