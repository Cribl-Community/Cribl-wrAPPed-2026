/*
 * Ian's five archetype costumes (spec: "Ian's archetype costumes"), one per rung of the ladder. Each
 * is a layer on the shared rig (Ian.tsx): it draws its parts for the slot it's asked for and nothing
 * for the rest. Always happy, no logos. Rig coordinates: a 400 × 500 frame; `held` parts are drawn
 * around the raised hoof, with up as negative y.
 */
import { fill, solid, stroke } from './paint';
import type { CostumeProps } from './paint';
import { Float, Gear, Glyph, Sparkle, Token } from './parts';

/** Plain Ian: no costume, an empty waving hoof. The cover, and the drumroll silhouette. */
export function Plain() {
  return null;
}

/** Pipeline Pro (Stream): a hard hat and a wrench; gears float by. */
export function PipelinePro({ slot }: CostumeProps) {
  switch (slot) {
    case 'head': return (
      <g>
        <path d="M146 142 C146 90 254 90 254 142 Z" {...fill('kumquat')} />
        <path d="M128 146 L272 146 L266 158 L134 158 Z" {...fill('kumquat', 5)} />
        <path d="M200 96 L200 142" {...stroke('line', 4)} />
        <path d="M176 104 L180 142 M224 104 L220 142" {...stroke('line', 3)} opacity={0.45} />
        <path d="M160 118 Q170 104 186 100" {...stroke('fur', 4)} opacity={0.7} />
      </g>
    );
    case 'held': return (
      <g transform="rotate(-20)">
        <rect x="-6" y="-60" width="12" height="64" rx="5" {...fill('shade')} />
        <path d="M-20 -80 a20 20 0 1 0 40 0 l-10 0 l0 10 l-20 0 l0 -10 Z" {...fill('shade')} />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}><Gear x={58} y={110} r={22} c="horn" /></Float>
        <Float d={900}><Gear x={356} y={70} r={15} c="lime" /></Float>
      </>
    );
    default: return null;
  }
}

/** Edge Ranger (Edge): a ranger hat and a little compass; pine-topped peaks float by. */
export function EdgeRanger({ slot }: CostumeProps) {
  const peak = (x: number, y: number, s: number, c: 'horndark' | 'horn') => (
    <g>
      <path d={`M${x} ${y - s} L${x + s * 0.9} ${y + s * 0.6} L${x - s * 0.9} ${y + s * 0.6} Z`} {...fill(c, 4)} />
      <path d={`M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.45} L${x - s * 0.3} ${y - s * 0.45} Z`} {...solid('fur')} />
    </g>
  );
  switch (slot) {
    case 'head': return (
      <g>
        <ellipse cx="200" cy="146" rx="96" ry="16" {...fill('horndark')} />
        <path d="M152 144 C152 96 170 90 200 104 C230 90 248 96 248 144 Z" {...fill('horndark')} />
        <path d="M154 132 L246 132" {...stroke('lime', 9)} strokeLinecap="butt" />
        <path d="M200 104 L200 120" {...stroke('line', 3)} opacity={0.5} />
      </g>
    );
    case 'held': return (
      <g transform="translate(0,-40)">
        <rect x="-6" y="-42" width="12" height="12" rx="3" {...fill('shade', 4)} />
        <circle cx="0" cy="0" r="30" {...fill('fur')} />
        <circle cx="0" cy="0" r="22" {...stroke('horn', 3)} />
        <path d="M0 -18 L7 0 L0 18 L-7 0 Z" {...fill('kumquat', 3)} />
        <path d="M0 0 L7 0 L0 18 L-7 0 Z" {...solid('horndark')} />
        <circle cx="0" cy="0" r="3" {...solid('line')} />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}>{peak(56, 112, 22, 'horndark')}</Float>
        <Float d={800}>{peak(356, 72, 16, 'horn')}</Float>
      </>
    );
    default: return null;
  }
}

/** Data Sleuth (Search): a deerstalker cap and a magnifying glass; "?" and "!" float by. */
export function DataSleuth({ slot }: CostumeProps) {
  switch (slot) {
    case 'head': return (
      <g>
        <path d="M140 148 C140 94 260 94 260 148 Z" {...fill('violet')} />
        <path d="M170 104 L170 148 M200 97 L200 148 M230 104 L230 148 M144 122 L256 122 M141 138 L259 138" {...stroke('violetsoft', 3)} opacity={0.7} />
        <path d="M140 148 L114 140 L132 162 Z M260 148 L286 140 L268 162 Z" {...fill('violet', 4)} />
        <path d="M190 99 Q200 82 210 99" {...stroke('line', 5)} />
      </g>
    );
    case 'held': return (
      <g>
        <line x1="0" y1="10" x2="0" y2="-26" {...stroke('line', 12)} />
        <line x1="0" y1="10" x2="0" y2="-26" {...stroke('kumquat', 5)} />
        <circle cx="0" cy="-54" r="28" {...solid('glass')} opacity={0.8} />
        <circle cx="0" cy="-54" r="28" {...stroke('violet', 8)} />
        <circle cx="0" cy="-54" r="32" {...stroke('line', 3)} />
        <path d="M-12 -66 Q-4 -74 6 -70" {...stroke('fur', 4)} />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}><Glyph x={56} y={128} size={52} c="violetsoft">?</Glyph></Float>
        <Float d={900}><Glyph x={360} y={84} size={44} c="lime">!</Glyph></Float>
      </>
    );
    default: return null;
  }
}

