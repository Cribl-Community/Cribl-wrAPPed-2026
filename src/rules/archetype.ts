// The archetype ladder, level, bright spots and trail (design doc, "Archetype reveal and closing recap").
// Pure: WrappedStats in, ArchetypeResult out. Bars are the spec's placeholder table.
import { confirmed, fail, ok, val } from '../data/types';
import type { Stat, WrappedStats } from '../data/types';
import { formatBytes, formatWindow } from '../data/format';
import { reductionPercent } from '../data/usage';
import { and, gte, isTrue, len, map, or } from './logic';
import { products } from './products';
import { YEAR_START } from '../config';

export type RungId = 'pipelinepro' | 'edgeranger' | 'datasleuth' | 'tokentamer' | 'titan';
export interface Rung { id: RungId; name: string; stop: string; line: string }

export const RUNGS: Rung[] = [
  { id: 'pipelinepro', name: 'Pipeline Pro', stop: 'Stream', line: 'You built the pipes the whole company runs on.' },
  { id: 'edgeranger', name: 'Edge Ranger', stop: 'Edge', line: 'You took Cribl all the way out to the edge.' },
  { id: 'datasleuth', name: 'Data Sleuth', stop: 'Search', line: "You don't guess. You search." },
  { id: 'tokentamer', name: 'Token Tamer', stop: 'AI', line: 'You put AI to work, and kept it in line.' },
  { id: 'titan', name: 'Telemetry Titan', stop: 'Detect', line: 'Detections, notebooks, searches: you run the whole show.' },
];

export type StatKey =
  | 'ingested' | 'reduced' | 'destinations' | 'pipelines' | 'packs' | 'edgeNodes' | 'edgeFleets'
  | 'searches' | 'dashboards' | 'alerts' | 'aiConversations' | 'aiSources' | 'apps' | 'notebooks';

/** value is the display string; unit is set only when the format splits one off (bytes, percent). */
export interface BrightSpot { key: StatKey; value: string; unit?: string; label: string; window?: string }
export interface ArchetypeResult {
  rung: Rung;
  level?: number;
  trail: { stop: string; state: 'reached' | 'next' }[];
  next?: Rung | 'done'; // undefined = hidden
  brightSpots: BrightSpot[];
}

// Placeholder bars (spec table): the value needed for steps 1–5.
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

/** thirty: a 30-day stat, labelled "30 days" at full coverage. Year stats (bytes, pct) are labelled "since <Mon D>"
 *  only when usage starts after Jan 1 (R15). */
const LABELS: Record<StatKey, { label: string; thirty?: true; kind?: 'bytes' | 'pct' }> = {
  ingested: { label: 'ingested', kind: 'bytes' },
  reduced: { label: 'reduced', kind: 'pct' },
  destinations: { label: 'active destinations', thirty: true },
  pipelines: { label: 'pipelines' },
  packs: { label: 'packs' },
  edgeNodes: { label: 'Edge nodes' },
  edgeFleets: { label: 'Edge fleets' },
  searches: { label: 'searches', thirty: true },
  dashboards: { label: 'dashboards' },
  alerts: { label: 'alerts' },
  aiConversations: { label: 'AI conversations', thirty: true },
  aiSources: { label: 'AI data sources', thirty: true },
  apps: { label: 'apps opened', thirty: true },
  notebooks: { label: 'notebooks' },
};

const RUNG_STATS: Record<RungId, StatKey[]> = {
  pipelinepro: ['ingested', 'destinations', 'pipelines', 'packs', 'reduced'],
  edgeranger: ['edgeNodes', 'edgeFleets', 'ingested'],
  datasleuth: ['searches', 'dashboards', 'alerts'],
  tokentamer: ['aiConversations', 'aiSources', 'apps'],
  titan: ['notebooks', 'searches'],
};

const KEYS = Object.keys(BARS) as StatKey[];

function stats(s: WrappedStats): Record<StatKey, Stat<number>> {
  return {
    ingested: map(s.usage, (u) => u.inBytes),
    reduced: map(s.usage, reductionPercent),
    destinations: s.activeDestinations,
    pipelines: s.pipelines,
    packs: map(s.packs, (p) => p.total),
    edgeNodes: s.edgeNodes,
    edgeFleets: s.edgeFleets,
    searches: s.searchesRun,
    dashboards: s.dashboards,
    alerts: s.alerts,
    aiConversations: map(s.aiUse, (a) => a.conversations),
    aiSources: len(s.aiSources),
    apps: len(s.appsOpened), // already excludes this app
    notebooks: s.notebooks,
  };
}

const step = (k: StatKey, v: number): number => BARS[k].filter((b) => v >= b).length;

