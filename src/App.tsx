import { useEffect, useState } from 'react';
import { isCostume } from './art/costumes';
import type { Costume } from './art/costumes';
import { bootOnce } from './cache/boot';
import type { BootDeps, BootState } from './cache/boot';
import type { Progress, StepId } from './data/load';
import ShareMenu from './share/ShareMenu';
import { cardContent } from './share/card';
import Loading from './story/Loading';
import NotEnough from './story/NotEnough';
import Shell from './story/Shell';
import { buildStory } from './story/model';
import type { SlideSpec, Story } from './story/model';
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
  const view: View = { kind: 'loading', slow: s.slow, details };
  if (s.progress) view.progress = s.progress;
  if (s.waiting) view.waiting = true;
  return view;
}

const MOCK_KINDS = ['full', 'sparse', 'failed', 'titan', 'nudges', 'fresh'] as const;

/**
 * Dev only: `?costume=<id>` dresses the cover's Ian, to check each costume live (archetype and
 * callout ids both work). Read at render, not
 * at module load, and never in a production build (Vite drops the branch). Unknown ids mean plain.
 */
function devCostume(): Costume | undefined {
  if (!import.meta.env.DEV) return undefined;
  const asked = new URLSearchParams(location.search).get('costume');
  return isCostume(asked) ? asked : undefined;
}

/** One slide's content. */
const slideRenderer = (story: StoryOk, costume?: Costume) => (s: SlideSpec, headingId: string) => {
  switch (s.id) {
    case 'cover': return <Cover story={story} headingId={headingId} costume={costume} />;
    case 'ingested': return <Ingested story={story} headingId={headingId} />;
    case 'reduced': return <Reduced story={story} headingId={headingId} />;
    case 'top': return <Top story={story} headingId={headingId} />;
    case 'hoofprint': return <Hoofprint story={story} headingId={headingId} />;
    case 'built': return <Built story={story} headingId={headingId} />;
    case 'search': return <Search story={story} headingId={headingId} />;
    case 'ai': return <Ai story={story} headingId={headingId} />;
    case 'products': return <Products story={story} headingId={headingId} />;
    case 'explore': return <Explore story={story} headingId={headingId} items={s.items} />;
    case 'drumroll': return <Drumroll />;
    case 'recap': return <Recap story={story} headingId={headingId} share={(ian) => <ShareMenu content={cardContent(story)} ian={ian} />} />;
    default: return <Callout story={story} headingId={headingId} callout={s.callout} />;
  }
};

export default function App({ deps }: { deps?: BootDeps }) {
  const [view, setView] = useState<View>({ kind: 'starting' });

  useEffect(() => {
    let live = true;
    // Dev only: ?mock=full|sparse|failed|titan|nudges|fresh skips boot. Vite drops this branch from production builds.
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
  if (view.kind === 'loading') return <Loading progress={view.progress} slow={view.slow} waiting={view.waiting} details={view.details} />;
  if (view.story.kind === 'not-enough') return <NotEnough permissionsNote={view.story.permissionsNote} />;
  return <Shell slides={view.story.slides} staleDays={view.story.staleDays} renderSlide={slideRenderer(view.story, devCostume())} />;
}
