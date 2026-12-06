import type { ReactNode } from 'react';

/**
 * Stat icons (spec "Art plan"): new line icons, drawn fresh for this app in the style of the Cribl
 * icon set (one weight, round caps and joins, simple geometric shapes). `inspiration/Icons/` was a
 * style reference only; no paths are copied from it. Decorative: always hidden from assistive tech,
 * since every stat already has its label.
 */
export type IconName =
  // Hoofprint
  | 'streamGroups' | 'edgeFleets' | 'streamWorkers' | 'edgeNodes'
  // What you built
  | 'sources' | 'destinations' | 'pipelines' | 'routes' | 'collectors' | 'packs' | 'lookups' | 'commits'
  // Search & Lake
  | 'searches' | 'engines' | 'dashboards' | 'alerts' | 'notebooks' | 'savedSearches' | 'searchDatasets' | 'lakeDatasets'
  // AI assistant
  | 'requests' | 'assistants';

/** A small database cylinder: top ellipse at y, height h. */
const cyl = (cx: number, y: number, rx: number, h: number) =>
  `M${cx - rx} ${y} a${rx} 2.5 0 0 0 ${rx * 2} 0 a${rx} 2.5 0 0 0 ${-rx * 2} 0 v${h} a${rx} 2.5 0 0 0 ${rx * 2} 0 v${-h}`;