/** Entry bar on confirmed values only: a failed or short-window input makes its part unknown (a failed Stat). */
function entry(id: RungId, st: Record<StatKey, Stat<number>>, s: WrappedStats): Stat<boolean> {
  const ge = (k: StatKey, n: number): Stat<boolean> => (confirmed(st[k]) ? gte(st[k], n) : fail('coverage'));
  switch (id) {
    case 'pipelinepro': return ok(true);
    case 'edgeranger': return ge('edgeNodes', 1);
    case 'datasleuth': return or(ge('searches', 10), ge('dashboards', 1));
    case 'tokentamer': return or(ge('aiConversations', 1), ge('aiSources', 1), ge('apps', 1));
    case 'titan': return and(s.detect, or(ge('notebooks', 1), ge('searches', 10))); // Detect unknown = failed, never on
  }
}

function display(k: StatKey, v: number): Pick<BrightSpot, 'value' | 'unit'> {
  const kind = LABELS[k].kind;
  if (kind === 'pct') return { value: String(Math.round(v)), unit: '%' };
  if (kind === 'bytes') return formatBytes(v);
  return { value: Math.round(v).toLocaleString('en-US') };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function windowLabel(k: StatKey, st: Stat<number>, s: WrappedStats): string | undefined {
  if (LABELS[k].kind) {
    // Year stats: decided by the first 2026 day, not the row count (R15). UTC, e.g. "since Jun 1".
    if (!s.usage.ok || s.usage.value.firstDay <= YEAR_START) return undefined;
    const d = new Date(s.usage.value.firstDay);
    return `since ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
  }
  const w = st.ok ? st.window : undefined;
  return formatWindow(w) ?? (LABELS[k].thirty ? '30 days' : undefined);
}

export function computeArchetype(s: WrappedStats): ArchetypeResult {
  const st = stats(s);
  // Steps, level and bright spots use any ok value with its real window; failed reads are left out.
  const v: Partial<Record<StatKey, number>> = {};
  for (const k of KEYS) v[k] = val(st[k]);

  const reached = RUNGS.filter((r) => isTrue(entry(r.id, st, s)));
  const rung = reached[reached.length - 1]!;
  const allZero = KEYS.every((k) => v[k] === undefined || v[k]! <= 0);

  // Level: rungs added in ladder order; a shared stat counts once; a rung with 4+ stats drops its weakest step.
  // The level is the best rounded average seen along the way, so reaching a higher rung never lowers it.
  let level: number | undefined;
  if (!allZero) {
    const counted = new Set<StatKey>();
    const steps: number[] = [];
    // R16: Stream known unused makes Pipeline Pro a skipped rung for the level, unless it is the only rung reached.
    const stream = products(s).find((p) => p.name === 'Stream')!.used;
    const streamOff = stream.ok && !stream.value;
    const levelRungs = streamOff && reached.length > 1 ? reached.filter((r) => r.id !== 'pipelinepro') : reached;
    for (const r of levelRungs) {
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

  // Next stop: the rung above; hidden when it can't be ruled out (unconfirmed) or every value is 0.
  const idx = RUNGS.indexOf(rung);
  let next: ArchetypeResult['next'];
  if (idx === RUNGS.length - 1) next = 'done';
  else if (!allZero && entry(RUNGS[idx + 1]!.id, st, s).ok) next = RUNGS[idx + 1];

  // Trail: reached rungs (Stream only when known in use), then the next stop.
  const streamUsed = isTrue(products(s).find((p) => p.name === 'Stream')!.used);
  const trail: ArchetypeResult['trail'] = reached
    .filter((r) => r.id !== 'pipelinepro' || streamUsed)
    .map((r) => ({ stop: r.stop, state: 'reached' as const }));
  if (next && next !== 'done') trail.push({ stop: next.stop, state: 'next' });

  // Bright spots: step 3+ ranked by value ÷ step-3 bar, then fill by value ÷ step-1 bar. Reduced must round to 1%+.
  const cands = KEYS.filter((k) => {
    const x = v[k];
    return x !== undefined && (k === 'reduced' ? x >= 0.5 : x > 0);
  });
  const strong = cands.filter((k) => step(k, v[k]!) >= 3).sort((a, b) => v[b]! / BARS[b][2] - v[a]! / BARS[a][2]);
  const rest = cands.filter((k) => !strong.includes(k)).sort((a, b) => v[b]! / BARS[b][0] - v[a]! / BARS[a][0]);
  const brightSpots = [...strong, ...rest].slice(0, 3).map((k): BrightSpot => {
    const w = windowLabel(k, st[k], s);
    return { key: k, ...display(k, v[k]!), label: LABELS[k].label, ...(w ? { window: w } : {}) };
  });

  return { rung, level, trail, next, brightSpots };
}
