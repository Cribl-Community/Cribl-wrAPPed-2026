// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockStats } from '../../data/dev/mockStats';
import { fail, ok } from '../../data/types';
import { callouts } from '../../rules/callouts';
import type { CalloutId } from '../../rules/callouts';
import { CALLOUT_NAMES, ianLabel } from '../../art/costume';
import { IAN_ART, ianArtInline } from '../../art/ianArt';
import { ARCHETYPE_PALETTE, CALLOUT_ROTATION, slidePalette } from '../../bg/palette';
import { RUNGS } from '../../rules/archetype';
import type { ArchetypeResult } from '../../rules/archetype';
import type { ExploreItem } from '../../rules/explore';
import type { WrappedStats } from '../../data/types';
import { DAY, YEAR_START } from '../../config';
import { buildStory } from '../model';
import { AA_LARGE, contrastOnLuminance, TEXT_ZONE_CEILING } from '../motion/contrast';
import type { Story } from '../model';
import GrowthGraph from '../backdrops/GrowthGraph';
import RankBars from '../backdrops/RankBars';
import SavedGraph from '../backdrops/SavedGraph';
import Trail from '../Trail';
import Ai from './Ai';
import Built from './Built';
import Callout from './Callout';
import Cover from './Cover';
import Drumroll, { DRUMROLL_HEADING_ID } from './Drumroll';
import Explore from './Explore';
import { exploreWindow } from './window';
import Hoofprint from './Hoofprint';
import Ingested from './Ingested';
import Products from './Products';
import Recap from './Recap';
import { nextStopText, recapBuildEnd, youWere } from './recapText';
import Reduced from './Reduced';
import Search from './Search';
import Top from './Top';
import { LOGO_FILES } from '../../art/logos';

vi.mock('../../art/ianArt', async (orig) => ({
  ...(await orig<typeof import('../../art/ianArt')>()),
  ianArtInline: vi.fn(async () => 'data:image/webp;base64,AAAA'),
}));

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

/** `--name: value;` pairs from tokens.css, with `var(--x)` references resolved. */
const tokens = (() => {
  const raw = new Map<string, string>();
  for (const m of readFileSync('src/styles/tokens.css', 'utf8').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) raw.set(m[1], m[2].trim());
  const resolve = (v: string, d = 0): string =>
    d > 8 ? v : v.replace(/var\((--[\w-]+)\)/g, (_, n: string) => resolve(raw.get(n) ?? `var(${n})`, d + 1));
  return (k: string) => resolve(raw.get(k) ?? '');
})();

