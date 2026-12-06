// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { mockStats } from '../../data/dev/mockStats';
import { fail, ok } from '../../data/types';
import type { WrappedStats } from '../../data/types';
import { DAY, YEAR_START } from '../../config';
import { buildStory } from '../model';
import { AA_LARGE, contrastOnLuminance, TEXT_ZONE_CEILING } from '../motion/contrast';
import type { Story } from '../model';
import GrowthGraph from '../backdrops/GrowthGraph';
import RankBars from '../backdrops/RankBars';
import SavedGraph from '../backdrops/SavedGraph';
import Cover from './Cover';
import Hoofprint from './Hoofprint';
import Ingested from './Ingested';
import Reduced from './Reduced';
import Top from './Top';

afterEach(cleanup);

type StoryOk = Extract<Story, { kind: 'story' }>;

/** The full mock with `patch` applied, as a story. */
function story(patch: Partial<WrappedStats> = {}): StoryOk {
  const s = buildStory({ ...mockStats('full'), ...patch });
  if (s.kind !== 'story') throw new Error('expected a story');
  return s;
}

/** Everything a person or a screen reader could get: visible text plus every label. */
function allText(el: HTMLElement): string {
  const labels = [...el.querySelectorAll('[aria-label]')].map((n) => n.getAttribute('aria-label'));
  return [el.textContent ?? '', ...labels].join(' | ');
}

const full = mockStats('full');
const usage = full.usage.ok ? full.usage.value : undefined;
if (!usage) throw new Error('mock usage');
const top = full.top.ok ? full.top.value : undefined;
if (!top) throw new Error('mock top');

describe('Cover', () => {
  it('names the workspace on a Cloud URL', () => {
    const { getByRole } = render(
      <Cover story={story()} headingId="h" apiUrl="https://main-infallible-woger-fhvvwq3.cribl.cloud/api/v1" />,
    );
    expect(getByRole('heading', { level: 1 }).getAttribute('aria-label')).toBe('Your 2026 in the main workspace');
  });

  it('leaves out the workspace line when there is no workspace', () => {
    const { container, getByRole } = render(<Cover story={story()} headingId="h" apiUrl="https://localhost:9000/api/v1" />);
    expect(getByRole('heading', { level: 1 }).getAttribute('aria-label')).toBe('Your 2026');
    expect(allText(container)).not.toMatch(/workspace/);
  });
});

describe('Ingested', () => {
  it('shows the year total and the busiest day (a UTC date)', () => {
    const { container } = render(<Ingested story={story()} headingId="h" />);
    const t = allText(container);
    expect(t).toContain('240'); // 240 TB
    expect(t).toContain('TB');
    expect(t).toMatch(/Busiest day: July 7/);
  });

  it('names the hero with its unit', () => {
    render(<Ingested story={story()} headingId="h" />);
    const hero = screen.getByRole('img', { name: '240 TB' });
    // Announced once: the inner number is not a second image.
    expect(screen.queryByRole('img', { name: '240' })).toBeNull();
    expect(within(hero).queryAllByRole('img')).toHaveLength(0);
  });

  it('labels the real window when the rows start after Jan 1', () => {
    const late = { ...usage, firstDay: YEAR_START + 59 * DAY };
    const { container } = render(<Ingested story={story({ usage: ok(late, { days: 300 }) })} headingId="h" />);
    expect(allText(container)).toMatch(/since March 1/);
  });

  it('omits the busiest day when it has no data', () => {
    const quiet = { ...usage, busiestDay: { t: YEAR_START, inBytes: 0 } };
    const { container } = render(<Ingested story={story({ usage: ok(quiet, { days: 365 }) })} headingId="h" />);
    expect(allText(container)).not.toMatch(/Busiest/);
  });

  it('renders nothing but its heading when usage failed', () => {
    const { container } = render(<Ingested story={story({ usage: fail('403') })} headingId="h" />);
    expect(container.querySelector('.m-odo')).toBeNull();
    expect(allText(container)).not.toMatch(/TB|Busiest/);
  });
});

describe('Reduced', () => {
  it('shows the percent and the data saved', () => {
    const { container } = render(<Reduced story={story()} headingId="h" />);
    const t = allText(container);
    expect(t).toContain('60%');
    expect(t).toContain('144 TB');
  });

  it('› Reduced never renders 0%', () => {
    for (const out of [usage.inBytes, usage.inBytes * 2, usage.inBytes * 0.996]) {
      const u = { ...usage, outBytes: out };
      const { container, unmount } = render(<Reduced story={story({ usage: ok(u, { days: 365 }) })} headingId="h" />);
      expect(allText(container)).not.toMatch(/(^|\D)0(\.\d+)?\s*%/);
      expect(container.querySelector('.m-scr')).toBeNull();
      unmount();
    }
  });

  it('omits the stats when usage failed', () => {
    const { container } = render(<Reduced story={story({ usage: fail('403') })} headingId="h" />);
    expect(allText(container)).not.toMatch(/%|\d/);
  });
});

