import type { Coverage, Stat, TopItem } from './types';
import { fail, ok } from './types';

type Kind = 'input' | 'output';
type Cfg = Map<string, { disabled: boolean }>;
type Row = Record<string, unknown>;

export interface Merged { name: string; group: string; bytes: number }

const TOP_N = 5;
const AI_TYPES = ['anthropic_compliance', 'anthropic_enterprise_analytics', 'openai', 'openai_compliance_logs', 'bedrock_s3'];
const EXCLUDED: Record<Kind, string[]> = { input: ['datagen', 'collection'], output: ['devnull'] };

const typeOf = (name: string): string => name.split(':')[0];
const stripProto = (name: string): string => name.replace(/:(tcp|udp)$/, '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** Strips :tcp/:udp from names and sums bytes per group|name. Rows without a name are dropped; a missing group becomes ''. */
export function mergeActivity(rows: Row[], kind: Kind): Merged[] {
  const acc = new Map<string, Merged>();
  for (const r of rows) {
    const raw = r[kind];
    if (typeof raw !== 'string' || raw === '') continue;
    const name = stripProto(raw);
    const group = typeof r.worker_group === 'string' ? r.worker_group : '';
    const key = `${group}|${name}`;
    const cur = acc.get(key);
    if (cur) cur.bytes += num(r.bytes);
    else acc.set(key, { name, group, bytes: num(r.bytes) });
  }
  return [...acc.values()];
}

/** The single "counted" predicate: has bytes, not an excluded type, config entry exists and is enabled. */
function isCounted(kind: Kind, name: string, bytes: number, enabled: boolean): boolean {
  return bytes > 0 && enabled && !EXCLUDED[kind].includes(typeOf(name));
}

const topOf = (items: TopItem[]): TopItem[] =>
  [...items].sort((a, b) => b.bytes - a.bytes).slice(0, TOP_N);

/** Sums bytes per name (the same name can be active in several groups). */
function sumByName(items: { name: string; bytes: number }[]): TopItem[] {
  const acc = new Map<string, number>();
  for (const i of items) acc.set(i.name, (acc.get(i.name) ?? 0) + i.bytes);
  return [...acc].map(([id, bytes]) => ({ id, bytes }));
}

export function classifyActivity(
  kind: Kind,
  rows: Row[],
  cfg: Cfg | undefined,
  window: Coverage,
): { active: Stat<number>; top: TopItem[] | undefined; counted: string[] | undefined } {
  if (!cfg) return { active: fail('config'), top: undefined, counted: undefined };
  const counted = mergeActivity(rows, kind).filter((m) => {
    if (m.group === '') return false;
    const entry = cfg.get(`${m.group}|${m.name}`);
    return isCounted(kind, m.name, m.bytes, !!entry && !entry.disabled);
  });
  return {
    active: ok(counted.length, window),
    top: topOf(sumByName(counted)),
    counted: [...new Set(counted.map((m) => m.name))],
  };
}

/** Counted source names whose type is an AI type, deduplicated by name, in first-seen order. */
export function aiSourcesFrom(counted: string[]): string[] {
  return [...new Set(counted.filter((n) => AI_TYPES.includes(typeOf(n))))];
}

/**
 * Monitoring fallback. Rows have no group, so a name counts if any group's config
 * has it enabled. Bytes are time-bucketed and summed per name.
 */
export function topFromMetrics(kind: Kind, json: unknown, cfg: Cfg | undefined): TopItem[] | undefined {
  if (!cfg) return undefined;
  const results = (json as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return undefined;
  const suffixes = new Set<string>();
  for (const [key, v] of cfg) if (!v.disabled) suffixes.add(key.slice(key.indexOf('|') + 1));
  const named = mergeActivity(results as Row[], kind).map((m) => ({
    name: m.name,
    bytes: m.bytes,
  }));
  const counted = sumByName(named).filter((t) => isCounted(kind, t.id, t.bytes, suffixes.has(t.id)));
  return topOf(counted);
}
