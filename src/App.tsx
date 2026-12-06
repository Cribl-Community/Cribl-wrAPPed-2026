import { useEffect, useState } from 'react';
import { bootOnce } from './cache/boot';
import type { BootDeps, BootState } from './cache/boot';
import { YEAR } from './config';
import type { Progress, StepId } from './data/load';
import Loading from './story/Loading';
import NotEnough from './story/NotEnough';
import { buildStory } from './story/model';
import type { SlideSpec, Story } from './story/model';

type View =
  | { kind: 'starting' }
  | { kind: 'loading'; progress?: Progress; slow: boolean; details: Partial<Record<StepId, string>> }
  | { kind: 'ready'; story: Story };

/** The real platform: the fetch proxy, the app's API base, the wall clock. */
const browserDeps = (): BootDeps => ({
  fetch: window.fetch.bind(window),
  baseUrl: window.CRIBL_API_URL,
  now: Date.now,
  sleep: (ms) => new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  }),
});

function nextView(prev: View, s: BootState): View {
  if (s.phase === 'ready') return { kind: 'ready', story: buildStory(s.stats, s.staleDays) };
  const details = prev.kind === 'loading' ? { ...prev.details } : {};
  if (s.progress?.detail !== undefined) details[s.progress.step] = s.progress.detail;
  return s.progress ? { kind: 'loading', progress: s.progress, slow: s.slow, details } : { kind: 'loading', slow: s.slow, details };
}

const MOCK_KINDS = ['full', 'sparse', 'failed', 'titan'] as const;

// Placeholder titles until the real slides land (Tasks 19+).
const STAT_TITLES: Record<string, string> = {
  ingested: 'Ingested',
  reduced: 'Reduced',
  top: 'Top 5 busiest',
  hoofprint: 'Your hoofprint',
  built: 'What you built',
  search: 'Search & Lake',
  ai: 'AI assistant',
  products: 'Products in use',
  explore: 'Still to explore',
  drumroll: 'Who were you this year?',
  recap: `Your ${YEAR} recap`,
};

function titleOf(s: SlideSpec): string {
  if ('callout' in s) return s.callout.name;
  return STAT_TITLES[s.id] ?? s.id;
}

function StoryView({ slides }: { slides: SlideSpec[] }) {
  return (
    <main className="story">
      {slides.map((s) => {
        const headingId = `slide-${s.id}-title`;
        return (
          <section key={s.id} className="slide" data-slide={s.id} tabIndex={-1} aria-labelledby={headingId}>
            {s.id === 'cover'
              ? <h1 id={headingId}>Your {YEAR} in this workspace</h1>
              : <h2 id={headingId}>{titleOf(s)}</h2>}
          </section>
        );
      })}
    </main>
  );
}

export default function App({ deps }: { deps?: BootDeps }) {
  const [view, setView] = useState<View>({ kind: 'starting' });

  useEffect(() => {
    let live = true;
    // Dev only: ?mock=full|sparse|failed|titan skips boot. Vite drops this branch from production builds.
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('mock')) {
      const asked = new URLSearchParams(location.search).get('mock');
      const kind = MOCK_KINDS.find((k) => k === asked) ?? 'full';
      void import('./data/dev/mockStats').then(({ mockStats }) => {
        if (live) setView({ kind: 'ready', story: buildStory(mockStats(kind)) });
      });
      return () => {
        live = false;
      };
    }
    // One boot per page: a StrictMode remount takes over the listener and gets the latest state.
    bootOnce(deps ?? browserDeps(), (s) => {
      if (live) setView((prev) => nextView(prev, s));
    });
    return () => {
      live = false;
    };
  }, [deps]);

  if (view.kind === 'starting') return <main className="starting" aria-busy="true" />;
  if (view.kind === 'loading') return <Loading progress={view.progress} slow={view.slow} details={view.details} />;
  if (view.story.kind === 'not-enough') return <NotEnough permissionsNote={view.story.permissionsNote} />;
  return <StoryView slides={view.story.slides} />;
}
