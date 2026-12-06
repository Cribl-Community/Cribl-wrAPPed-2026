// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { __resetBootOnce } from './cache/boot';
import type { BootDeps } from './cache/boot';
import { CACHE_KEY, serialize } from './cache/record';
import { DAY, STATS_VERSION } from './config';
import { mockStats } from './data/dev/mockStats';
import ErrorBoundary from './story/ErrorBoundary';
import Shell from './story/Shell';
import { BASE_URL, fakeClock, fakeCribl, FIXTURE_NOW } from '../test/helpers/fakeCribl';
import { fakeKv } from '../test/helpers/fakeKv';

const broken = vi.hoisted(() => ({ on: false }));
vi.mock('./story/model', async (importOriginal) => {
  const real = await importOriginal<typeof import('./story/model')>();
  return {
    ...real,
    buildStory: (...a: Parameters<typeof real.buildStory>) => {
      if (broken.on) throw new Error('odd value');
      return real.buildStory(...a);
    },
  };
});

const OOPS = 'Something went wrong showing your year';

function Boom(): never {
  throw new Error('boom');
}

beforeEach(() => {
  __resetBootOnce();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  broken.on = false;
  vi.restoreAllMocks();
});

describe('ErrorBoundary', () => {
  it('renders its fallback when a child throws while rendering', () => {
    render(<ErrorBoundary fallback={<p>fallback</p>}><Boom /></ErrorBoundary>);
    expect(screen.getByText('fallback')).not.toBeNull();
  });

  it('a story that throws while it is built shows a calm, on-brand screen, never a blank app', async () => {
    broken.on = true;
    const clock = fakeClock();
    const kv = fakeKv(fakeCribl([]).fetch);
    kv.store.set(CACHE_KEY, serialize({ version: STATS_VERSION, year: 2026, computedAt: FIXTURE_NOW - DAY, stats: mockStats('full') }));
    const deps: BootDeps = { fetch: kv.fetch, baseUrl: BASE_URL, now: clock.now, sleep: clock.sleep };
    render(<App deps={deps} />);
    for (let i = 0; i < 20 && !screen.queryByRole('heading', { name: OOPS }); i++) {
      await act(async () => {
        await clock.advance(100);
      });
    }
    expect(screen.getByRole('heading', { level: 1, name: OOPS })).not.toBeNull();
    expect(screen.getByText('Cribl Wrapped')).not.toBeNull();
    expect(document.querySelector('main.not-enough')).not.toBeNull();
  });

  it('one slide that throws leaves the rest of the story, and keeps its section labelled', () => {
    render(
      <Shell
        slides={[{ id: 'cover' }, { id: 'ingested' }, { id: 'recap' }]}
        renderSlide={(s, headingId) => (s.id === 'ingested' ? <Boom /> : <h2 id={headingId}>Slide {s.id}</h2>)}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Slide cover' })).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Slide recap' })).not.toBeNull();
    const bad = document.querySelector('[data-slide="ingested"]')!;
    const label = document.getElementById(bad.getAttribute('aria-labelledby')!);
    expect(label).not.toBeNull();
    expect(bad.contains(label)).toBe(true);
  });
});
