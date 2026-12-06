import { and, isTrue, isZero, len, minWindow, not } from './logic';
import { streamAiUsed } from './products';
import type { Stat, WrappedStats } from '../data/types';

export interface ExploreItem {
  id: 'search' | 'edge' | 'lake' | 'apps' | 'guard' | 'detect' | 'streamai';
  name: string;
  line: string;
  docs: string;
  learn: string;
  windowDays?: number;
}

type Rule = { item: Omit<ExploreItem, 'windowDays'>; shows: Stat<boolean>; inputs: Stat<unknown>[] };

/** Each item needs every input confirmed (isZero and not fail on unconfirmed or failed reads). Spec order. */
export function explore(s: WrappedStats): ExploreItem[] {
  const rules: Rule[] = [
    {
      item: { id: 'search', name: 'Cribl Search', line: 'Search your data where it lives, without moving it first.', learn: 'https://cribl.io/products/search/', docs: 'https://docs.cribl.io/search/' },
      shows: and(isZero(s.searchesRun), isZero(s.dashboards)), inputs: [s.searchesRun, s.dashboards],
    },
    {
      item: { id: 'edge', name: 'Cribl Edge', line: 'Collect and shape data right on your hosts, at the edge.', learn: 'https://cribl.io/products/edge/', docs: 'https://docs.cribl.io/edge/' },
      shows: isZero(s.edgeNodes), inputs: [s.edgeNodes],
    },
    {
      item: { id: 'lake', name: 'Cribl Lake and Lakehouse engines', line: 'Keep full-fidelity data cheaply, and search it fast with a Lakehouse engine.', learn: 'https://cribl.io/products/lake/', docs: 'https://docs.cribl.io/lake/' },
      shows: and(isZero(s.lakeDatasets), isZero(s.lakehouses), isZero(len(s.lakehouseSearched))), inputs: [s.lakeDatasets, s.lakehouses, s.lakehouseSearched],
    },
    {
      item: { id: 'apps', name: 'Cribl Apps', line: 'Add apps built for Cribl, right inside your workspace.', learn: 'https://cribl.io/products/apps/', docs: 'https://docs.cribl.io/apps/' },
      shows: isZero(len(s.appsOpened)), inputs: [s.appsOpened],
    },
    {
      item: { id: 'guard', name: 'Cribl Guard', line: 'Find and mask sensitive data before it lands anywhere.', learn: 'https://cribl.io/resources/op/cribl-guard/', docs: 'https://docs.cribl.io/stream/guard-function/#guard' },
      shows: not(s.guard), inputs: [s.guard],
    },
    {
      item: { id: 'detect', name: 'Cribl Detect', line: 'Turn your data into detections without another tool.', learn: 'https://cribl.io/products/detect/', docs: 'https://docs.cribl.io/detect/' },
      shows: not(s.detect), inputs: [s.detect],
    },
    {
      item: { id: 'streamai', name: 'Cribl Stream AI', line: 'Let AI help build and tune your pipelines.', learn: 'https://cribl.io/products/streamai/', docs: 'https://docs.cribl.io/stream-ai/' },
      shows: not(streamAiUsed(s)), inputs: [s.aiEnabled, s.streamAiGroup],
    },
  ];
  return rules
    .filter((r) => isTrue(r.shows))
    .map((r) => {
      const windowDays = minWindow(...r.inputs);
      return windowDays === undefined ? r.item : { ...r.item, windowDays };
    });
}