describe('Top', () => {
  it('labels a full window "last 30 days"', () => {
    const { container } = render(<Top story={story()} headingId="h" />);
    expect(allText(container)).toContain('last 30 days');
  });

  it('labels a short window with its real coverage', () => {
    const { container } = render(<Top story={story({ top: ok(top, { days: 12 }) })} headingId="h" />);
    expect(allText(container)).toContain('last 12 days');
  });

  it('› Top labels the recent fallback', () => {
    const { container } = render(<Top story={story({ top: ok({ ...top, recent: true }) })} headingId="h" />);
    expect(allText(container)).toContain('recently (last 24 hours)');
    expect(allText(container)).not.toContain('last 30 days');
  });

  it('hides the side named by failedSide', () => {
    const noSources = render(<Top story={story({ top: ok({ ...top, sources: [], failedSide: 'sources' }, { days: 30 }) })} headingId="h" />);
    expect(allText(noSources.container)).not.toMatch(/Sources/);
    expect(allText(noSources.container)).toMatch(/Destinations/);
    noSources.unmount();
    const noDest = render(<Top story={story({ top: ok({ ...top, destinations: [], failedSide: 'destinations' }, { days: 30 }) })} headingId="h" />);
    expect(allText(noDest.container)).toMatch(/Sources/);
    expect(allText(noDest.container)).not.toMatch(/Destinations/);
  });

  it('shows at most 5 rows per side', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ id: `in_${i}`, bytes: 100 - i }));
    const { container } = render(<Top story={story({ top: ok({ ...top, sources: many }, { days: 30 }) })} headingId="h" />);
    expect(allText(container)).toContain('in_4');
    expect(allText(container)).not.toContain('in_5');
  });

  it('omits the lists when top failed', () => {
    const { container } = render(<Top story={story({ top: fail('deadline') })} headingId="h" />);
    expect(container.querySelectorAll('li')).toHaveLength(0);
  });
});

describe('Hoofprint', () => {
  it('shows all four counts', () => {
    const { container } = render(<Hoofprint story={story()} headingId="h" />);
    const t = allText(container);
    for (const label of ['Stream worker groups', 'Edge fleets', 'Stream workers', 'Edge nodes']) expect(t).toContain(label);
  });

  it('› a failed stat is omitted, not 0', () => {
    const { container } = render(<Hoofprint story={story({ edgeNodes: fail('403') })} headingId="h" />);
    expect(allText(container)).not.toMatch(/Edge nodes/);
  });

  it.each(['streamGroups', 'edgeFleets', 'streamWorkers', 'edgeNodes'] as const)('omits %s when it failed', (k) => {
    const labels = { streamGroups: 'Stream worker groups', edgeFleets: 'Edge fleets', streamWorkers: 'Stream workers', edgeNodes: 'Edge nodes' };
    const { container } = render(<Hoofprint story={story({ [k]: fail('403') })} headingId="h" />);
    const stats = [...container.querySelectorAll('.s-stat-l')].map((n) => n.textContent);
    expect(stats).not.toContain(labels[k]);
    expect(stats).toHaveLength(3);
  });

  it('draws the hoof trail behind, hidden from assistive tech', () => {
    const { container } = render(<Hoofprint story={story()} headingId="h" />);
    expect(container.querySelector('.backdrop')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelectorAll('.bd-hoof').length).toBeGreaterThan(0);
  });
});

describe('every slide carries its heading id', () => {
  it.each([Cover, Ingested, Reduced, Top, Hoofprint])('%o', (C) => {
    const { container } = render(<C story={story()} headingId="slide-x-title" />);
    expect(container.querySelector('#slide-x-title')?.tagName).toMatch(/^H[12]$/);
  });
});

