import { MIN_COVERAGE_DAYS } from '../config';

/** Real coverage in days (<= 30 for Lake stats, <= 365 for year). Not named Window: that would hide the DOM type. */
export interface Coverage { days: number }

/** reason is a short code ('403', 'deadline', 'truncated'...), never a URL or host. */
export type Stat<T> = { ok: true; value: T; window?: Coverage } | { ok: false; reason: string };

export const ok = <T>(value: T, window?: Coverage): Stat<T> =>
  window ? { ok: true, value, window } : { ok: true, value };
export const fail = (reason: string): Stat<never> => ({ ok: false, reason });
export const val = <T>(s: Stat<T>): T | undefined => (s.ok ? s.value : undefined);
export const confirmed = (s: Stat<unknown>): boolean =>
  s.ok && (!s.window || s.window.days >= MIN_COVERAGE_DAYS);

/** Maps a thrown value to a short reason code. Reads ApiError (status) and LakeError (kind) structurally. */
export const reasonOf = (e: unknown): string => {
  if (typeof e === 'object' && e !== null) {
    const { status, kind } = e as { status?: unknown; kind?: unknown };
    if (typeof status === 'number') return status === 0 ? 'deadline' : String(status);
    if (typeof kind === 'string') return kind;
  }
  return 'error';
};

export type PackSource = 'dispensary' | 'file' | 'built' | 'preinstalled';
export interface TopItem { id: string; bytes: number }
export interface Usage {
  inBytes: number;
  outBytes: number;
  firstDay: number;
  busiestDay: { t: number; inBytes: number };
  weeks: { inBytes: number; outBytes: number }[];
}
export interface AiUse { conversations: number; requests: number; tokens: number; assistants: string[] }

export interface WrappedStats {
  year: 2026;
  usage: Stat<Usage>; // window.days = number of 2026 rows
  streamGroups: Stat<number>;
  edgeFleets: Stat<number>;
  streamWorkers: Stat<number>;
  edgeNodes: Stat<number>;
  searchGroup: Stat<boolean>;
  streamAiGroup: Stat<boolean>;
  aiEnabled: Stat<boolean>;
  insights: Stat<boolean>;
  activeSources: Stat<number>; // windowed
  activeDestinations: Stat<number>; // windowed
  pipelines: Stat<number>;
  routes: Stat<number>;
  collectors: Stat<number>;
  packs: Stat<{ total: number; bySource: Record<PackSource, number> }>;
  lookups: Stat<number>;
  commits: Stat<number>;
  top: Stat<{ sources: TopItem[]; destinations: TopItem[]; recent: boolean; failedSide?: 'sources' | 'destinations' }>; // windowed unless recent
  hoarder: Stat<boolean>;
  guard: Stat<boolean>;
  detect: Stat<boolean>; // detect unknown = fail
  aiSources: Stat<string[]>; // windowed
  appsOpened: Stat<string[]>; // windowed; excludes this app and __dev__*
  searchesRun: Stat<number>; // windowed
  lakehouseSearched: Stat<string[]>; // windowed
  aiUse: Stat<AiUse>; // windowed
  engines: Stat<number>;
  dashboards: Stat<number>;
  alerts: Stat<number>;
  notebooks: Stat<number>;
  savedSearches: Stat<number>;
  searchDatasets: Stat<number>;
  lakeDatasets: Stat<number>;
  lakehouses: Stat<number>;
}

type StatKey = keyof Omit<WrappedStats, 'year'>;

// Exhaustive record: adding or removing a WrappedStats field without updating this fails tsc.
const STAT_KEY_SET = {
  usage: true, streamGroups: true, edgeFleets: true, streamWorkers: true, edgeNodes: true,
  searchGroup: true, streamAiGroup: true, aiEnabled: true, insights: true,
  activeSources: true, activeDestinations: true, pipelines: true, routes: true, collectors: true,
  packs: true, lookups: true, commits: true, top: true, hoarder: true, guard: true, detect: true,
  aiSources: true, appsOpened: true, searchesRun: true, lakehouseSearched: true, aiUse: true,
  engines: true, dashboards: true, alerts: true, notebooks: true, savedSearches: true,
  searchDatasets: true, lakeDatasets: true, lakehouses: true,
} satisfies Record<StatKey, true>;

export const STAT_KEYS = Object.keys(STAT_KEY_SET) as StatKey[];

export const availableCount = (s: WrappedStats): number =>
  STAT_KEYS.filter((k) => s[k].ok).length;
export const allFailed = (s: WrappedStats): boolean => availableCount(s) === 0;
