import type { PackSource } from './types';

/** Where a pack came from, from its `source` and `author`. `group:` sources are inherited copies. */
export function packSource(p: { source?: string; author?: string }): PackSource | 'inherited' {
  const src = String(p.source ?? '');
  if (src.startsWith('group:')) return 'inherited';
  if (/packs\.cribl\.io|marketplace\.cribl\.io|github/i.test(src)) return 'dispensary';
  if (/\.crbl$/i.test(src)) return 'file';
  if (String(p.author ?? '') === 'Cribl, Inc.') return 'preinstalled';
  return 'built';
}
