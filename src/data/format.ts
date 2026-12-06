import type { Coverage } from './types';

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];

/** Decimal (1000-based) units; 1 decimal below 100, else none. */
export function formatBytes(n: number): { value: string; unit: string } {
  let v = Math.max(0, n);
  let i = 0;
  while (v >= 1000 && i < BYTE_UNITS.length - 1) {
    v /= 1000;
    i++;
  }
  if (i > 0 && v.toFixed(1) === '1000.0' && i < BYTE_UNITS.length - 1) {
    v /= 1000;
    i++;
  }
  return { value: v < 100 ? v.toFixed(1) : v.toFixed(0), unit: BYTE_UNITS[i] };
}

const scaled = (v: number): string => (v < 100 ? v.toFixed(1).replace(/\.0$/, '') : v.toFixed(0));

export function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${scaled(n / 1_000_000)}M`;
  if (n >= 1_000) return `${scaled(n / 1_000)}K`;
  return String(Math.round(n));
}

/**
 * The label for a short window ("12 days", "1 day"); undefined for a full 30 days or no window.
 * Under one day of coverage reads "24 hours": it is still a window, never the full 30 days.
 */
export function formatWindow(w?: Coverage): string | undefined {
  if (!w || w.days >= 30) return undefined;
  if (w.days < 1) return '24 hours';
  return w.days === 1 ? '1 day' : `${w.days} days`;
}

/** Cloud workspace name: first dash-separated part of the host label, only for *.cribl.cloud. */
export function workspaceFromApiUrl(url: string): string | undefined {
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return undefined;
  }
  if (!host.endsWith('.cribl.cloud')) return undefined;
  return host.split('.')[0].split('-')[0] || undefined;
}
