import { describe, expect, it } from 'vitest';
import { buildStory } from './model';
import { callouts } from '../rules/callouts';
import { explore } from '../rules/explore';
import { mockStats } from '../data/dev/mockStats';
import { ok } from '../data/types';
import type { Usage } from '../data/types';
import { failedStats, withStats } from '../../test/helpers/testStats';

const usage = (inBytes: number, outBytes: number): Usage =>
  ({ inBytes, outBytes, firstDay: 0, busiestDay: { t: 0, inBytes: 0 }, weeks: [] });

describe('buildStory', () => {
  it('fewer than 3 stat slides is not-enough', () => {
    // Ingested and What you built only: no reduction, nothing else readable.
    const s = withStats({ usage: ok(usage(100, 100)), pipelines: ok(5) });
    expect(buildStory(s)).toEqual({ kind: 'not-enough', permissionsNote: false });
  });

  it('all failed adds permissions note', () => {
    expect(buildStory(failedStats())).toEqual({ kind: 'not-enough', permissionsNote: true });
  });

  it('slide order', () => {
    const s = mockStats('full');
    const earned = callouts(s);
    expect(earned.length).toBeGreaterThanOrEqual(3);
    expect(explore(s).length).toBeGreaterThan(0);
    const story = buildStory(s, 3);
    if (story.kind !== 'story') throw new Error('expected a story');
    expect(story.slides.map((x) => x.id)).toEqual([
      'cover',
      'ingested', 'reduced', 'top', 'hoofprint', 'built', 'search', 'ai', 'products',
      ...earned.map((c) => `callout-${c.id}`),
      'explore',
      'drumroll',
      'recap',
    ]);
    const first = story.slides.find((x) => x.id.startsWith('callout-'));
    expect(first && 'callout' in first ? first.callout : undefined).toEqual(earned[0]);
    const ex = story.slides.find((x) => x.id === 'explore');
    expect(ex && 'items' in ex ? ex.items : undefined).toEqual(explore(s));
    expect(story.callouts).toEqual(earned);
    expect(story.stats).toBe(s);
    expect(story.staleDays).toBe(3);
  });

  it('no explore slide when nothing to explore', () => {
    // 5 stat slides (Stream is in use); every explore input is unread, so nothing can be claimed unused.
    const s = withStats({ usage: ok(usage(100, 50)), streamGroups: ok(2), pipelines: ok(5) });
    expect(explore(s)).toEqual([]);
    const story = buildStory(s);
    if (story.kind !== 'story') throw new Error('expected a story');
    expect(story.slides.map((x) => x.id)).toEqual(['cover', 'ingested', 'reduced', 'hoofprint', 'built', 'products', 'drumroll', 'recap']);
    expect('staleDays' in story).toBe(false);
  });
});
