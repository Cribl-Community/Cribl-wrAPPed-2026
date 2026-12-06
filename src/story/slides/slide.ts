import type { CSSProperties } from 'react';
import type { Story } from '../model';

export type StoryOk = Extract<Story, { kind: 'story' }>;

export interface SlideProps {
  story: StoryOk;
  /** The id the slide's heading carries; it labels the section (see Shell). */
  headingId: string;
}

/**
 * Build order within a slide (motion brief): step `s` starts `s × --step-gap` after the slide
 * arrives; `k` staggers items inside one step (stats, list rows).
 */
export const at = (s: number, k = 0): CSSProperties => ({ '--s': s, '--j': k }) as CSSProperties;
