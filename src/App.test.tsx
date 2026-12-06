// @vitest-environment jsdom
import { StrictMode } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import Loading from './story/Loading';
import { __resetBootOnce } from './cache/boot';
import type { BootDeps } from './cache/boot';
import { CACHE_KEY, parseRecord } from './cache/record';
import { DAY, STATS_VERSION } from './config';
import { mockStats } from './data/dev/mockStats';
import { BASE_URL, fakeClock, fakeCribl, FIXTURE_NOW, onAll, onPath, onPrefix } from '../test/helpers/fakeCribl';
import type { Override } from '../test/helpers/fakeCribl';
import { fakeKv } from '../test/helpers/fakeKv';

const LOADING = 'Wrapping your 2026';
// No Cloud workspace in tests (CRIBL_API_URL is unset), so the cover heading has no workspace line.
const COVER = 'Your 2026';
const SLOW = 'The first visit takes a minute or two while we add up your year. After that we save a snapshot, so it opens instantly.';

/**
 * Holds the usage read until released. The fixture load needs no fake time at all, so without
 * this the loading screen would come and go between two looks.
 */
function gate() {
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { override: onPath('/system/licenses/usage', { hang: held }), release };
}

function setup(overrides: Override[] = []) {
  const clock = fakeClock();
  const cribl = fakeCribl(overrides);
  const kv = fakeKv(cribl.fetch);
  const deps: BootDeps = { fetch: kv.fetch, baseUrl: BASE_URL, now: clock.now, sleep: clock.sleep };
  const heading = (name: string) => screen.queryByRole('heading', { name });
  /** Drives the fake clock in steps until `name` is a heading (or the cap runs out). */
  const until = async (name: string, stepMs = 1000, cap = 400) => {
    for (let i = 0; i < cap && !heading(name); i++) {
      await act(async () => {
        await clock.advance(stepMs);
      });
    }
    expect(heading(name)).not.toBeNull();
  };
  const noDeletes = () => {
    expect(kv.log.filter((l) => l.startsWith('DELETE'))).toEqual([]);
    expect(cribl.requests.filter((r) => r.startsWith('DELETE'))).toEqual([]);
  };
  const show = () => render(<StrictMode><App deps={deps} /></StrictMode>);
  return { clock, cribl, kv, deps, heading, until, noDeletes, show };
}

beforeEach(() => {
  __resetBootOnce();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('App', () => {
  it('shows loading then the story', async () => {
    const g = gate();
    const t = setup([g.override]);
    t.show();
    await t.until(LOADING, 0, 20);
    expect(t.heading(COVER)).toBeNull();
    expect(screen.getByRole('progressbar')).not.toBeNull();
    g.release();
    await t.until(COVER);
    expect(t.heading(LOADING)).toBeNull();
    // One load under StrictMode.
    expect(t.cribl.requests.filter((r) => r === 'GET /system/licenses/usage')).toHaveLength(1);
    // Wait for the save, then check it.
    await act(async () => {
      await t.clock.advance(5000);
    });
    expect(parseRecord(t.kv.store.get(CACHE_KEY))?.version).toBe(STATS_VERSION);
    t.noDeletes();
  });

  it('403 everywhere shows not-enough with Permissions note', async () => {
    const t = setup([onAll(403)]);
    t.show();
    await t.until('Not enough data yet');
    expect(screen.getByText('Come back once this workspace has a little more history.')).not.toBeNull();
    expect(screen.getByText(/We couldn't read this workspace's data\. An admin can check the app's/).textContent)
      .toBe("We couldn't read this workspace's data. An admin can check the app's Permissions settings tab.");
    expect(screen.getByText('Permissions').tagName).toBe('STRONG');
    t.noDeletes();
  });

  it('wrong-version cache shows loading then live result', async () => {
    const g = gate();
    const t = setup([g.override]);
    t.kv.store.set(CACHE_KEY, JSON.stringify({ version: 999, year: 2026, computedAt: FIXTURE_NOW - DAY, stats: mockStats('full') }));
    t.show();
    await t.until(LOADING, 0, 20);
    expect(t.heading(COVER)).toBeNull();
    g.release();
    await t.until(COVER);
    await act(async () => {
      await t.clock.advance(5000);
    });
    const saved = parseRecord(t.kv.store.get(CACHE_KEY));
    expect(saved?.version).toBe(STATS_VERSION);
    expect(saved?.computedAt).toBeGreaterThanOrEqual(FIXTURE_NOW);
    expect(t.kv.store.get(CACHE_KEY)).not.toContain('__WRAPPED_DEV_MOCK__');
    t.noDeletes();
  });

  it('adds the slow note after 20 s', async () => {
    // Every product read hangs; the KV store still answers.
    const t = setup([onPrefix('/', { hang: 'forever' })]);
    t.show();
    await t.until(LOADING, 0, 20);
    await act(async () => {
      await t.clock.advance(19_000);
    });
    expect(screen.queryByText(SLOW)).toBeNull();
    await act(async () => {
      await t.clock.advance(1_000);
    });
    expect(screen.queryByText(SLOW)).not.toBeNull();
    t.noDeletes();
  });
});

describe('Loading', () => {
  it('rotates its lines every 3 s', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<Loading slow={false} details={{}} />);
    expect(screen.getByText('Counting every event…')).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(2999);
    });
    expect(screen.getByText('Counting every event…')).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByText('Herding the goats…')).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(3000 * 4);
    });
    expect(screen.getByText('Counting every event…')).not.toBeNull();
  });

  it('shows progress, the checklist and each step detail', () => {
    render(
      <Loading
        slow={false}
        progress={{ step: 'activity', done: ['usage', 'footprint', 'config'], detail: '121 sources and 15 destinations to check' }}
        details={{ footprint: '240 TB found so far', activity: '121 sources and 15 destinations to check' }}
      />,
    );
    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('3');
    expect(bar.getAttribute('aria-valuemax')).toBe('6');
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    expect(screen.getByText(/240 TB found so far/)).not.toBeNull();
    expect(screen.getByText(/121 sources and 15 destinations to check/)).not.toBeNull();
    expect(screen.queryByText(SLOW)).toBeNull();
  });
});

describe('?costume= dev switch', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    history.replaceState(null, '', '/');
  });

  it('dresses the cover Ian in DEV', async () => {
    vi.stubEnv('DEV', true);
    history.replaceState(null, '', '/?costume=titan');
    const t = setup();
    t.show();
    await t.until(COVER);
    expect(screen.getByRole('img', { name: 'Ian the goat in his Telemetry Titan costume' })).not.toBeNull();
  });

  it('is ignored in production builds: the cover keeps plain Ian', async () => {
    vi.stubEnv('DEV', false);
    history.replaceState(null, '', '/?costume=titan');
    const t = setup();
    t.show();
    await t.until(COVER);
    expect(screen.getByRole('img', { name: 'Ian the goat, waving hello' }).getAttribute('data-costume')).toBe('plain');
    expect(screen.queryByRole('img', { name: /Telemetry Titan/ })).toBeNull();
  });

  it('ignores an unknown costume', async () => {
    vi.stubEnv('DEV', true);
    history.replaceState(null, '', '/?costume=unicorn');
    const t = setup();
    t.show();
    await t.until(COVER);
    expect(screen.getByRole('img', { name: 'Ian the goat, waving hello' })).not.toBeNull();
  });
});