describe('backdrops', () => {
  it('graphs and bars draw nothing with fewer than 3 points', () => {
    for (const n of [0, 1, 2]) {
      const v = Array.from({ length: n }, (_, i) => i + 1);
      expect(render(<GrowthGraph values={v} />).container.innerHTML).toBe('');
      expect(render(<SavedGraph inValues={v} outValues={v} />).container.innerHTML).toBe('');
      expect(render(<RankBars values={v} />).container.innerHTML).toBe('');
      cleanup();
    }
  });

  it('graphs and bars draw with 3 points, hidden from assistive tech', () => {
    const v = [1, 2, 3];
    for (const el of [<GrowthGraph key="g" values={v} />, <SavedGraph key="s" inValues={v} outValues={[1, 1, 1]} />, <RankBars key="r" values={v} />]) {
      const { container } = render(el);
      const root = container.firstElementChild;
      expect(root?.getAttribute('aria-hidden')).toBe('true');
      cleanup();
    }
  });

  it('Ingested hides its graph with fewer than 3 weeks', () => {
    const short = { ...usage, weeks: usage.weeks.slice(0, 2) };
    const { container } = render(<Ingested story={story({ usage: ok(short, { days: 14 }) })} headingId="h" />);
    expect(container.querySelector('.backdrop')).toBeNull();
  });

  it('Reduced hides its graph with fewer than 3 weeks', () => {
    const short = { ...usage, weeks: usage.weeks.slice(0, 2) };
    const { container } = render(<Reduced story={story({ usage: ok(short, { days: 14 }) })} headingId="h" />);
    expect(container.querySelector('.backdrop')).toBeNull();
  });

  it('Top bars come from the shown side and hide with fewer than 3 rows', () => {
    const two = top.sources.slice(0, 2);
    const { container } = render(<Top story={story({ top: ok({ ...top, sources: two, destinations: two }, { days: 30 }) })} headingId="h" />);
    expect(container.querySelector('.backdrop')).toBeNull();
    cleanup();
    const fromDest = render(<Top story={story({ top: ok({ ...top, sources: [], failedSide: 'sources' }, { days: 30 }) })} headingId="h" />);
    expect(fromDest.container.querySelectorAll('.bd-bar')).toHaveLength(top.destinations.length);
  });
});

describe('big numbers', () => {
  it('Reduced and Hoofprint numbers carry the slide gradient', () => {
    const r = render(<Reduced story={story()} headingId="h" />);
    expect(r.container.querySelector('.m-scr.m-scr-g .m-grad')).not.toBeNull();
    r.unmount();
    const h = render(<Hoofprint story={story()} headingId="h" />);
    expect(h.container.querySelectorAll('.s-stat-n .m-scr-g')).toHaveLength(4);
  });

  /** `--name: value;` pairs from tokens.css, with `var(--x)` references resolved. */
  const tokens = (() => {
    const raw = new Map<string, string>();
    for (const m of readFileSync('src/styles/tokens.css', 'utf8').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) raw.set(m[1], m[2].trim());
    const resolve = (v: string, d = 0): string =>
      d > 8 ? v : v.replace(/var\((--[\w-]+)\)/g, (_, n: string) => resolve(raw.get(n) ?? `var(${n})`, d + 1));
    return (k: string) => resolve(raw.get(k) ?? '');
  })();

  it('the hero number is hidden before the slide builds and fades in at its digits\' lead', () => {
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    expect(css).toMatch(/\[data-motion\]:not\(\[data-motion="reduced"\]\) \[data-slide\]:not\(\.in\) \.s-big \{\s*opacity: 0;/);
    expect(css).toMatch(/\[data-slide\]\.in \.s-big \{ transition: opacity var\(--dur-block\) var\(--ease-out\) var\(--lead-digit\); \}/);
    expect(css).toMatch(/\[data-motion="reduced"\] :is\([^)]*\.s-big[^)]*\) \{ transition: none !important; \}/);
    // Every hero number sits in a step, so --lead-digit includes its step's wait.
    for (const C of [Ingested, Reduced]) {
      const { container, unmount } = render(<C story={story()} headingId="h" />);
      expect(container.querySelector('.s-big')?.classList.contains('s-step')).toBe(true);
      unmount();
    }
  });

  it('every gradient a slide gives its numbers is a text gradient that passes 3:1 at L=0.03', () => {
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    const used = [...css.matchAll(/--grad:\s*var\((--[\w-]+)\)/g)].map((m) => m[1]);
    expect(new Set(used)).toEqual(new Set(['--grad-year-text', '--grad-teal-text', '--grad-violet-text', '--grad-cyan-text']));
    for (const k of used) {
      const stops = tokens(k).match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) ?? [];
      expect(stops.length, k).toBeGreaterThan(1);
      for (const hex of stops) expect(contrastOnLuminance(hex, TEXT_ZONE_CEILING), `${k} ${hex}`).toBeGreaterThanOrEqual(AA_LARGE);
    }
  });
});
