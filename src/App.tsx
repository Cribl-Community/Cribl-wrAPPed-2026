import { useEffect, useMemo, useState } from 'react';
import type { ComponentType } from 'react';
import { bootOnce } from './cache/boot';
import type { BootDeps, BootState } from './cache/boot';
import type { Progress, StepId } from './data/load';
import type { WrappedStats } from './data/types';
import ShareMenu from './share/ShareMenu';
import { cardContent } from './share/card';
import ErrorBoundary from './story/ErrorBoundary';
import Loading from './story/Loading';
import NotEnough from './story/NotEnough';
import Shell from './story/Shell';
import StoryError from './story/StoryError';
import { buildStory } from './story/model';
import type { SlideSpec } from './story/model';
import Ai from './story/slides/Ai';
import Built from './story/slides/Built';
import Callout from './story/slides/Callout';
import Cover from './story/slides/Cover';
import Drumroll from './story/slides/Drumroll';
import Explore from './story/slides/Explore';
import Hoofprint from './story/slides/Hoofprint';
import Ingested from './story/slides/Ingested';
import Products from './story/slides/Products';
import Recap from './story/slides/Recap';
import Reduced from './story/slides/Reduced';
import Search from './story/slides/Search';
import Top from './story/slides/Top';
import type { StoryOk } from './story/slides/slide';

type View =
  | { kind: 'starting' }
  | { kind: 'loading'; progress?: Progress; slow: boolean; waiting?: boolean; details: Partial<Record<StepId, string>> }
  | { kind: 'ready'; stats: WrappedStats; staleDays?: number };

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
  // The story is built in render, inside the error boundary, never in this state updater.
  if (s.phase === 'ready') return { kind: 'ready', stats: s.stats, staleDays: s.staleDays };
  const details = prev.kind === 'loading' ? { ...prev.details } : {};
  if (s.progress?.detail !== undefined) details[s.progress.step] = s.progress.detail;
  const view: View = { kind: 'loading', slow: s.slow, details };
  if (s.progress) view.progress = s.progress;
  if (s.waiting) view.waiting = true;
  return view;
}

const MOCK_KINDS = ['full', 'sparse', 'failed', 'titan', 'nudges', 'fresh'] as const;

/** One slide's content. */
const slideRenderer = (story: StoryOk) => (s: SlideSpec, headingId: string) => {
  switch (s.id) {
    case 'cover': return <Cover story={story} headingId={headingId} />;
    case 'ingested': return <Ingested story={story} headingId={headingId} />;
    case 'reduced': return <Reduced story={story} headingId={headingId} />;
    case 'top': return <Top story={story} headingId={headingId} />;
    case 'hoofprint': return <Hoofprint story={story} headingId={headingId} />;
    case 'built': return <Built story={story} headingId={headingId} />;
    case 'search': return <Search story={story} headingId={headingId} />;
    case 'ai': return <Ai story={story} headingId={headingId} />;
    case 'products': return <Products story={story} headingId={headingId} />;
    case 'explore': return <Explore story={story} headingId={headingId} items={s.items} />;
    case 'drumroll': return <Drumroll archetype={story.archetype.rung.id} />;
    case 'recap': return <Recap story={story} headingId={headingId} share={() => <ShareMenu content={cardContent(story)} />} />;
    default: return <Callout story={story} headingId={headingId} callout={s.callout} />;
  }
};

/** The story for a ready view: built here, so a throw in the rules lands in the error boundary. */
function StoryView({ stats, staleDays }: { stats: WrappedStats; staleDays?: number }) {
  const story = useMemo(() => buildStory(stats, staleDays), [stats, staleDays]);
  if (story.kind === 'not-enough') return <NotEnough permissionsNote={story.permissionsNote} />;
  return <Shell slides={story.slides} staleDays={story.staleDays} renderSlide={slideRenderer(story)} />;
}

export default function App({ deps }: { deps?: BootDeps }) {
  const [view, setView] = useState<View>({ kind: 'starting' });
  // Dev only: ?gallery shows every Ian and silhouette instead of the story. Vite drops this from production builds.
  const [Gallery, setGallery] = useState<ComponentType | null>(null);

  useEffect(() => {
    let live = true;
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('gallery')) {
      void import('./dev/Gallery').then((m) => {
        if (live) setGallery(() => m.default);
      });
      return () => {
        live = false;
      };
    }
    // Dev only: ?mock=full|sparse|failed|titan|nudges|fresh skips boot. Vite drops this branch from production builds.
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('mock')) {
      const asked = new URLSearchParams(location.search).get('mock');
      const kind = MOCK_KINDS.find((k) => k === asked) ?? 'full';
      void import('./data/dev/mockStats').then(({ mockStats }) => {
        if (live) setView({ kind: 'ready', stats: mockStats(kind) });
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

  if (Gallery) return <Gallery />;
  if (view.kind === 'starting') return <main className="starting" aria-busy="true" />;
  if (view.kind === 'loading') return <Loading progress={view.progress} slow={view.slow} waiting={view.waiting} details={view.details} />;
  return (
    <ErrorBoundary fallback={<StoryError />}>
      <StoryView stats={view.stats} staleDays={view.staleDays} />
    </ErrorBoundary>
  );
}
