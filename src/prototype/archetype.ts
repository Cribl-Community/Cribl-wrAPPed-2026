// THROWAWAY PROTOTYPE: the archetype ladder, level and bright spots (design doc, "Archetype reveal and
// closing recap", owner 2026-12-05). Pure: WrappedStats in, ArchetypeResult out. Bars are placeholders.
// Prototype simplification: a present 30-day value counts as full coverage (the real build applies the
// 7-day / complete-result rule before a value can promote anyone).
import type { WrappedStats } from './data';

export type RungId = 'pipelinepro' | 'edgeranger' | 'datasleuth' | 'tokentamer' | 'titan';
export interface Rung { id: RungId; name: string; stop: string; line: string }

export const RUNGS: Rung[] = [
  { id: 'pipelinepro', name: 'Pipeline Pro', stop: 'Stream', line: 'You built the pipes the whole company runs on.' },
  { id: 'edgeranger', name: 'Edge Ranger', stop: 'Edge', line: 'You took Cribl all the way out to the edge.' },
  { id: 'datasleuth', name: 'Data Sleuth', stop: 'Search', line: "You don't guess. You search." },
  { id: 'tokentamer', name: 'Token Tamer', stop: 'AI', line: 'You put AI to work, and kept it in line.' },
  { id: 'titan', name: 'Telemetry Titan', stop: 'Detect', line: 'Detections, notebooks, searches: you run the whole show.' },
];

export interface BrightSpot { key: StatKey; label: string; value: string; unit?: string; window?: string }
export interface ArchetypeResult {
  rung: Rung;
  level?: number;
  trail: { stop: string; state: 'reached' | 'next' }[];
  next?: Rung | 'done'; // undefined = hidden
  brightSpots: BrightSpot[];
}

type StatKey =
  | 'ingested' | 'reduced' | 'destinations' | 'pipelines' | 'packs' | 'edgeNodes' | 'edgeFleets'
  | 'searches' | 'dashboards' | 'alerts' | 'aiConversations' | 'aiSources' | 'apps' | 'notebooks';

// Placeholder bars (design doc table): the value needed for steps 1–5.
const BARS: Record<StatKey, [number, number, number, number, number]> = {
  ingested: [100e9, 1e12, 10e12, 100e12, 1e15],
  destinations: [1, 2, 4, 8, 16],
  pipelines: [1, 5, 15, 40, 100],
  packs: [1, 3, 6, 10, 20],
  reduced: [5, 15, 30, 50, 70],
  edgeNodes: [1, 10, 50, 250, 1000],
  edgeFleets: [1, 2, 4, 8, 16],
  searches: [10, 50, 200, 1000, 5000],
  dashboards: [1, 3, 6, 12, 25],
  alerts: [1, 3, 6, 12, 25],
  aiConversations: [1, 5, 20, 60, 200],
  aiSources: [1, 2, 3, 4, 5],
  apps: [1, 2, 3, 5, 8],
  notebooks: [1, 3, 6, 12, 25],
};

const LABELS: Record<StatKey, { label: string; window?: string; kind?: 'bytes' | 'pct' }> = {
  ingested: { label: 'ingested', kind: 'bytes' },
  reduced: { label: 'reduced', kind: 'pct' },
  destinations: { label: 'active destinations', window: '30 days' },
  pipelines: { label: 'pipelines' },
  packs: { label: 'packs' },
  edgeNodes: { label: 'Edge nodes' },
  edgeFleets: { label: 'Edge fleets' },
  searches: { label: 'searches', window: '30 days' },
  dashboards: { label: 'dashboards' },
  alerts: { label: 'alerts' },
  aiConversations: { label: 'AI conversations', window: '30 days' },
  aiSources: { label: 'AI data sources', window: '30 days' },
  apps: { label: 'apps opened', window: '30 days' },
  notebooks: { label: 'notebooks' },
};

const RUNG_STATS: Record<RungId, StatKey[]> = {
  pipelinepro: ['ingested', 'destinations', 'pipelines', 'packs', 'reduced'],
  edgeranger: ['edgeNodes', 'edgeFleets', 'ingested'],
  datasleuth: ['searches', 'dashboards', 'alerts'],
  tokentamer: ['aiConversations', 'aiSources', 'apps'],
  titan: ['notebooks', 'searches'],
};

const THIS_APP = 'cribl_2026_wrapped';

function values(s: WrappedStats): Partial<Record<StatKey, number>> {
  const u = s.usage;
  return {
    ingested: u?.inBytes,
    reduced: u ? (u.inBytes > 0 ? (1 - u.outBytes / u.inBytes) * 100 : 0) : undefined,
    destinations: s.built?.activeDestinations,
    pipelines: s.built?.pipelines,
    packs: s.built?.packs,
    edgeNodes: s.footprint?.edgeNodes,
    edgeFleets: s.footprint?.edge,
    searches: s.searchesRun,
    dashboards: s.search?.dashboards,
    alerts: s.search?.alerts,
    aiConversations: s.aiUse?.conversations,
    aiSources: s.aiSources?.length,
    apps: s.appsOpened?.filter((id) => id !== THIS_APP).length,
    notebooks: s.notebooks,
  };
}