describe('Cover', () => {
  it('names the workspace on a Cloud URL', () => {
    const { getByRole } = render(
      <Cover story={story()} headingId="h" apiUrl="https://main-acme1234.cribl.cloud/api/v1" />,
    );
    expect(getByRole('heading', { level: 1 }).getAttribute('aria-label')).toBe('Your 2026 in the main workspace');
  });

  it('leaves out the workspace line when there is no workspace', () => {
    const { container, getByRole } = render(<Cover story={story()} headingId="h" apiUrl="https://localhost:9000/api/v1" />);
    expect(getByRole('heading', { level: 1 }).getAttribute('aria-label')).toBe('Your 2026');
    expect(allText(container)).not.toMatch(/workspace/);
  });

  it('shows plain Ian with his label, beside the copy', () => {
    const { container, getByRole } = render(<Cover story={story()} headingId="h" apiUrl="https://localhost:9000/api/v1" />);
    const ian = getByRole('img', { name: 'Ian the goat' });
    expect(ian.getAttribute('data-costume')).toBe('plain');
    // Ian is foreground art in his own zone, never inside the text column.
    expect(container.querySelector('.s-inner')?.contains(ian)).toBe(false);
    expect(container.querySelector('.s')?.classList.contains('s-ian')).toBe(true);
    // Screen readers hear the heading first: Ian comes after the copy.
    const spot = container.querySelector('.ian-spot')!;
    expect(container.querySelector('.s-inner')!.compareDocumentPosition(spot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('slide headings', () => {
  it('the heading reset can never out-specify a slide heading class (it is wrapped in :where)', () => {
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    const resets = [...css.matchAll(/^([^{}\n]*:is\(h1, h2, h3\)[^{]*)\{/gm)].map((m) => m[1].trim());
    expect(resets.length).toBeGreaterThan(0);
    for (const sel of resets) expect(sel, sel).toMatch(/^:where\([^)]*\) :is\(h1, h2, h3\)$/);
    // The placeholder heading style in base.css only reaches bare placeholder headings.
    const base = readFileSync('src/styles/base.css', 'utf8');
    expect(base).not.toMatch(/\.slide h[12]\b/);
    expect(base).toMatch(/\.slide > h1, \.slide > h2 \{/);
  });
});

describe('Ian zone (ruling R30: art never overlaps text)', () => {
  const slidesCss = readFileSync('src/story/slides/slides.css', 'utf8');
  const ianCss = readFileSync('src/art/ian.css', 'utf8');
  const rule = (css: string, sel: string) => {
    const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\n)${esc} \\{([^}]*)\\}`).exec(css)?.[1] ?? '';
  };

  it('the content pads clear of Ian: his column is the zone width plus its edge and gap', () => {
    expect(rule(slidesCss, '.s.s-ian')).toMatch(/padding-right: calc\(var\(--ian-right\) \+ var\(--ian-w\) \+ var\(--ian-gap\)\);/);
    const spot = rule(ianCss, '.ian-spot');
    expect(spot).toMatch(/right: var\(--ian-right\);/);
    expect(spot).toMatch(/width: var\(--ian-w\);/);
  });

  it('the cover year never exceeds its column: the column is a size container and the year caps at a cqi term', () => {
    expect(rule(slidesCss, '.s-cover .s-inner')).toMatch(/container-type: inline-size;/);
    // "2026" in Wix Madefor Display 800 at -0.05em runs about 2.45em wide, so 40cqi (2.45 x 40 < 100) fits.
    expect(rule(slidesCss, '.s-cover-year')).toMatch(/font-size: min\(clamp\(104px, min\(26vw, 40vh\), 380px\), (\d+)cqi\);/);
    const cqi = Number(/, (\d+)cqi\)/.exec(rule(slidesCss, '.s-cover-year'))![1]);
    expect((2.45 * cqi) / 100).toBeLessThanOrEqual(1);
  });

  it('the zone is vw and vh with px caps, and Ian stays clear of the dots and the controls', () => {
    expect(tokens('--ian-w')).toMatch(/^clamp\(\d+px, min\(\d+vw, \d+vh\), \d+px\)$/);
    const [, minPx, vw, vh, maxPx] = /clamp\((\d+)px, min\((\d+)vw, (\d+)vh\), (\d+)px\)/.exec(tokens('--ian-w'))!.map(Number);
    const right = Number(/(\d+)px/.exec(tokens('--ian-right'))?.[1]);
    // The dots sit 20 px from the right edge and are 10 px wide (13 px when current).
    expect(right).toBeGreaterThanOrEqual(48);
    for (const [w, h] of [[1280, 720], [1440, 900], [1920, 1080], [2560, 1080]]) {
      const ianW = Math.min(maxPx, Math.max(minPx, Math.min((vw * w) / 100, (vh * h) / 100)));
      // Ian is 4:5 and centered; his bottom stays above the controls (20 px + 40 px tall, plus air).
      const bottomGap = (h - ianW * 1.25) / 2;
      expect(bottomGap, `${w}×${h}`).toBeGreaterThan(100);
    }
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
  it.each([Cover, Ingested, Reduced, Top, Hoofprint, Built, Search, Ai, Products, Recap])('%o', (C) => {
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
    expect(new Set(used)).toEqual(new Set(['--grad-year-text', '--grad-teal-text', '--grad-violet-text', '--grad-cyan-text', '--grad-lime-text', '--grad-kumquat-text']));
    for (const k of used) {
      const stops = tokens(k).match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) ?? [];
      expect(stops.length, k).toBeGreaterThan(1);
      for (const hex of stops) expect(contrastOnLuminance(hex, TEXT_ZONE_CEILING), `${k} ${hex}`).toBeGreaterThanOrEqual(AA_LARGE);
    }
  });
});

/** The labels of the stats a slide shows, in order. */
const statLabels = (el: HTMLElement) => [...el.querySelectorAll('.s-stat-l')].map((n) => n.textContent);
/** Each stat's sub-label, keyed by its label. */
const subOf = (el: HTMLElement, label: string) =>
  [...el.querySelectorAll('.s-stat')].find((n) => n.querySelector('.s-stat-l')?.textContent === label)?.querySelector('.s-stat-sub')?.textContent;

const BUILT: [keyof WrappedStats, string][] = [
  ['activeSources', 'Sources'], ['activeDestinations', 'Destinations'], ['pipelines', 'Pipelines'], ['routes', 'Routes'],
  ['collectors', 'Collectors'], ['packs', 'Packs'], ['lookups', 'Lookup files'], ['commits', 'Commits'],
];
const SEARCH: [keyof WrappedStats, string][] = [
  ['searchesRun', 'Searches run'], ['engines', 'Lakehouse engines'], ['dashboards', 'Dashboards'], ['alerts', 'Alerts'],
  ['notebooks', 'Notebooks'], ['savedSearches', 'Saved searches'], ['searchDatasets', 'Search datasets'], ['lakeDatasets', 'Lake datasets'],
];

describe('Built', () => {
  it('shows every stat in the spec order, with its sub-label', () => {
    const { container } = render(<Built story={story()} headingId="h" />);
    expect(statLabels(container)).toEqual(BUILT.map(([, l]) => l));
    expect(subOf(container, 'Sources')).toBe('Ingesting within the last 30 days');
    expect(subOf(container, 'Destinations')).toBe('Receiving within the last 30 days');
    expect(subOf(container, 'Commits')).toBe('All time');
    expect(subOf(container, 'Pipelines')).toBeUndefined();
  });

  it.each(BUILT)('a failed %s is omitted, not 0', (k, label) => {
    const { container } = render(<Built story={story({ [k]: fail('403') })} headingId="h" />);
    expect(statLabels(container)).not.toContain(label);
    expect(statLabels(container)).toHaveLength(BUILT.length - 1);
  });

  it('labels a short window with its real coverage', () => {
    const { container } = render(<Built story={story({ activeSources: ok(3, { days: 12 }), activeDestinations: ok(2, { days: 0 }) })} headingId="h" />);
    expect(subOf(container, 'Sources')).toBe('Ingesting within the last 12 days');
    expect(subOf(container, 'Destinations')).toBe('Receiving within the last 24 hours');
  });

  it('› Packs sub-label lists only non-zero sources, with counts', () => {
    const packs = (d: number, f: number, b: number, p: number) =>
      ok({ total: d + f + b + p, bySource: { dispensary: d, file: f, built: b, preinstalled: p } });
    const sub = (d: number, f: number, b: number, p: number) => {
      const { container, unmount } = render(<Built story={story({ packs: packs(d, f, b, p) })} headingId="h" />);
      const out = subOf(container, 'Packs');
      unmount();
      return out;
    };
    expect(sub(6, 2, 3, 3)).toBe('6 from Dispensary, 2 Uploaded, 3 Built, 3 Preinstalled');
    expect(sub(4, 0, 0, 1)).toBe('4 from Dispensary, 1 Preinstalled');
    expect(sub(0, 2, 0, 0)).toBe('2 Uploaded');
    expect(sub(0, 0, 0, 0)).toBeUndefined();
  });

  it('draws no stat icons (owner, 2026-12-06), and the gears hidden behind', () => {
    const { container } = render(<Built story={story()} headingId="h" />);
    expect(container.querySelectorAll('.s-stat svg')).toHaveLength(0);
    const bd = container.querySelector('.backdrop');
    expect(bd?.getAttribute('aria-hidden')).toBe('true');
    expect(bd?.classList.contains('loop')).toBe(true);
    expect(container.querySelectorAll('.bd-gear')).toHaveLength(4);
  });
});

describe('Search & Lake', () => {
  it('shows every stat in the spec order, with its sub-label', () => {
    const { container } = render(<Search story={story()} headingId="h" />);
    expect(statLabels(container)).toEqual(SEARCH.map(([, l]) => l));
    expect(subOf(container, 'Searches run')).toBe('By people, within the last 30 days');
    expect(subOf(container, 'Alerts')).toBe('Saved searches that notify someone');
    expect(subOf(container, 'Saved searches')).toBe("Not counting Cribl's examples");
    expect(subOf(container, 'Search datasets')).toBe('Not counting built-ins');
    expect(subOf(container, 'Lake datasets')).toBe('Not counting built-ins');
  });

  it.each(SEARCH)('a failed %s is omitted, not 0', (k, label) => {
    const { container } = render(<Search story={story({ [k]: fail('403') })} headingId="h" />);
    expect(statLabels(container)).not.toContain(label);
    expect(statLabels(container)).toHaveLength(SEARCH.length - 1);
  });

  it('labels a short search window with its real coverage', () => {
    const { container } = render(<Search story={story({ searchesRun: ok(6, { days: 12 }) })} headingId="h" />);
    expect(subOf(container, 'Searches run')).toBe('By people, within the last 12 days');
  });

  it('draws no stat icons, and the magnifier hidden behind', () => {
    const { container } = render(<Search story={story()} headingId="h" />);
    expect(container.querySelectorAll('.s-stat svg')).toHaveLength(0);
    expect(container.querySelector('.backdrop')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('.bd-mag')).not.toBeNull();
  });
});

describe('AI assistant', () => {
  const ai = full.aiUse.ok ? full.aiUse.value : undefined;
  if (!ai) throw new Error('mock aiUse');

  it('shows conversations extra-large, the tokens line, then requests and assistants', () => {
    const { container } = render(<Ai story={story()} headingId="h" />);
    expect(screen.getByRole('img', { name: `${ai.conversations} AI conversations` })).not.toBeNull();
    expect(container.querySelector('.s-big')?.classList.contains('s-step')).toBe(true);
    expect(allText(container)).toContain('…and the assistant did 1.3M tokens of work for you');
    expect(statLabels(container)).toEqual(['Requests', 'Assistants used']);
    expect(subOf(container, 'Assistants used')).toBe(ai.assistants.join(', '));
  });

  it('a long assistants list wraps between names, never inside one', () => {
    const names = ['AI chat', 'Pipeline builder', 'Schema recommender', 'Search query helper'];
    const { container } = render(<Ai story={story({ aiUse: ok({ ...ai, assistants: names }, { days: 30 }) })} headingId="h" />);
    expect(subOf(container, 'Assistants used')).toBe('AI\u00a0chat, Pipeline\u00a0builder, Schema\u00a0recommender, Search\u00a0query\u00a0helper');
  });

  it('› AI slide hidden at 0 conversations', () => {
    const shown = story();
    expect(shown.slides.map((x) => x.id)).toContain('ai');
    const zero = story({ aiUse: ok({ ...ai, conversations: 0 }, { days: 30 }) });
    expect(zero.slides.map((x) => x.id)).not.toContain('ai');
    const failed = story({ aiUse: fail('deadline') });
    expect(failed.slides.map((x) => x.id)).not.toContain('ai');
  });

  it('a failed read shows no numbers', () => {
    const { container } = render(<Ai story={story({ aiUse: fail('deadline') })} headingId="h" />);
    expect(allText(container)).not.toMatch(/\d/);
    expect(container.querySelector('.s-stat')).toBeNull();
  });

  it('leaves out the tokens line at 0 tokens and the assistants sub-label with no names', () => {
    const { container } = render(<Ai story={story({ aiUse: ok({ ...ai, tokens: 0, assistants: [] }, { days: 30 }) })} headingId="h" />);
    expect(allText(container)).not.toMatch(/tokens/);
    expect(statLabels(container)).toEqual(['Requests']);
  });

  it('labels a short window', () => {
    const { container } = render(<Ai story={story({ aiUse: ok(ai, { days: 9 }) })} headingId="h" />);
    expect(allText(container)).toContain('last 9 days');
  });

  it('draws the robot, hidden', () => {
    const { container } = render(<Ai story={story()} headingId="h" />);
    expect(container.querySelector('.backdrop')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('.bd-robot')).not.toBeNull();
  });
});

describe('Products in use', () => {
  const logos = (el: HTMLElement) => [...el.querySelectorAll<HTMLImageElement>('.logo img')];

  it('› Products N of 8 counts only used', () => {
    // Full mock: Stream, Edge, Search, Lake, Insights, Stream AI, Guard used; Detect known off.
    const { container } = render(<Products story={story()} headingId="h" />);
    expect(allText(container)).toContain('7 of 8 Cribl products are working for you');
    cleanup();
    const fewer = render(<Products story={story({ guard: ok(false), insights: ok(false) })} headingId="h" />);
    expect(allText(fewer.container)).toContain('5 of 8 Cribl products are working for you');
  });

  it('shows used products first and bright, unused dim', () => {
    const { container } = render(<Products story={story()} headingId="h" />);
    const items = [...container.querySelectorAll('.logo')];
    expect(items).toHaveLength(8);
    const off = items.map((n) => n.classList.contains('off'));
    expect(off).toEqual([false, false, false, false, false, false, false, true]);
    expect(logos(container).at(-1)?.alt).toBe('Cribl Detect');
    expect(container.querySelector('.logo.off .sr-only')?.textContent).toBe(', not in use');
    expect(container.querySelector('.logo:not(.off) .sr-only')?.textContent).toBe(', in use');
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    expect(css).toMatch(/\.logo\.off \{[^}]*opacity: 0\.22;[^}]*filter: grayscale\(1\);/);
  });

  it('› a failed product is still shown, dimmed and not confirmed', () => {
    const { container } = render(<Products story={story({ guard: fail('403') })} headingId="h" />);
    expect(container.querySelectorAll('.logo')).toHaveLength(8);
    const guard = logos(container).find((i) => i.alt === 'Cribl Guard')?.closest('.logo');
    expect(guard?.classList.contains('off')).toBe(true);
    expect(guard?.querySelector('.sr-only')?.textContent).toBe(', not confirmed');
    // Still counted against all 8: the read failed, it was not "not used".
    expect(allText(container)).toContain('6 of 8 Cribl products are working for you');
  });

  it('loads each logo as an image with the product name as alt; Insights and Guard name themselves once', () => {
    const { container } = render(<Products story={story()} headingId="h" />);
    const alts = logos(container).map((i) => i.alt).sort();
    expect(alts).toEqual(['Cribl Edge', 'Cribl Detect', 'Cribl Guard', 'Cribl Insights', 'Cribl Lake', 'Cribl Search', 'Cribl Stream', 'Cribl Stream AI'].sort());
    for (const i of logos(container)) expect(i.getAttribute('src')).toBeTruthy();
    expect(container.querySelector('svg:not([aria-hidden])')).toBeNull();
    const names = [...container.querySelectorAll('.logo-name')];
    expect(names.map((n) => n.textContent)).toEqual(expect.arrayContaining(['Cribl Insights', 'Cribl Guard']));
    for (const n of names) expect(n.getAttribute('aria-hidden')).toBe('true');
  });

  it('› logo files are byte-identical to the official originals', () => {
    expect(Object.keys(LOGO_FILES)).toHaveLength(8);
    for (const [file, original] of Object.entries(LOGO_FILES)) {
      const copy = readFileSync(`src/assets/logos/${file}`);
      expect(copy.equals(readFileSync(original)), file).toBe(true);
    }
  });
});

describe('nudges', () => {
  const zeroPacks = ok({ total: 0, bySource: { dispensary: 0, file: 0, built: 0, preinstalled: 0 } });

  it('› nudge renders on its slide with link', () => {
    const s = story({ packs: zeroPacks, hoarder: ok(false) });
    expect(s.nudges.map((n) => n.id)).toEqual(expect.arrayContaining(['packrat', 'hoarder']));
    const { container } = render(<Built story={s} headingId="h" />);
    const links = [...container.querySelectorAll<HTMLAnchorElement>('.nudge a')];
    const text = (a: HTMLAnchorElement) => a.querySelector('.nudge-text')?.textContent;
    expect(links.map(text)).toEqual(expect.arrayContaining(['No packs yet? Browse the Packs Dispensary']));
    const pack = links.find((a) => text(a) === 'No packs yet? Browse the Packs Dispensary');
    expect(pack?.getAttribute('href')).toBe('https://marketplace.cribl.io/');
    for (const a of links) {
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toBe('noopener');
    }
    cleanup();
    // Only on its own slide.
    const other = render(<Search story={s} headingId="h" />);
    expect(other.container.querySelector('.nudge')).toBeNull();
  });

  it('shows UI Nerd on Search and Bot Buddy on Products', () => {
    const ai = full.aiUse.ok ? full.aiUse.value : undefined;
    if (!ai) throw new Error('mock aiUse');
    const s = story({ dashboards: ok(0), aiUse: ok({ ...ai, conversations: 0 }, { days: 30 }) });
    const search = render(<Search story={s} headingId="h" />);
    expect(search.container.querySelector('.nudge a .nudge-text')?.textContent).toBe('Turn a favorite search into a dashboard');
    cleanup();
    const products = render(<Products story={s} headingId="h" />);
    expect(products.container.querySelector('.nudge a .nudge-text')?.textContent).toBe('Your AI assistant is on. Say hi to it');
  });

  it('no nudge when nothing calls for one', () => {
    const { container } = render(<Built story={story()} headingId="h" />);
    expect(container.querySelector('.nudge')).toBeNull();
  });

  it('nudges are Kumquat text, never red, and pass 4.5:1 at L=0.03', () => {
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    const rule = /\.nudge a \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/color: var\(--c-kumquat-text\);/);
    expect(css).not.toMatch(/\.nudge[^{]*\{[^}]*(red|#f00|#ff0000)/i);
    expect(contrastOnLuminance(tokens('--c-kumquat-text'), TEXT_ZONE_CEILING)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('stat icons (removed, owner 2026-12-06)', () => {
  it('no stat slide draws an icon beside its numbers', () => {
    for (const C of [Hoofprint, Built, Search, Ai]) {
      const { container, unmount } = render(<C story={story()} headingId="h" />);
      expect(container.querySelectorAll('.s-stat svg, .s-icon')).toHaveLength(0);
      unmount();
    }
  });
});

describe('illustrative backdrops (owner, 2026-12-06: the prototype\'s size, low on the right)', () => {
  const slidesCss = readFileSync('src/story/slides/slides.css', 'utf8');
  const bdCss = readFileSync('src/story/backdrops/backdrops.css', 'utf8');
  /** The declarations of the rule whose selector is exactly `sel`. */
  const rule = (css: string, sel: string) => {
    const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\n)${esc} \\{([^}]*)\\}`).exec(css)?.[1] ?? '';
  };

  it('each sits at the prototype\'s size, not squeezed into a strip', () => {
    expect(rule(bdCss, '.bd-gears')).toMatch(/height: 60%; width: 44%;/);
    expect(rule(bdCss, '.backdrop-mag')).toMatch(/height: 46%;/);
    expect(rule(bdCss, '.backdrop-robot')).toMatch(/width: 46%; height: 62%;/);
    // The rocket is a little smaller than the prototype's (40% × 70%) so the two-column list keeps clear of it.
    expect(rule(bdCss, '.backdrop-rocket')).toMatch(/width: 34%; height: 66%;/);
    expect(bdCss).not.toMatch(/art-band/);
    expect(slidesCss).not.toMatch(/art-band|\.s-art/);
  });

  it('the right-hand art stays clear of the page dots', () => {
    // The dots sit 20 px from the right edge and are 10 px wide (13 px when current).
    expect(Number(/^(\d+)px$/.exec(tokens('--art-right'))?.[1])).toBeGreaterThanOrEqual(48);
    expect(rule(bdCss, '.bd-gears')).toMatch(/right: var\(--art-right\);/);
    expect(rule(bdCss, '.backdrop-robot')).toMatch(/inset: auto var\(--art-right\) 0 auto;/);
    expect(rule(bdCss, '.backdrop-rocket')).toMatch(/inset: auto var\(--art-right\) 0 auto;/);
  });

  it('the assistant names wrap in a narrow, balanced column, clear of the robot', () => {
    expect(rule(slidesCss, '.s-stats-two .s-stat .s-stat-sub')).toMatch(/max-width: 26ch;[^}]*text-wrap: balance;/);
  });

  it('copy over the art carries a dark halo; gradient numbers a glyph-shaped shadow', () => {
    expect(slidesCss).toMatch(/\.s:has\(> \.backdrop\) :is\([^)]*\.s-stat-l[^)]*\.s-stat-sub[^)]*\) \{\s*text-shadow:/);
    expect(rule(slidesCss, '.s:has(> .backdrop) .s-stat-n')).toMatch(/filter: var\(--glyph-shadow\);/);
    for (const C of [Built, Search, Ai, ExploreAll]) {
      const { container, unmount } = render(<C story={story()} headingId="h" />);
      expect(container.querySelector('.s > .backdrop')).not.toBeNull();
      unmount();
    }
  });

  it('the magnifier is the prototype\'s: a 1000 × 320 view box that slices to fill its box', () => {
    const { container } = render(<Search story={story()} headingId="h" />);
    const svg = container.querySelector('.bd-mag');
    expect(svg?.getAttribute('preserveAspectRatio')).toBe('xMidYMax slice');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 1000 320');
  });

  it('the magnifier zoom has one source: the lens transform and the keyframes read the same value', () => {
    const { container } = render(<Search story={story()} headingId="h" />);
    const zoom = (container.querySelector('.bd-mag') as SVGElement | null)?.style.getPropertyValue('--mag-zoom');
    expect(zoom).toBeTruthy();
    expect(container.querySelector('.bd-mag [transform*="scale"]')?.getAttribute('transform')).toContain(`scale(${zoom})`);
    expect(bdCss).not.toMatch(/1\.6/);
    expect(bdCss).toMatch(/@keyframes bd-mag-x-counter \{[^@]*var\(--mag-zoom\)/);
  });
});

describe('Products line', () => {
  it('highlights only N, even at 8 of 8', () => {
    const all = story({ detect: ok(true) });
    const { container } = render(<Products story={all} headingId="h" />);
    expect(allText(container)).toContain('8 of 8 Cribl products are working for you');
    expect([...container.querySelectorAll('.s-products-n .m-hl')].map((n) => n.textContent)).toEqual(['8']);
  });

  it('has no inner scroller to overflow', () => {
    const { container } = render(<Products story={story()} headingId="h" />);
    expect(container.querySelector('.s-scroll')).toBeNull();
  });
});

describe('Callout pages', () => {
  /** The titan mock earns all twelve callouts. */
  const all = (() => {
    const s = buildStory(mockStats('titan'));
    if (s.kind !== 'story') throw new Error('expected a story');
    return s;
  })();
  const ids = Object.keys(CALLOUT_NAMES) as CalloutId[];

  it.each(ids)('%s: the name, the line and Ian in that costume', (id) => {
    const c = all.callouts.find((x) => x.id === id)!;
    const { container } = render(<Callout story={all} headingId="slide-x-title" callout={c} />);
    const view = within(container);
    const h = view.getByRole('heading', { level: 2 });
    expect(h.id).toBe('slide-x-title');
    expect(h.getAttribute('aria-label')).toBe(c.name);
    // The huge gradient letters, labelled, hidden under the heading's own label (announced once).
    const chars = h.querySelector('.m-chars')!;
    expect(chars.getAttribute('aria-label')).toBe(c.name);
    expect(chars.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(chars.querySelectorAll('.m-grad').length).toBe([...c.name.replace(/\s+/g, '')].length);
    expect(view.getByRole('img', { name: c.line })).toBeTruthy();
    const ian = view.getByRole('img', { name: `Ian the goat in his ${c.name} costume` });
    expect(ian.getAttribute('data-costume')).toBe(id);
    expect(ian.closest('.ian-spot')).not.toBeNull();
    // Each value once: one exposed label each for the name and the line; the split letters and
    // words are hidden, and the letters' own label sits under the heading's aria-hidden wrapper.
    expect([...container.querySelectorAll('[aria-label]')].filter((e) => e.getAttribute('aria-label') === c.line)).toHaveLength(1);
    const named = [...container.querySelectorAll(`[aria-label="${c.name}"]`)];
    expect(named.filter((e) => !e.closest('[aria-hidden="true"]'))).toEqual([h]);
    expect(allText(container)).toContain(c.line);
    expect(container.querySelector('.s')?.classList.contains('s-ian')).toBe(true);
  });

  it('the name gradient follows the rotating palette, and every palette has a text gradient', () => {
    const slides = all.slides.filter((s) => 'callout' in s);
    slides.forEach((s, n) => {
      if (!('callout' in s)) return;
      const { container, unmount } = render(<Callout story={all} headingId="h" callout={s.callout} />);
      const want = CALLOUT_ROTATION[n % CALLOUT_ROTATION.length];
      expect(container.querySelector('.s-callout')?.classList.contains(`s-callout-${want}`), s.id).toBe(true);
      unmount();
    });
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    for (const p of CALLOUT_ROTATION) {
      expect(css, p).toMatch(new RegExp(`\\.s-callout-${p} \\{ --grad: var\\(--grad-${p}-text\\); \\}`));
      // contrast.test.ts checks every --grad-*-text stop is 3:1 at L=0.03; this one is new.
      const stops = tokens(`--grad-${p}-text`).match(/#[0-9a-f]{6}/gi) ?? [];
      expect(tokens(`--grad-${p}-text`), p).toMatch(/^linear-gradient\(90deg,/);
      expect(stops[0]?.toLowerCase(), p).toBe(stops.at(-1)?.toLowerCase());
      for (const h of stops) expect(contrastOnLuminance(h, TEXT_ZONE_CEILING), `${p} ${h}`).toBeGreaterThanOrEqual(AA_LARGE);
    }
  });

  it('sizes the name by its longest word', () => {
    const c = all.callouts.find((x) => x.id === 'apps')!;
    const { container } = render(<Callout story={all} headingId="h" callout={c} />);
    expect((container.querySelector('.s-callout') as HTMLElement).style.getPropertyValue('--len')).toBe('10');
  });

  it('long names wrap to lines that leave room for the line at the checked sizes', () => {
    // Width per word is the live check's job (real glyph advances); the formula sizes by the longest
    // word. This checks the vertical budget: the name's lines plus a three-line body fit the slide.
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    const m = /font-size: clamp\((\d+)px, min\(calc\(var\(--callout-w\) \/ \(var\(--len, \d+\) \* ([\d.]+)\)\), (\d+)vh\), (\d+)px\);/.exec(css);
    expect(m).not.toBeNull();
    const [minPx, k, vh, maxPx] = [Number(m![1]), Number(m![2]), Number(m![3]), Number(m![4])];
    const [, iMin, iVw, iVh, iMax] = /clamp\((\d+)px, min\((\d+)vw, (\d+)vh\), (\d+)px\)/.exec(tokens('--ian-w'))!.map(Number);
    const px = (t: string) => Number(/(\d+)px/.exec(tokens(t))?.[1]);
    for (const [w, h] of [[1280, 720], [1440, 900], [1920, 1080], [2560, 1080]]) {
      const ianW = Math.min(iMax, Math.max(iMin, Math.min((iVw * w) / 100, (iVh * h) / 100)));
      const col = 0.9 * w - px('--ian-right') - ianW - px('--ian-gap');
      for (const name of Object.values(CALLOUT_NAMES)) {
        const len = Math.max(...name.split(' ').map((x) => x.length));
        const size = Math.min(maxPx, Math.max(minPx, Math.min(col / (len * k), (vh * h) / 100)));
        // Worst case: every word on its own line.
        const lines = name.split(' ').length;
        const used = lines * 0.95 * size + 32 + 3 * 28 * 1.35;
        expect(used, `${name} at ${w}×${h}: ${lines} lines`).toBeLessThanOrEqual(0.9 * h);
      }
    }
  });

  it('a callout missing from the story still gets a callout palette', () => {
    const c = all.callouts[0];
    const { container } = render(<Callout story={{ ...all, slides: [] }} headingId="h" callout={c} />);
    expect(container.querySelector('.s-callout')?.classList.contains(`s-callout-${CALLOUT_ROTATION[0]}`)).toBe(true);
  });

  it('Ian enters from the click (.arriving), so the outgoing and incoming Ian cross-fade with no gap', () => {
    const slidesCss = readFileSync('src/story/slides/slides.css', 'utf8');
    const motion = readFileSync('src/story/motion/motion.css', 'utf8');
    const ian = readFileSync('src/art/ian.css', 'utf8');
    expect(slidesCss).toMatch(/\.s-callout\.s-ian \.ian-spot \{ --ian-at: var\(--ian-xfade-at\); \}/);
    // The entrance reads --ian-at as its delay.
    expect(ian).toMatch(/\[data-slide\]:is\(\.in, \.arriving\):not\(\.out\) \.ian \{ animation: ian-in var\(--dur-ian-in\) var\(--ease-spring\) var\(--ian-at, 0ms\) backwards; \}/);
    const ms = (t: string) => Number(new RegExp(`${t}: (\\d+)ms;`).exec(motion)?.[1]);
    const bez = (name: string, x: number) => {
      const [x1, y1, x2, y2] = new RegExp(`${name}: cubic-bezier\\(([^)]*)\\)`).exec(motion)![1].split(',').map(Number);
      const b = (p: number, q: number, t: number) => 3 * (1 - t) ** 2 * t * p + 3 * (1 - t) * t ** 2 * q + t ** 3;
      let [lo, hi] = [0, 1];
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (b(x1, x2, mid) < x) lo = mid;
        else hi = mid;
      }
      return b(y1, y2, (lo + hi) / 2);
    };
    const exit = ms('--dur-ian-exit');
    const at = ms('--ian-xfade-at');
    const inDur = ms('--dur-ian-in');
    // Both start at the click: Shell sets .out on the leaving slide and .arriving on the target in
    // the same go(), and the entrance runs on .arriving (Shell.test.tsx). The entrance reaches full
    // opacity 40% into ian-in, on --ease-spring. Into any slide with Ian (callout, drumroll, recap:
    // ruling R37) the exit fades on the slow-start --ease-exit; the fast --ease-out is checked too,
    // as the floor.
    expect(ian).toMatch(/40% \{ opacity: 1; \}/);
    expect(ian).toMatch(/\[data-slide\]\.out\[data-next="ian"\] \.ian \{ transition-timing-function: var\(--ease-exit\); \}/);
    expect(slidesCss).toMatch(/\.s-drumroll\.s-ian \.ian-spot, \.s-recap\.s-ian \.ian-spot \{ --ian-at: var\(--ian-xfade-at\); \}/);
    for (const curve of ['--ease-exit', '--ease-out']) {
    const incoming = (t: number) => (t < at ? 0 : Math.min(1, bez('--ease-spring', Math.min(1, (t - at) / (0.4 * inDur)))));
    const outgoing = (t: number) => 1 - bez(curve, Math.min(1, t / exit));
    const firstMs = (f: (t: number) => boolean) => Array.from({ length: 1001 }, (_, t) => t).find(f)!;
    const inAt = firstMs((t) => incoming(t) >= 0.3);
    const outBelow = firstMs((t) => outgoing(t) < 0.3);
    // The incoming Ian is at 0.3 well before the outgoing one drops below it.
    expect(inAt + 40, curve).toBeLessThan(outBelow);
    // At every moment at least one of them is at 0.3 or more (opacity; on-screen position is the scroll's).
    for (let t = 0; t <= 1000; t += 5) expect(Math.max(incoming(t), outgoing(t)), `${curve} ${t} ms`).toBeGreaterThanOrEqual(0.3);
    }
    // The slow exit holds the leaving Ian over 0.3 for 240 ms, while the scroll brings the new one in.
    expect(1 - bez('--ease-exit', 240 / exit)).toBeGreaterThanOrEqual(0.3);
  });

  it('each callout page renders only when its rule fires (buildStory)', () => {
    const W = { days: 30 };
    // A real story with no callouts earned: every callout input at zero.
    const none: Partial<WrappedStats> = {
      packs: ok({ total: 0, bySource: { dispensary: 0, file: 0, built: 0, preinstalled: 0 } }),
      searchesRun: ok(0, W), dashboards: ok(0), notebooks: ok(0), edgeNodes: ok(0), detect: ok(false),
      aiEnabled: ok(false), streamAiGroup: ok(false), lakehouseSearched: ok([], W), activeDestinations: ok(0, W),
      hoarder: ok(false), aiSources: ok([], W), appsOpened: ok([], W),
      aiUse: ok({ conversations: 0, requests: 0, tokens: 0, assistants: [] }, W),
    };
    const pages = (patch: Partial<WrappedStats>) => {
      const s = buildStory({ ...mockStats('full'), ...none, ...patch });
      if (s.kind !== 'story') throw new Error('expected a story');
      return s.slides.filter((x) => x.id.startsWith('callout-')).map((x) => x.id);
    };
    expect(pages({})).toEqual([]);
    const cases: [CalloutId, Partial<WrappedStats>, Partial<WrappedStats>][] = [
      ['packrat', { packs: ok({ total: 10, bySource: { dispensary: 10, file: 0, built: 0, preinstalled: 0 } }) }, { packs: ok({ total: 9, bySource: { dispensary: 9, file: 0, built: 0, preinstalled: 0 } }) }],
      ['inquisitor', { searchesRun: ok(30, W) }, { searchesRun: ok(29, W) }],
      ['uinerd', { dashboards: ok(6) }, { dashboards: ok(5) }],
      ['inspector', { notebooks: ok(5) }, { notebooks: ok(4) }],
      ['edgelord', { edgeNodes: ok(11) }, { edgeNodes: ok(10) }],
      ['bleating', { detect: ok(true) }, { detect: ok(false) }],
      ['speedy', { lakehouseSearched: ok(['d'], W) }, { lakehouseSearched: ok([], W) }],
      ['conductor', { activeDestinations: ok(4, W) }, { activeDestinations: ok(3, W) }],
      ['hoarder', { hoarder: ok(true) }, { hoarder: fail('x') }],
      ['aiagent', { aiSources: ok(['openai:x'], W) }, { aiSources: ok([], W) }],
      ['apps', { appsOpened: ok(['a', 'b', 'c'], W) }, { appsOpened: ok(['a', 'b'], W) }],
      ['botbuddy', { aiUse: ok({ conversations: 5, requests: 0, tokens: 0, assistants: [] }, W) }, { aiUse: ok({ conversations: 4, requests: 0, tokens: 0, assistants: [] }, W) }],
    ];
    expect(cases.map(([id]) => id)).toEqual(ids);
    for (const [id, at, below] of cases) {
      expect(pages(at), id).toEqual([`callout-${id}`]);
      expect(pages(below), id).toEqual([]);
    }
    // All twelve, in the spec table's order.
    expect(callouts(mockStats('titan')).map((c) => c.id)).toEqual(ids);
    expect(all.slides.filter((x) => x.id.startsWith('callout-')).map((x) => x.id)).toEqual(ids.map((i) => `callout-${i}`));
  });
});

/** Every Still to explore item the rules can show, in spec order (built from the real rules' copy). */
const ALL_EXPLORE: ExploreItem[] = [
  { id: 'search', name: 'Cribl Search', line: 'Search your data where it lives, without moving it first.', docs: 'https://docs.cribl.io/search/', learn: 'https://cribl.io/products/search/', windowDays: 12 },
  { id: 'edge', name: 'Cribl Edge', line: 'Collect and shape data right on your hosts, at the edge.', docs: 'https://docs.cribl.io/edge/', learn: 'https://cribl.io/products/edge/' },
  { id: 'lake', name: 'Cribl Lake and Lakehouse engines', line: 'Keep full-fidelity data cheaply, and search it fast with a Lakehouse engine.', docs: 'https://docs.cribl.io/lake/', learn: 'https://cribl.io/products/lake/', windowDays: 30 },
  { id: 'apps', name: 'Cribl Apps', line: 'Add apps built for Cribl, right inside your workspace.', docs: 'https://docs.cribl.io/apps/', learn: 'https://cribl.io/products/apps/', windowDays: 30 },
  { id: 'guard', name: 'Cribl Guard', line: 'Find and mask sensitive data before it lands anywhere.', docs: 'https://docs.cribl.io/stream/guard-function/#guard', learn: 'https://cribl.io/resources/op/cribl-guard/' },
  { id: 'detect', name: 'Cribl Detect', line: 'Turn your data into detections without another tool.', docs: 'https://docs.cribl.io/detect/', learn: 'https://cribl.io/products/detect/' },
  { id: 'streamai', name: 'Cribl Stream AI', line: 'Let AI help build and tune your pipelines.', docs: 'https://docs.cribl.io/stream-ai/', learn: 'https://cribl.io/products/streamai/' },
];

/** Explore with all seven items, shaped like the other slides (for the shared checks). */
function ExploreAll(p: { story: StoryOk; headingId: string }) {
  return <Explore {...p} items={ALL_EXPLORE} />;
}

describe('Still to explore', () => {
  it('shows each item\'s name and line, with a Docs link that opens in a new tab', () => {
    const { container } = render(<ExploreAll story={story()} headingId="h" />);
    const rows = [...container.querySelectorAll('.s-explore-item')];
    expect(rows).toHaveLength(7);
    ALL_EXPLORE.forEach((item, i) => {
      const row = rows[i] as HTMLElement;
      expect(row.querySelector('.s-explore-name')?.textContent).toBe(item.name);
      expect(row.querySelector('.s-explore-line')?.textContent).toContain(item.line);
      const links = row.querySelectorAll('a');
      expect(links).toHaveLength(1); // Docs only (owner, 2026-12-05)
      const a = links[0]!;
      expect(a.getAttribute('href')).toBe(item.docs);
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toBe('noopener');
      expect([...a.querySelectorAll('.sr-only')].at(-1)?.textContent).toBe(' (opens in a new tab)');
      // Seven links all reading "Docs" would be ambiguous: each names its product to screen readers.
      expect(a.textContent).toContain(`${item.name} Docs`);
    });
  });

  it('adds "(last N days)" only when the window is under 30 days', () => {
    expect(exploreWindow(ALL_EXPLORE[0]!)).toBe('(last 12 days)');
    expect(exploreWindow(ALL_EXPLORE[2]!)).toBeUndefined();
    expect(exploreWindow(ALL_EXPLORE[1]!)).toBeUndefined();
    const { container } = render(<ExploreAll story={story()} headingId="h" />);
    const wins = [...container.querySelectorAll('.s-explore-win')].map((n) => n.textContent);
    expect(wins).toEqual([' (last 12 days)']);
    expect(container.querySelectorAll('.s-explore-item')[0]?.querySelector('.s-explore-line')?.textContent)
      .toBe('Search your data where it lives, without moving it first. (last 12 days)');
  });

  it('heads the slide "Still to explore" and draws the rocket, hidden, with every moving part a loop', () => {
    const { container } = render(<ExploreAll story={story()} headingId="h" />);
    expect(container.querySelector('#h')?.textContent).toBe('Still to explore');
    const bd = container.querySelector('.backdrop-rocket');
    expect(bd?.getAttribute('aria-hidden')).toBe('true');
    // The container drifts too (backdrops.css), so it is a loop like the other backdrops.
    expect(bd?.classList.contains('loop')).toBe(true);
    for (const sel of ['.bd-rocket-hover', '.bd-rocket-flame', '.bd-rocket-puff', '.bd-rocket-streak']) {
      const parts = container.querySelectorAll(sel);
      expect(parts.length, sel).toBeGreaterThan(0);
      parts.forEach((n) => expect(n.classList.contains('loop'), sel).toBe(true));
    }
  });

  it('is kumquat, never red, its text passes 4.5:1 at L=0.03, and the art uses tokens only', () => {
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    const bd = readFileSync('src/story/backdrops/backdrops.css', 'utf8');
    const explore = css.slice(css.indexOf('/* ---- Still to explore'), css.indexOf('/* ---- Drumroll'));
    const rocket = bd.slice(bd.indexOf('/* Still to explore'));
    for (const block of [explore, rocket].map((b) => b.replace(/\/\*[\s\S]*?\*\//g, ''))) {
      expect(block).not.toMatch(/\bred\b|#f00\b|#ff0000/i);
      expect(block).not.toMatch(/#[0-9a-f]{3,6}\b/i);
    }
    expect(readFileSync('src/story/backdrops/Rocket.tsx', 'utf8')).not.toMatch(/#[0-9a-f]{3,6}\b/i);
    for (const t of ['--c-sea-smoke', '--text-soft', '--text-strong', '--c-kumquat-text']) {
      expect(contrastOnLuminance(tokens(t), TEXT_ZONE_CEILING), t).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('seven items fit at 1280×720 in two columns', () => {
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    expect(css).toMatch(/\.s-explore-list \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
    // Content height at 1280×720: 720 − 2 × 6vh padding (short screens) = 634 px. Eyebrow about 34,
    // hero 0.95 × 8vh (55) + 17, then four rows of name, two lines and padding (about 82) with gaps.
    const h = 720;
    const content = h - 2 * 0.06 * h;
    const rows = 4 * (22 + 3 + 2 * 18 + 2 * 10 + 2) + 3 * 10;
    expect(34 + 0.95 * 0.08 * h + 17 + rows).toBeLessThan(content);
  });
});

describe('Drumroll', () => {
  it('› drumroll contains no archetype name', () => {
    for (const r of RUNGS) {
      const { container, unmount } = render(<Drumroll archetype={r.id} />);
      const text = allText(container);
      expect(text, r.name).not.toContain(r.name);
      expect(text, r.id).not.toContain(ianLabel(r.id));
      expect(text).not.toMatch(/costume|level/i);
      // The user's own archetype, as an outline: no image, so no costume color can show.
      expect(container.querySelector('[data-costume]')?.getAttribute('data-costume')).toBe(r.id);
      expect(container.querySelector('.ian-mono')).not.toBeNull();
      expect(container.querySelector('.ian-mono img:not(.ian-sil-img)')).toBeNull();
      unmount();
    }
  });

  it('takes only the archetype, never its name or color', () => {
    const ok = <Drumroll archetype="titan" />;
    expect(ok).toBeTruthy();
    // @ts-expect-error The drumroll takes only the archetype id (spec: it gives nothing away).
    const bad = <Drumroll story={story()} />;
    expect(bad).toBeTruthy();
  });

  it('shows the outline once the mask loads, or the blacked-out image if it cannot', async () => {
    const { container, unmount } = render(<Drumroll archetype="titan" />);
    expect(container.querySelector('.ian-sil')?.getAttribute('data-ready')).toBe('false');
    await waitFor(() => expect(container.querySelector('.ian-sil')?.getAttribute('data-ready')).toBe('true'));
    expect(container.querySelector('.ian-sil')?.getAttribute('style')).toContain('data:image/webp;base64,AAAA');
    unmount();
    vi.mocked(ianArtInline).mockRejectedValueOnce(new Error('nope'));
    const r = render(<Drumroll archetype="titan" />);
    await waitFor(() => expect(r.container.querySelector('img.ian-sil-img')?.getAttribute('src')).toBe(IAN_ART.titan));
  });

  it('carries the heading id Shell labels the section with', () => {
    const shell = readFileSync('src/story/Shell.tsx', 'utf8');
    expect(shell).toContain('const headingId = `slide-${s.id}-title`;');
    expect(DRUMROLL_HEADING_ID).toBe(`slide-${'drumroll'}-title`);
    const { container } = render(<Drumroll archetype="datasleuth" />);
    expect(container.querySelector(`#${DRUMROLL_HEADING_ID}`)?.tagName).toBe('H2');
  });

  it('says the spec\'s lines in order, each once, with the dots hidden and looping', () => {
    const { container } = render(<Drumroll archetype="datasleuth" />);
    expect(screen.getByRole('heading', { level: 2 }).getAttribute('aria-label')).toBe('Who were you this year?');
    const ps = [...container.querySelectorAll('.s-inner > p')];
    expect(ps[0]?.textContent).toBe('One more thing…');
    expect(ps[1]?.querySelector('[aria-label]')?.getAttribute('aria-label')).toBe('We added it all up. Your Cribl type is ready.');
    expect(ps[2]?.textContent?.replace(/\.\.\.$/, '')).toBe('Drumroll, please…');
    const dots = container.querySelector('.s-drumroll-dots');
    expect(dots?.getAttribute('aria-hidden')).toBe('true');
    dots?.querySelectorAll('i').forEach((i) => expect(i.classList.contains('loop')).toBe(true));
  });

  it('keeps the fixed violet palette whatever the archetype', () => {
    for (const kind of ['full', 'titan', 'sparse'] as const) {
      const s = buildStory(mockStats(kind));
      if (s.kind !== 'story') continue;
      const i = s.slides.findIndex((x) => x.id === 'drumroll');
      expect(slidePalette(s.slides, i), kind).toBe('violet');
    }
  });
});

/** A motion token in ms (motion.css). */
const motionCss = readFileSync('src/story/motion/motion.css', 'utf8');
const ms = (t: string) => {
  const m = new RegExp(`${t}: (\\d+)ms;`).exec(motionCss);
  if (!m) throw new Error(`no ms token ${t}`);
  return Number(m[1]);
};
/** Evaluates a CSS time built from calc(), max() and ms tokens, in ms. */
const evalTime = (css: string): number => {
  const js = css
    .replace(/var\((--[\w-]+)\)/g, (_, t: string) => String(ms(t)))
    .replace(/\bmax\(/g, 'Math.max(')
    .replace(/\bcalc\(/g, '(');
  expect(js).toMatch(/^[\d\s.+*()\-,Mathmax]+$/);
  return Math.round(Number(new Function(`return ${js};`)()));
};
/** When one recap element has settled, in ms after `.in`, from its step, stagger and kind. */
const endOf = (el: HTMLElement): number => {
  const s = Number(el.style.getPropertyValue('--s') || 0);
  const j = Number(el.style.getPropertyValue('--j') || 0);
  const lead = s * ms('--step-gap');
  if (el.classList.contains('s-recap-level')) return lead + Math.max(ms('--dur-block'), ms('--dur-pop'));
  if (el.classList.contains('s-row')) return lead + j * ms('--stagger-row') + ms('--dur-row');
  if (el.classList.contains('s-step')) {
    const n = el.querySelectorAll('.m-ch').length;
    return ms('--lead-letter') + lead + (n - 1) * ms('--stagger-letter') + ms('--dur-letter');
  }
  return lead + j * ms('--stagger-stat') + ms('--dur-block');
};
/** Every built part of a rendered recap (and Ian's entrance), as end times. */
const buildEnds = (root: HTMLElement): number[] => [
  ...[...root.querySelectorAll<HTMLElement>('.s-rise, .s-row, .s-step, .s-recap-level')].map(endOf),
  ms('--ian-xfade-at') + ms('--dur-ian-in'),
];

describe('Recap', () => {
  /** The full story with its archetype (and callouts) replaced. */
  const withArch = (patch: Partial<ArchetypeResult>, cs?: StoryOk['callouts']): StoryOk => {
    const s = story();
    return { ...s, archetype: { ...s.archetype, ...patch }, callouts: cs ?? s.callouts };
  };
  const titanStory = (() => {
    const s = buildStory(mockStats('titan'));
    if (s.kind !== 'story') throw new Error('expected a story');
    return s;
  })();

  it('› recap shows "Level 4", never "of 5"', () => {
    const { container } = render(<Recap story={withArch({ level: 4 })} headingId="h" />);
    expect(container.querySelector('.s-recap-level')?.textContent).toBe('Level 4');
    expect(allText(container)).not.toMatch(/of 5/);
  });

  it('› badges hidden when no callouts', () => {
    const { container } = render(<Recap story={withArch({}, [])} headingId="h" />);
    expect(container.querySelector('.s-recap-badges')).toBeNull();
  });

  it('› every value 0 shows "Your journey starts here" and no 0', () => {
    const zero = withArch({ rung: RUNGS[0]!, level: undefined, trail: [], next: undefined, brightSpots: [] }, []);
    const { container } = render(<Recap story={zero} headingId="h" />);
    const text = allText(container);
    expect(text).toContain('Your journey starts here');
    expect(text).not.toMatch(/\b0\b/);
    expect(container.querySelector('.s-recap-level')).toBeNull();
    expect(container.querySelector('.s-recap-spots')).toBeNull();
    expect(container.querySelector('.s-recap-next')).toBeNull();
    // The archetype still shows.
    expect(container.querySelector('#h')?.getAttribute('aria-label')).toBe('You were a… Pipeline Pro');
    expect(container.querySelector('.trail')).toBeNull();
    expect(container.querySelector('.s-recap-badges')).toBeNull();
  });

  it('leaves out "Your journey starts here" when there is a level or a bright spot', () => {
    const { container } = render(<Recap story={story()} headingId="h" />);
    expect(allText(container)).not.toContain('Your journey starts here');
  });

  it('an empty trail renders nothing, not an empty frame', () => {
    const { container } = render(<Trail trail={[]} step={0} />);
    expect(container.innerHTML).toBe('');
    const r = render(<Recap story={withArch({ trail: [] })} headingId="h" />);
    expect(r.container.querySelector('.trail')).toBeNull();
  });

  it('draws the trail: reached stops lit, the next stop named as such and pulsing (a loop)', () => {
    const trail: ArchetypeResult['trail'] = [{ stop: 'Stream', state: 'reached' }, { stop: 'Search', state: 'reached' }, { stop: 'AI', state: 'next' }];
    const { container } = render(<Recap story={withArch({ trail })} headingId="h" />);
    const stops = [...container.querySelectorAll('.trail-stop')];
    expect(stops.map((n) => n.textContent)).toEqual(['Stream', 'Search', 'AI (next stop)']);
    expect(stops[2]?.querySelector('.trail-dot')?.classList.contains('loop')).toBe(true);
    expect(stops[0]?.querySelector('.trail-dot')?.classList.contains('loop')).toBe(false);
    // The connector into the next stop is faint: its rule out-specifies the lit connector's.
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    expect(css).toMatch(/\.trail-stop \+ \.trail-stop::before \{[^}]*background: var\(--accent\);/);
    expect(css).toMatch(/\.trail-stop \+ \.trail-next::before \{ background: var\(--track\); \}/);
    expect(css.indexOf('.trail-stop + .trail-next::before')).toBeGreaterThan(css.indexOf('.trail-stop + .trail-stop::before'));
  });

  it('invites to the next stop by name, or says the whole trail is walked; hidden when unknown', () => {
    const tamer = RUNGS.find((r) => r.id === 'tokentamer')!;
    expect(nextStopText(withArch({ next: tamer }).archetype)).toBe('Next stop: Token Tamer');
    expect(nextStopText(withArch({ next: 'done' }).archetype)).toBe("You've walked the whole trail");
    expect(nextStopText(withArch({ next: undefined }).archetype)).toBeUndefined();
    const r = render(<Recap story={withArch({ next: tamer })} headingId="h" />);
    expect(r.container.querySelector('.s-recap-next')?.textContent).toBe('Next stop: Token Tamer');
    r.unmount();
    const t = render(<Recap story={titanStory} headingId="h" />);
    expect(t.container.querySelector('.s-recap-next')?.textContent).toBe("You've walked the whole trail");
    t.unmount();
    const u = render(<Recap story={withArch({ next: undefined })} headingId="h" />);
    expect(u.container.querySelector('.s-recap-next')).toBeNull();
  });

  it('badges show callout names only', () => {
    const { container } = render(<Recap story={titanStory} headingId="h" />);
    const badges = [...container.querySelectorAll('.s-recap-badge')].map((n) => n.textContent);
    expect(badges).toEqual(titanStory.callouts.map((c) => c.name));
    expect(badges).toHaveLength(12);
    expect(container.querySelector('.s-recap-badges')?.textContent).not.toMatch(/→|_/);
  });

  it('shows up to three bright spots, each with its label and a short window', () => {
    const { container } = render(<Recap story={story(mockStats('sparse'))} headingId="h" />);
    const spots = [...container.querySelectorAll('.s-recap-spot')];
    expect(spots.length).toBeGreaterThan(0);
    expect(spots.length).toBeLessThanOrEqual(3);
    const t = render(<Recap story={titanStory} headingId="h" />);
    expect(t.container.querySelectorAll('.s-recap-spot')).toHaveLength(3);
    const a = titanStory.archetype.brightSpots[0]!;
    expect(t.container.querySelector('.s-recap-spot')?.textContent).toBe(`${a.value}${a.unit ?? ''}${a.label}${a.window ? ` · ${a.window}` : ''}`);
  });

  it('reveals the name in the archetype\'s colors with Ian in its costume, entering from the click', () => {
    for (const r of RUNGS) {
      const { container, unmount } = render(<Recap story={withArch({ rung: r })} headingId="h" />);
      // Ruling R36: "an" before Edge Ranger, "a" before the rest, on screen and in the label.
      const art = r.id === 'edgeranger' ? 'an' : 'a';
      expect(container.querySelector('#h')?.getAttribute('aria-label')).toBe(`You were ${art}… ${r.name}`);
      expect(container.querySelector('.s-recap-you')?.textContent).toBe(`You were ${art}…`);
      expect(container.querySelector('.s')?.classList.contains(`s-recap-${ARCHETYPE_PALETTE[r.id]}`)).toBe(true);
      // Ian's label leaves the name out: the heading alone names it.
      const img = screen.getByRole('img', { name: 'Ian the goat in costume' });
      expect(img.getAttribute('data-costume')).toBe(r.id);
      expect(img.getAttribute('aria-label')).not.toContain(r.name);
      // Outside aria-hidden parts, only the heading's label carries the name.
      const named = [...container.querySelectorAll('[aria-label]')]
        .filter((n) => !n.closest('[aria-hidden="true"]') && n.getAttribute('aria-label')?.includes(r.name));
      expect(named.map((n) => n.id), r.name).toEqual(['h']);
      unmount();
    }
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    expect(css).toMatch(/\.s-drumroll\.s-ian \.ian-spot, \.s-recap\.s-ian \.ian-spot \{ --ian-at: var\(--ian-xfade-at\); \}/);
    for (const p of Object.values(ARCHETYPE_PALETTE)) {
      expect(css, p).toMatch(new RegExp(`\\.s-recap-${p} \\{ --grad: var\\(--grad-${p}-text\\);`));
    }
  });

  it('every recap text color passes 4.5:1 at L=0.03', () => {
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    const texts = [...css.matchAll(/--accent-text: var\((--[\w-]+)\)/g)].map((m) => m[1]!);
    expect(texts).toHaveLength(5);
    for (const t of [...texts, '--text', '--text-soft', '--text-strong', '--c-violet-soft']) {
      expect(contrastOnLuminance(tokens(t), TEXT_ZONE_CEILING), t).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('the Share slot renders only when filled, and shows only after the build', () => {
    const empty = render(<Recap story={story()} headingId="h" />);
    expect(empty.container.querySelector('.s-recap-share')).toBeNull();
    expect(empty.container.querySelector('button')).toBeNull();
    empty.unmount();
    const { container } = render(
      <Recap
        story={story()}
        headingId="h"
        share={() => <button type="button">Share</button>}
      />,
    );
    const slot = container.querySelector('.s-recap-share');
    expect(slot).not.toBeNull();
    // Last in the copy, after the badges.
    expect(slot?.parentElement?.lastElementChild).toBe(slot);
    const css = readFileSync('src/story/slides/slides.css', 'utf8');
    // Hidden (so neither focusable nor clickable) until the slide builds; visible by default.
    expect(css).toMatch(/\[data-motion\]:not\(\[data-motion="reduced"\]\) \[data-slide\]:not\(\.in\) \.s-recap-share \{\s*opacity: 0;\s*visibility: hidden;/);
    expect(css).toMatch(/\[data-slide\]\.in \.s-recap-share \{\s*transition: opacity [^;]* var\(--share-at\), visibility 0s linear var\(--share-at\);/);
    expect(css).not.toMatch(/(^|\n)\.s-recap-share \{[^}]*(visibility|opacity)/);
    expect(readFileSync('src/story/motion/motion.css', 'utf8')).not.toMatch(/--recap-share-at|--recap-level-extra/);
    // Its delay is the computed end of this recap's build: no element is still moving when it shows.
    const shareAt = evalTime((slot as HTMLElement).style.getPropertyValue('--share-at'));
    expect(shareAt).toBe(Math.max(...buildEnds(container)));
  });

  it('the whole build, 12 badges included, ends within --build-budget, and the Share delay is its end', () => {
    // titan: the longest name, Level 5, five stops, the next-stop line, 3 spots and all 12 badges.
    const { container } = render(<Recap story={titanStory} headingId="h" share={() => <button type="button">Share</button>} />);
    expect(container.querySelectorAll('.s-recap-badge')).toHaveLength(12);
    expect(container.querySelectorAll('.trail-stop')).toHaveLength(5);
    const ends = buildEnds(container);
    const end = Math.max(...ends);
    expect(end).toBeLessThanOrEqual(ms('--build-budget'));
    const slot = container.querySelector('.s-recap-share') as HTMLElement;
    expect(evalTime(slot.style.getPropertyValue('--share-at'))).toBe(end);
    // The badges are what end it, so the Share slot follows the last badge.
    const lastBadge = container.querySelectorAll<HTMLElement>('.s-recap-badge')[11]!;
    expect(end).toBe(endOf(lastBadge));
    // Fewer parts, earlier Share: the end follows what is shown.
    const fewer = evalTime(recapBuildEnd({ name: 'Data Sleuth', level: true, trailStops: 2, next: false, spots: 3, badges: 0 }));
    expect(fewer).toBeLessThan(end);
  });

  it('"Level N" pops in at about 1.1 s, after the name', () => {
    const { container } = render(<Recap story={withArch({ level: 2 })} headingId="h" />);
    const level = container.querySelector('.s-recap-level') as HTMLElement;
    const motion = readFileSync('src/story/motion/motion.css', 'utf8');
    const ms = (t: string) => Number(new RegExp(`${t}: (\\d+)ms;`).exec(motion)?.[1]);
    const atMs = Number(level.style.getPropertyValue('--s')) * ms('--step-gap');
    expect(atMs).toBeGreaterThanOrEqual(1000);
    expect(atMs).toBeLessThanOrEqual(1200);
  });

  it('youWere: "an" before a vowel sound, "a" otherwise', () => {
    expect(youWere('Edge Ranger')).toBe('You were an…');
    for (const r of RUNGS.filter((x) => x.id !== 'edgeranger')) expect(youWere(r.name), r.name).toBe('You were a…');
  });

  it('?mock=fresh reaches the empty trail and "Your journey starts here" through buildStory', () => {
    const s = buildStory(mockStats('fresh'));
    if (s.kind !== 'story') throw new Error('expected a story');
    expect(s.archetype.trail).toEqual([]);
    expect(s.archetype.level).toBeUndefined();
    expect(s.archetype.brightSpots).toEqual([]);
    expect(s.callouts).toEqual([]);
    const { container } = render(<Recap story={s} headingId="h" />);
    const text = allText(container);
    expect(text).toContain('Your journey starts here');
    expect(text).not.toMatch(/\b0\b/);
    expect(container.querySelector('.trail')).toBeNull();
    expect(container.querySelector('.s-recap-badges')).toBeNull();
  });

  it('the longest archetype name fits on one line in the copy column at the checked sizes', () => {
    // Font: min(column / (longest word × 0.66), 10vh), capped 40–128 px; about 0.6 em a letter.
    for (const [w, h] of [[1280, 720], [1440, 900], [1920, 1080], [2560, 1080]] as const) {
      const ianW = Math.min(500, Math.max(200, Math.min(0.22 * w, 0.52 * h)));
      const col = 0.9 * w - 56 - ianW - 32;
      for (const r of RUNGS) {
        const len = Math.max(...r.name.split(' ').map((x) => x.length));
        const font = Math.min(128, Math.max(40, Math.min(col / (len * 0.66), 0.1 * h)));
        expect(r.name.length * 0.6 * font, `${r.name} ${w}×${h}`).toBeLessThan(col);
      }
    }
  });
});

describe('slides.css fit and scrollers', () => {
  const css = readFileSync('src/story/slides/slides.css', 'utf8');

  it('inner scrollers stay clipped until the build has run (no transient overflow or Tab stop), except under reduced motion', () => {
    expect(css).toMatch(/\[data-motion\]:not\(\[data-motion="reduced"\]\) \[data-slide\]:not\(\.built\) :is\(\.s-scroll, \.s-top \.s-inner\) \{ overflow-y: hidden; \}/);
  });

  it('short desktop screens (up to 800 px tall) get tighter slide and row padding, so Top 5 fits at 720', () => {
    const block = css.match(/@media \(min-height: 501px\) and \(max-height: 800px\) \{([\s\S]*?)\n\}/);
    expect(block).not.toBeNull();
    expect(block![1]).toMatch(/\.s \{ padding-block: 6vh; \}/);
    expect(block![1]).toMatch(/\.s-row \{ padding-block: clamp\(6px, 1\.2vh, 12px\); \}/);
  });
});

