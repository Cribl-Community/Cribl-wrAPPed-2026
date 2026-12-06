import type { CSSProperties } from 'react';
import { H, W } from './graph';
import type { Pt } from './graph';

/** A glowing end dot over the SVG, placed in percent so it stays round. */
export default function Tip({ at, color, faint = false }: { at: Pt | undefined; color: string; faint?: boolean }) {
  if (!at) return null;
  const style = { left: `${(at[0] / W) * 100}%`, top: `${(at[1] / H) * 100}%`, '--tip': color } as CSSProperties;
  return <span className={faint ? 'bd-tip bd-tip-faint loop' : 'bd-tip loop'} style={style} />;
}