const step = (k: StatKey, v: number) => BARS[k].filter((b) => v >= b).length;

/** Entry bars. `undefined` = can't tell (its reads failed), so the rung can't be ruled out. */
function entry(id: RungId, v: Partial<Record<StatKey, number>>, s: WrappedStats): boolean | undefined {
  const any = (...xs: (boolean | undefined)[]) => (xs.some((x) => x === true) ? true : xs.every((x) => x === undefined) ? undefined : false);
  const ge = (k: StatKey, n: number) => (v[k] === undefined ? undefined : v[k]! >= n);
  switch (id) {
    case 'pipelinepro': return true;
    case 'edgeranger': return ge('edgeNodes', 1);
    case 'datasleuth': return any(ge('searches', 10), ge('dashboards', 1));
    case 'tokentamer': return any(ge('aiConversations', 1), ge('aiSources', 1), ge('apps', 1));
    case 'titan': {
      if (s.detect !== 'on') return s.detect === 'off' ? false : undefined; // "unknown" never counts as on
      return any(ge('notebooks', 1), ge('searches', 10));
    }
  }
}

function display(k: StatKey, v: number): Pick<BrightSpot, 'value' | 'unit'> {
  const kind = LABELS[k].kind;
  if (kind === 'pct') return { value: v.toFixed(0), unit: '%' };
  if (kind === 'bytes') {
    const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
    let i = 0, x = v;
    while (x >= 1000 && i < units.length - 1) { x /= 1000; i++; }
    return { value: x >= 100 ? x.toFixed(0) : x.toFixed(1), unit: units[i] };
  }
  return { value: Math.round(v).toLocaleString() };
}

export function computeArchetype(s: WrappedStats): ArchetypeResult {
  const v = values(s);
  const reached = RUNGS.filter((r) => entry(r.id, v, s) === true);
  const rung = reached[reached.length - 1];
  const allZero = Object.values(v).every((x) => x === undefined || x <= 0);

  // Level (owner: every rung reached). Rungs are added in ladder order; each adds its steps (a stat shared
  // with an earlier rung counts once; a rung with 4+ stats drops its weakest). The level is the best rounded
  // average seen along the way, so reaching a higher rung can never lower it.
  let level: number | undefined;
  if (!allZero) {
    const counted = new Set<StatKey>();
    const steps: number[] = [];
    for (const r of reached) {
      const keys = RUNG_STATS[r.id];
      const rs = keys.filter((k) => v[k] !== undefined && !counted.has(k)).map((k) => step(k, v[k]!));
      keys.forEach((k) => counted.add(k));
      if (keys.length >= 4 && rs.length >= 2) rs.splice(rs.indexOf(Math.min(...rs)), 1);
      steps.push(...rs);
      if (steps.length) {
        const l = Math.max(1, Math.round(steps.reduce((a, b) => a + b, 0) / steps.length));
        level = Math.max(level ?? 0, l);
      }
    }
  }

  // Next stop: the rung above; hidden when it can't be ruled out (its reads failed) or nothing has happened yet.
  const idx = RUNGS.indexOf(rung);
  let next: ArchetypeResult['next'];
  if (idx === RUNGS.length - 1) next = 'done';
  else if (!allZero && entry(RUNGS[idx + 1].id, v, s) !== undefined) next = RUNGS[idx + 1];

  // Trail: reached rungs (Stream only when Stream is in use), then the next stop.
  const streamUsed = s.products?.find((p) => p.name === 'Stream')?.used !== false;
  const trail: ArchetypeResult['trail'] = reached
    .filter((r) => r.id !== 'pipelinepro' || streamUsed)
    .map((r) => ({ stop: r.stop, state: 'reached' as const }));
  if (next && next !== 'done') trail.push({ stop: next.stop, state: 'next' });

  // Bright spots: step 3+ ranked by value ÷ step-3 bar, then fill with their strongest by value ÷ step-1 bar.
  const cands = (Object.keys(BARS) as StatKey[]).filter((k) => {
    const x = v[k];
    return x !== undefined && (k === 'reduced' ? x >= 0.5 : x > 0);
  });
  const strong = cands.filter((k) => step(k, v[k]!) >= 3).sort((a, b) => v[b]! / BARS[b][2] - v[a]! / BARS[a][2]);
  const rest = cands.filter((k) => !strong.includes(k)).sort((a, b) => v[b]! / BARS[b][0] - v[a]! / BARS[a][0]);
  const brightSpots = [...strong, ...rest].slice(0, 3).map((k) => ({ key: k, label: LABELS[k].label, window: LABELS[k].window, ...display(k, v[k]!) }));

  return { rung, level, trail, next, brightSpots };
}