/** Token Tamer (AI and apps): a lion-tamer jacket and a whip of glowing tokens. */
export function TokenTamer({ slot }: CostumeProps) {
  switch (slot) {
    case 'body': return (
      <g>
        <path d="M108 500 C108 410 140 352 172 322 L200 380 L228 322 C260 352 292 410 292 500 Z" {...fill('kumquat')} />
        <path d="M172 322 L186 400 L200 380 Z M228 322 L214 400 L200 380 Z" {...fill('lime', 4)} />
        <path d="M120 470 L154 470 M246 470 L280 470" {...stroke('lime', 6)} />
        {[420, 452, 484].map((y) => <circle key={y} cx="200" cy={y} r="6" {...fill('lime', 3)} />)}
      </g>
    );
    case 'head': return (
      <g>
        <path d="M158 140 L164 92 L236 92 L242 140 Z" {...fill('line')} />
        <path d="M162 124 L238 124" {...stroke('kumquat', 9)} strokeLinecap="butt" />
        <ellipse cx="200" cy="142" rx="64" ry="10" {...fill('line', 5)} />
      </g>
    );
    case 'held': return (
      <g>
        {/* The handle, then the lash curling up and out, strung with glowing tokens. */}
        <line x1="0" y1="10" x2="0" y2="-30" {...stroke('line', 12)} />
        <line x1="0" y1="8" x2="0" y2="-28" {...stroke('kumquat', 5)} />
        <path d="M0 -30 C8 -80 -34 -110 -8 -150 C10 -178 44 -170 50 -146" {...stroke('line', 7)} />
        <path d="M0 -30 C8 -80 -34 -110 -8 -150 C10 -178 44 -170 50 -146" {...stroke('shade', 3)} />
        <Token x={-12} y={-92} r={9} c="lime" />
        <Token x={-6} y={-150} r={9} c="cyan" />
        <Token x={50} y={-146} r={10} c="kumquat" />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}><Token x={58} y={112} r={16} c="lime" /></Float>
        <Float d={600}><Token x={104} y={48} r={11} c="cyan" /></Float>
        <Float d={1200}><Token x={364} y={40} r={13} c="kumquat" /></Float>
      </>
    );
    default: return null;
  }
}

/** Telemetry Titan (Detect and notebooks): armored shoulder pads and a cape, with a radar dish. */
export function Titan({ slot }: CostumeProps) {
  switch (slot) {
    case 'back': return <path d="M74 500 C84 408 132 334 176 314 L224 314 C268 334 316 408 326 500 Z" {...fill('violet')} />;
    case 'body': return (
      <g>
        <path d="M118 394 C124 350 150 328 178 322 L186 362 C160 368 140 382 128 406 Z" {...fill('shade')} />
        <path d="M282 394 C276 350 250 328 222 322 L214 362 C240 368 260 382 272 406 Z" {...fill('shade')} />
        <path d="M134 380 L156 352 M266 380 L244 352" {...stroke('line', 3)} opacity={0.45} />
        <circle cx="200" cy="350" r="12" {...fill('cyan', 4)} />
      </g>
    );
    case 'held': return (
      <g transform="translate(0,-44) rotate(-25)">
        <line x1="0" y1="44" x2="0" y2="6" {...stroke('line', 8)} />
        <path d="M-34 0 A34 34 0 0 0 34 0 Z" {...fill('fur')} />
        <path d="M-22 6 A24 24 0 0 0 22 6" {...stroke('horn', 3)} />
        <line x1="0" y1="0" x2="0" y2="-26" {...stroke('line', 4)} />
        <circle cx="0" cy="-30" r="7" {...fill('cyan', 3)} />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}><Sparkle x={56} y={110} r={20} c="cyan" /></Float>
        <Float d={900}>
          {/* Radar pings, off the dish */}
          <path d="M341 141 A40 40 0 0 1 373 173 M345 119 A62 62 0 0 1 395 169" {...stroke('cyan', 5)} opacity={0.8} />
        </Float>
      </>
    );
    default: return null;
  }
}