const PATHS: Record<IconName, ReactNode> = {
  // Three stacked server trays, grouped.
  streamGroups: (
    <>
      <rect x="6" y="5" width="20" height="6" rx="2" />
      <rect x="6" y="13" width="20" height="6" rx="2" />
      <rect x="6" y="21" width="20" height="6" rx="2" />
      <path d="M10 8h.01M10 16h.01M10 24h.01M16 8h6M16 16h6M16 24h6" />
    </>
  ),
  // A hub with four small devices around it.
  edgeFleets: (
    <>
      <circle cx="16" cy="16" r="3.5" />
      <rect x="3.5" y="3.5" width="6" height="6" rx="1.5" />
      <rect x="22.5" y="3.5" width="6" height="6" rx="1.5" />
      <rect x="3.5" y="22.5" width="6" height="6" rx="1.5" />
      <rect x="22.5" y="22.5" width="6" height="6" rx="1.5" />
      <path d="M9.5 9.5l4 4M22.5 9.5l-4 4M9.5 22.5l4-4M22.5 22.5l-4-4" />
    </>
  ),
  // A chip with pins: compute doing the work.
  streamWorkers: (
    <>
      <rect x="9" y="9" width="14" height="14" rx="2.5" />
      <rect x="13" y="13" width="6" height="6" rx="1" />
      <path d="M13 9V5M19 9V5M13 27v-4M19 27v-4M9 13H5M9 19H5M27 13h-4M27 19h-4" />
    </>
  ),
  // One device with signal arcs: connected now.
  edgeNodes: (
    <>
      <rect x="9" y="14" width="14" height="13" rx="2.5" />
      <path d="M13 22h6" />
      <path d="M11.5 9.5a6.5 6.5 0 0 1 9 0M8.5 6.5a11 11 0 0 1 15 0" />
      <path d="M16 12.5h.01" />
    </>
  ),
  // An arrow flowing into a tray.
  sources: (
    <>
      <path d="M16 4v14M10.5 12.5L16 18l5.5-5.5" />
      <path d="M5 18v6a3 3 0 0 0 3 3h16a3 3 0 0 0 3-3v-6" />
    </>
  ),
  // An arrow leaving toward a target.
  destinations: (
    <>
      <circle cx="21" cy="16" r="7" />
      <circle cx="21" cy="16" r="2.5" />
      <path d="M3 16h12M10 11l5 5-5 5" />
    </>
  ),
  // A pipe with two joints and flow through it.
  pipelines: (
    <>
      <path d="M3 13h26M3 19h26" />
      <path d="M10 10v12M22 10v12" />
      <path d="M14 16h4" />
    </>
  ),
  // One path forking in two.
  routes: (
    <>
      <circle cx="6" cy="16" r="2.5" />
      <path d="M8.5 16h5c3 0 4-2 5.5-5S22 7 25 7h2M13.5 16c3 0 4 2 5.5 5s3 4 6 4h2" />
      <path d="M24 4l3 3-3 3M24 22l3 3-3 3" />
    </>
  ),
  // A funnel gathering data.
  collectors: (
    <>
      <path d="M4 6h24l-9 11v8l-6 3V17z" />
      <path d="M9 10h14" />
    </>
  ),
  // A box with a lid: a pack.
  packs: (
    <>
      <path d="M16 4l11 5.5v13L16 28 5 22.5v-13z" />
      <path d="M5 9.5L16 15l11-5.5M16 15v13" />
      <path d="M10.5 6.8l11 5.5" />
    </>
  ),
  // A small table with a lookup key column.
  lookups: (
    <>
      <rect x="4" y="6" width="24" height="20" rx="2.5" />
      <path d="M4 12h24M4 19h24M12 6v20" />
    </>
  ),
  // A line of commits.
  commits: (
    <>
      <circle cx="16" cy="16" r="4.5" />
      <path d="M3 16h8.5M20.5 16H29" />
      <circle cx="16" cy="16" r="1" />
    </>
  ),
  // A magnifier.
  searches: (
    <>
      <circle cx="14" cy="14" r="8.5" />
      <path d="M20.2 20.2L28 28" />
      <path d="M10 12a4.5 4.5 0 0 1 4-2.5" />
    </>
  ),
  // A lightning bolt over a store: a fast engine.
  engines: (
    <>
      <path d={cyl(11, 9, 8, 14)} />
      <path d="M3 16a8 2.5 0 0 0 16 0" />
      <path d="M26 6l-3.5 7h5L24 21" />
    </>
  ),
  // Dashboard panels.
  dashboards: (
    <>
      <rect x="4" y="5" width="24" height="22" rx="2.5" />
      <path d="M4 11h24M15 11v16" />
      <path d="M7.5 22.5l2.5-3 2 1.5 2-3.5M18.5 16h6M18.5 20h6M18.5 24h4" />
    </>
  ),
  // A bell.
  alerts: (
    <>
      <path d="M8 22V14a8 8 0 0 1 16 0v8l2.5 3h-21z" />
      <path d="M13 28a3 3 0 0 0 6 0" />
      <path d="M16 4v2" />
    </>
  ),
  // A spiral notebook.
  notebooks: (
    <>
      <rect x="8" y="4" width="19" height="24" rx="2.5" />
      <path d="M5 9h5M5 14h5M5 19h5M5 24h5" />
      <path d="M14 11h8M14 16h8M14 21h5" />
    </>
  ),
  // A bookmark with a small magnifier.
  savedSearches: (
    <>
      <path d="M8 4h16v24l-8-6-8 6z" />
      <circle cx="15.5" cy="12" r="3.5" />
      <path d="M18 14.5l2.5 2.5" />
    </>
  ),
  // Two stacked stores.
  searchDatasets: (
    <>
      <path d={cyl(16, 7, 10, 18)} />
      <path d="M6 13a10 2.5 0 0 0 20 0M6 19a10 2.5 0 0 0 20 0" />
    </>
  ),
  // A store with water lines: a lake.
  lakeDatasets: (
    <>
      <path d={cyl(16, 7, 10, 18)} />
      <path d="M10 16.5c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 2-1.5 3-.5M10 21.5c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 2-1.5 3-.5" />
    </>
  ),
  // A chat bubble with a line of text.
  requests: (
    <>
      <path d="M5 8a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H13l-6 5v-5H8a3 3 0 0 1-3-3z" />
      <path d="M10 11.5h12M10 16h8" />
    </>
  ),
  // A small sparkle: the assistants.
  assistants: (
    <>
      <path d="M14 4c.8 5.5 2.5 7.2 8 8-5.5.8-7.2 2.5-8 8-.8-5.5-2.5-7.2-8-8 5.5-.8 7.2-2.5 8-8z" />
      <path d="M24 19c.4 2.6 1.4 3.6 4 4-2.6.4-3.6 1.4-4 4-.4-2.6-1.4-3.6-4-4 2.6-.4 3.6-1.4 4-4z" />
    </>
  ),
};

/** One stat icon, in `currentColor`. Decorative. */
export function StatIcon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
