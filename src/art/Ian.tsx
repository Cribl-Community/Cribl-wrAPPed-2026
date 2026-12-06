import type { ReactNode } from 'react';
import { COSTUMES } from './costumes';
import type { Costume } from './costumes';
import type { CostumeProps } from './costumes/paint';
import { fill, solid, stroke } from './costumes/paint';
import './ian.css';

export type { Costume } from './costumes';

interface IanProps {
  costume: Costume;
  /** The accessible name; the whole picture is one image. */
  label: string;
  className?: string;
  /** `silhouette`: one fixed violet fill with glowing edges and a tremble (the drumroll). */
  variant?: 'color' | 'silhouette';
  /** Extra floating marks, drawn with the costume's (hidden from assistive tech). */
  floaters?: ReactNode;
}

/**
 * Ian the goat (spec "Art plan"): a front-facing bust drawn in code, so the design team can swap the
 * rig. White fur with a dark-teal outline, two-tone teal horns, teal inner ears and beard, a happy
 * blinking face and one raised arm that waves and holds the costume's prop. No logos. Each costume
 * is a layer (costumes/): the rig asks it for its parts at each depth.
 *
 * Motion (ian.css, motion brief): springs in when its slide arrives and has its own exit; bobs,
 * waves, blinks and floats on `.loop` parts, so pause freezes them and reduced motion keeps him
 * still. No background and no filters in the SVG, so nothing paints a box behind him.
 */
export default function Ian({ costume, label, className, variant = 'color', floaters }: IanProps) {
  const C = COSTUMES[costume] ?? COSTUMES.plain!;
  const at = (slot: CostumeProps['slot']) => <C slot={slot} />;
  const mono = variant === 'silhouette';
  const bust = (
    <g className="ian-bob loop">
      {at('back')}
      {/* Body (owner, 2026-12-04: no logo chest marks) */}
      <path d="M108 500 C108 410 140 352 172 322 L228 322 C260 352 292 410 292 500 Z" {...fill('fur')} />
      <path d="M150 380 C160 420 166 460 168 500" {...stroke('shade', 5)} />
      {at('body')}
      {/* Horns: two-tone teal */}
      <path d="M170 132 C152 86 124 58 96 50 C118 72 136 104 152 146 Z" {...fill('horn')} />
      <path d="M230 132 C248 86 276 58 304 50 C282 72 264 104 248 146 Z" {...fill('horndark')} />
      {/* Ears, teal inside */}
      <path d="M150 166 C122 150 92 154 76 172 C94 188 126 188 152 182 Z" {...fill('fur')} />
      <path d="M138 170 C118 164 100 166 92 172 C106 179 124 180 140 177 Z" {...solid('teal')} />
      <path d="M250 166 C278 150 308 154 324 172 C306 188 274 188 248 182 Z" {...fill('fur')} />
      <path d="M262 170 C282 164 300 166 308 172 C294 179 276 180 260 177 Z" {...solid('teal')} />
      {/* Head and happy face */}
      <path d="M200 118 C240 118 262 140 262 176 C262 216 248 250 232 280 C224 296 214 304 200 304 C186 304 176 296 168 280 C152 250 138 216 138 176 C138 140 160 118 200 118 Z" {...fill('fur')} />
      <ellipse cx="200" cy="282" rx="26" ry="17" {...solid('muzzle')} />
      <circle cx="160" cy="232" r="10" {...solid('blush')} opacity={0.22} />
      <circle cx="240" cy="232" r="10" {...solid('blush')} opacity={0.22} />
      <path d="M190 276 q2 4 0 7 M210 276 q-2 4 0 7" {...stroke('line', 4)} />
      <path d="M186 292 Q200 304 214 292" {...stroke('line', 4)} />
      {/* Beard, teal */}
      <path d="M190 303 L210 303 L200 330 Z" {...fill('teal', 4)} />
      {/* Eyes, blinking */}
      <g className="ian-eyes loop">
        <ellipse cx="176" cy="198" rx="10" ry="13" {...solid('line')} />
        <ellipse cx="224" cy="198" rx="10" ry="13" {...solid('line')} />
        <circle cx="179" cy="193" r="3.5" {...solid('fur')} />
        <circle cx="227" cy="193" r="3.5" {...solid('fur')} />
      </g>
      {at('head')}
      {/* The raised arm waves from the shoulder, holding the costume's prop at the hoof. */}
      <g className="ian-arm loop">
        <path d="M262 362 C300 342 318 302 320 262 L348 266 C346 312 322 372 282 396 Z" {...fill('fur')} />
        {at('arm')}
        <g className="ian-held" transform="translate(334,250)">{at('held')}</g>
        <ellipse cx="334" cy="262" rx="17" ry="12" {...solid('line')} />
      </g>
    </g>
  );
  return (
    <svg
      className={['ian', mono ? 'ian-mono' : '', className ?? ''].filter(Boolean).join(' ')}
      viewBox="0 0 400 500"
      role="img"
      aria-label={label}
      data-costume={costume}
      focusable="false"
    >
      <g className="ian-floaters" aria-hidden="true">
        {mono ? null : at('float')}
        {floaters}
      </g>
      {mono ? <g className="ian-tremble loop">{bust}</g> : bust}
    </svg>
  );
}
