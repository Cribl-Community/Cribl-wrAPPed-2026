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
import Ai from './Ai';
import Built from './Built';
import Cover from './Cover';
import Hoofprint from './Hoofprint';
import Ingested from './Ingested';
import Products from './Products';
import Reduced from './Reduced';
import Search from './Search';
import Top from './Top';
import { StatIcon } from '../../art/icons';
import type { IconName } from '../../art/icons';
import { LOGO_FILES } from '../../art/logos';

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
      <Cover story={story()} headingId="h" apiUrl="https://main-infallible-woger-fhvvwq3.cribl.cloud/api/v1" />,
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
    const ian = getByRole('img', { name: 'Ian the goat, waving hello' });
    expect(ian.getAttribute('data-costume')).toBe('plain');
    // Ian is foreground art in his own zone, never inside the text column.
    expect(container.querySelector('.s-inner')?.contains(ian)).toBe(false);
    expect(container.querySelector('.s')?.classList.contains('s-ian')).toBe(true);
    // Screen readers hear the heading first: Ian comes after the copy.
    const spot = container.querySelector('.ian-spot')!;
    expect(container.querySelector('.s-inner')!.compareDocumentPosition(spot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('can wear a costume (the dev switch)', () => {
    const { getByRole } = render(<Cover story={story()} headingId="h" apiUrl="https://localhost:9000/api/v1" costume="tokentamer" />);
    expect(getByRole('img', { name: 'Ian the goat in his Token Tamer costume' }).getAttribute('data-costume')).toBe('tokentamer');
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
  it.each([Cover, Ingested, Reduced, Top, Hoofprint, Built, Search, Ai, Products])('%o', (C) => {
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
    expect(new Set(used)).toEqual(new Set(['--grad-year-text', '--grad-teal-text', '--grad-violet-text', '--grad-cyan-text', '--grad-lime-text']));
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

  it('draws one decorative icon per stat, and the gears hidden behind', () => {
    const { container } = render(<Built story={story()} headingId="h" />);
    const icons = container.querySelectorAll('.s-stat .s-icon');
    expect(icons).toHaveLength(BUILT.length);
    for (const i of icons) expect(i.getAttribute('aria-hidden')).toBe('true');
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

  it('draws one icon per stat and the magnifier, all hidden', () => {
    const { container } = render(<Search story={story()} headingId="h" />);
    expect(container.querySelectorAll('.s-stat .s-icon[aria-hidden="true"]')).toHaveLength(SEARCH.length);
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

  it('› a failed product is left out', () => {
    const { container } = render(<Products story={story({ guard: fail('403') })} headingId="h" />);
    expect(container.querySelectorAll('.logo')).toHaveLength(7);
    expect(logos(container).map((i) => i.alt)).not.toContain('Cribl Guard');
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

// Exhaustive: adding or removing an icon without updating this fails tsc.
const ICON_SET = {
  streamGroups: true, edgeFleets: true, streamWorkers: true, edgeNodes: true,
  sources: true, destinations: true, pipelines: true, routes: true, collectors: true, packs: true, lookups: true, commits: true,
  searches: true, engines: true, dashboards: true, alerts: true, notebooks: true, savedSearches: true, searchDatasets: true, lakeDatasets: true,
  requests: true, assistants: true,
} satisfies Record<IconName, true>;
const ICON_NAMES = Object.keys(ICON_SET) as IconName[];

describe('stat icons', () => {
  it('every icon draws something and is hidden from assistive tech', () => {
    for (const name of ICON_NAMES) {
      const { container, unmount } = render(<StatIcon name={name} />);
      const svg = container.querySelector('svg');
      expect(svg?.getAttribute('aria-hidden'), name).toBe('true');
      expect(svg?.children.length, name).toBeGreaterThan(0);
      unmount();
    }
  });

  it('Hoofprint shows one icon per stat', () => {
    const { container } = render(<Hoofprint story={story()} headingId="h" />);
    expect(container.querySelectorAll('.s-stat .s-icon[aria-hidden="true"]')).toHaveLength(4);
  });
});

describe('art band (ruling R30: background art never sits behind text)', () => {
  const slidesCss = readFileSync('src/story/slides/slides.css', 'utf8');
  const bdCss = readFileSync('src/story/backdrops/backdrops.css', 'utf8');
  /** The declarations of the rule whose selector is exactly `sel`. */
  const rule = (css: string, sel: string) => {
    const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\n)${esc} \\{([^}]*)\\}`).exec(css)?.[1] ?? '';
  };

  it('the band is vh with px caps, so it cannot grow with aspect ratio', () => {
    expect(tokens('--art-band')).toMatch(/^clamp\(\d+px, \d+(\.\d+)?vh, \d+px\)$/);
  });

  it('art slides pad their content clear of the band and the drift', () => {
    expect(rule(slidesCss, '.s.s-art')).toMatch(/padding-bottom: calc\(var\(--art-band\) \+ var\(--bd-drift-by\)\);/);
    for (const C of [Built, Search, Ai]) {
      const { container, unmount } = render(<C story={story()} headingId="h" />);
      expect(container.querySelector('.s')?.classList.contains('s-art')).toBe(true);
      expect(container.querySelector('.backdrop')?.classList.contains('backdrop-band')).toBe(true);
      unmount();
    }
  });

  it('band art is the band tall, at the bottom, and clipped to its own box', () => {
    const band = rule(bdCss, '.backdrop-band');
    expect(band).toMatch(/top: auto;/);
    expect(band).toMatch(/bottom: 0;/);
    expect(band).toMatch(/height: var\(--art-band\);/);
    expect(rule(bdCss, '.backdrop-band svg')).toMatch(/overflow: hidden;/);
    // No band backdrop sets its own height or top, which would let it leave the band.
    for (const sel of ['.backdrop-gears', '.backdrop-mag', '.backdrop-robot']) {
      expect(rule(bdCss, sel), sel).not.toMatch(/(^|[;\s])(height|top|inset):/);
    }
    // The gears' SVG is 1.5 bands tall with half below the slide: its top is the band's top.
    const gears = rule(bdCss, '.bd-gears');
    expect(gears).toMatch(/bottom: calc\(-0\.5 \* var\(--art-band\)\);/);
    expect(gears).toMatch(/height: calc\(1\.5 \* var\(--art-band\)\);/);
  });

  it('the magnifier fits the band by width: meet, and wider than any checked desktop band', () => {
    const { container } = render(<Search story={story()} headingId="h" />);
    const svg = container.querySelector('.bd-mag');
    expect(svg?.getAttribute('preserveAspectRatio')).toMatch(/meet$/);
    const [, , w, h] = (svg?.getAttribute('viewBox') ?? '').split(' ').map(Number);
    // Band aspect at 1280×720, 1440×900 and 1920×1080 (18vh) is under 13 : 1.
    for (const [vw, vh] of [[1280, 720], [1440, 900], [1920, 1080]]) {
      expect(w / h, `${vw}×${vh}`).toBeGreaterThan(vw / Math.min(200, Math.max(88, 0.18 * vh)));
    }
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
