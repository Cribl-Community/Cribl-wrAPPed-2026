import type { CSSProperties } from 'react';

/** Inline CSS custom properties (and other values React's style type doesn't know) for an element. */
export const vars = (v: Record<string, string | number>) => v as CSSProperties;
