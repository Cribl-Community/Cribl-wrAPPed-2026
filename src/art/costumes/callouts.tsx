/*
 * Ian's twelve callout costumes (spec "Callouts" table), one per callout. Each is a layer on the
 * shared rig (Ian.tsx): it draws its parts for the slot it's asked for and nothing for the rest.
 * Always happy, no logos. Rig coordinates: a 400 × 500 frame; `held` parts are drawn around the
 * raised hoof, with up as negative y. Hats stay between the horn bases and above the ears; floaters
 * stay inside the frame (the copy sits only `--ian-gap` away).
 */
import { fill, solid, stroke } from './paint';
import type { CostumeProps, Paint } from './paint';
import { Float, Glyph, Sparkle, Token } from './parts';

/** A pack cube (isometric), `s` wide, its top corner at (x, y). */
function Cube({ x, y, s, top, left, right }: { x: number; y: number; s: number; top: Paint; left: Paint; right: Paint }) {
  const h = s / 2;
  const q = s / 4;
  const d = s * 1.08;
  return (
    <g>
      <path d={`M${x + h} ${y} L${x + s} ${y + q} L${x + h} ${y + h} L${x} ${y + q} Z`} {...solid(top)} />
      <path d={`M${x} ${y + q} L${x + h} ${y + h} L${x + h} ${y + d} L${x} ${y + d - q} Z`} {...solid(left)} />
      <path d={`M${x + h} ${y + h} L${x + s} ${y + q} L${x + s} ${y + d - q} L${x + h} ${y + d} Z`} {...solid(right)} />
      <path d={`M${x} ${y + q} L${x + h} ${y + h} L${x + s} ${y + q} M${x + h} ${y + h} L${x + h} ${y + d}`} {...stroke('line', 3)} />
      <path d={`M${x + h} ${y} L${x + s} ${y + q} L${x + s} ${y + d - q} L${x + h} ${y + d} L${x} ${y + d - q} L${x} ${y + q} Z`} {...stroke('line', 5)} />
    </g>
  );
}

/** A music note: its head at (x, y), stem up the right side, one flag. */
function Note({ x, y, c }: { x: number; y: number; c: Paint }) {
  return (
    <g>
      <path d={`M${x + 8} ${y} L${x + 8} ${y - 36} Q${x + 14} ${y - 26} ${x + 24} ${y - 22}`} {...stroke('line', 9)} />
      <path d={`M${x + 8} ${y} L${x + 8} ${y - 36} Q${x + 14} ${y - 26} ${x + 24} ${y - 22}`} {...stroke(c, 4)} />
      <ellipse cx={x} cy={y} rx="10" ry="7.5" transform={`rotate(-20 ${x} ${y})`} {...fill(c, 3)} />
    </g>
  );
}

/** Two beamed notes, heads at (x, y) and (x + 30, y - 6). */
function Notes({ x, y, c }: { x: number; y: number; c: Paint }) {
  const beam = `M${x + 8} ${y} L${x + 8} ${y - 34} L${x + 38} ${y - 40} L${x + 38} ${y - 6}`;
  return (
    <g>
      <path d={beam} {...stroke('line', 9)} />
      <path d={beam} {...stroke(c, 4)} />
      <ellipse cx={x} cy={y} rx="10" ry="7.5" transform={`rotate(-20 ${x} ${y})`} {...fill(c, 3)} />
      <ellipse cx={x + 30} cy={y - 6} rx="10" ry="7.5" transform={`rotate(-20 ${x + 30} ${y - 6})`} {...fill(c, 3)} />
    </g>
  );
}

/** A chat bubble, its top-left at (x, y), with three typing dots. */
function Bubble({ x, y, c }: { x: number; y: number; c: Paint }) {
  return (
    <g>
      <path d={`M${x + 12} ${y} L${x + 70} ${y} Q${x + 82} ${y} ${x + 82} ${y + 12} L${x + 82} ${y + 34} Q${x + 82} ${y + 46} ${x + 70} ${y + 46} L${x + 26} ${y + 46} L${x + 12} ${y + 58} L${x + 14} ${y + 46} Q${x} ${y + 46} ${x} ${y + 34} L${x} ${y + 12} Q${x} ${y} ${x + 12} ${y} Z`} {...fill(c, 4)} />
      {[20, 41, 62].map((dx) => <circle key={dx} cx={x + dx} cy={y + 23} r="4.5" {...solid('line')} />)}
    </g>
  );
}

/** An app tile floating by. */
const Tile = ({ x, y, c }: { x: number; y: number; c: Paint }) => <rect x={x} y={y} width="30" height="30" rx="8" {...fill(c, 4)} />;

/** Pack Rat: backpack straps over the shoulders, a pack cube in the hoof; more cubes float by. */
export function PackRat({ slot }: CostumeProps) {
  switch (slot) {
    case 'back': return <path d="M134 380 L134 316 Q134 294 160 294 L240 294 Q266 294 266 316 L266 380 Z" {...fill('violet')} />;
    case 'body': return (
      <g>
        <path d="M178 326 L164 492 M222 326 L236 492" {...stroke('line', 22)} />
        <path d="M178 326 L164 492 M222 326 L236 492" {...stroke('violet', 13)} />
        <path d="M170 412 L230 412" {...stroke('line', 12)} />
        <path d="M170 412 L230 412" {...stroke('lime', 5)} />
        <rect x="191" y="404" width="18" height="16" rx="3" {...fill('shade', 3)} />
      </g>
    );
    case 'held': return <Cube x={-28} y={-44} s={56} top="violetsoft" left="horn" right="horndark" />;
    case 'float': return (
      <>
        <Float d={0}><Cube x={40} y={96} s={34} top="violetsoft" left="horn" right="horndark" /></Float>
        <Float d={900}><Cube x={340} y={54} s={26} top="lime" left="violet" right="violetsoft" /></Float>
      </>
    );
    default: return null;
  }
}

/** Inquisitor: an upright cyan magnifying glass; "?" marks float all around. */
export function Inquisitor({ slot }: CostumeProps) {
  switch (slot) {
    case 'held': return (
      <g transform="translate(10,16) rotate(40)">
        <line x1="0" y1="12" x2="0" y2="-24" {...stroke('line', 13)} />
        <line x1="0" y1="10" x2="0" y2="-22" {...stroke('horn', 5)} />
        <circle cx="0" cy="-56" r="29" {...solid('glass')} opacity={0.85} />
        <circle cx="0" cy="-56" r="29" {...stroke('cyan', 8)} />
        <circle cx="0" cy="-56" r="34" {...stroke('line', 3)} />
        <circle cx="0" cy="-56" r="24" {...stroke('line', 2.5)} />
        <path d="M-13 -68 Q-5 -76 6 -73" {...stroke('fur', 4)} />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}><Glyph x={54} y={124} size={58} c="lime">?</Glyph></Float>
        <Float d={600}><Glyph x={200} y={84} size={40} c="cyan">?</Glyph></Float>
        <Float d={1200}><Glyph x={360} y={100} size={46} c="kumquat">?</Glyph></Float>
      </>
    );
    default: return null;
  }
}

/** UI Nerd: round glasses and a mini chart in the hoof; a donut and a sparkline float by. */
export function UiNerd({ slot }: CostumeProps) {
  switch (slot) {
    case 'head': return (
      <g>
        <circle cx="176" cy="198" r="21" {...solid('glass')} opacity={0.22} />
        <circle cx="224" cy="198" r="21" {...solid('glass')} opacity={0.22} />
        <circle cx="176" cy="198" r="21" {...stroke('line', 5)} />
        <circle cx="224" cy="198" r="21" {...stroke('line', 5)} />
        <path d="M196 195 Q200 189 204 195 M155 194 L143 190 M245 194 L257 190" {...stroke('line', 5)} />
        <path d="M166 186 Q171 182 177 182" {...stroke('fur', 3)} opacity={0.8} />
      </g>
    );
    case 'held': return (
      <g transform="translate(-6,-46) rotate(8)">
        <rect x="0" y="0" width="76" height="58" rx="8" {...fill('fur')} />
        <rect x="12" y="34" width="11" height="14" {...solid('horn')} />
        <rect x="31" y="22" width="11" height="26" {...solid('violet')} />
        <rect x="50" y="12" width="11" height="36" {...solid('kumquat')} />
        <path d="M10 48 L66 48" {...stroke('line', 3)} />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}>
          <circle cx="60" cy="110" r="20" {...fill('fur', 4)} />
          <path d="M60 110 L60 90 A20 20 0 0 1 79 116 Z" {...fill('kumquat', 3)} />
          <path d="M60 110 L79 116 A20 20 0 0 1 52 128 Z" {...fill('violet', 3)} />
        </Float>
        <Float d={800}>
          <path d="M326 92 L342 74 L356 84 L378 58" {...stroke('line', 11)} />
          <path d="M326 92 L342 74 L356 84 L378 58" {...stroke('lime', 5)} />
          <circle cx="378" cy="58" r="6" {...fill('lime', 3)} />
        </Float>
      </>
    );
    default: return null;
  }
}

/** Inspector: a detective's fedora and a notebook in the hoof; a pencil and a sparkle float by. */
export function Inspector({ slot }: CostumeProps) {
  switch (slot) {
    case 'head': return (
      <g>
        <ellipse cx="200" cy="144" rx="70" ry="12" {...fill('shade', 5)} />
        <path d="M156 142 C154 106 168 92 200 102 C232 92 246 106 244 142 Z" {...fill('shade')} />
        <path d="M158 128 L242 128" {...stroke('violet', 10)} strokeLinecap="butt" />
        <path d="M184 106 Q200 118 216 106" {...stroke('line', 3)} opacity={0.5} />
      </g>
    );
    case 'held': return (
      <g transform="translate(-12,-38) rotate(-10)">
        <rect x="0" y="0" width="48" height="62" rx="5" {...fill('kumquat')} />
        <rect x="10" y="6" width="32" height="50" rx="3" {...solid('fur')} />
        <path d="M16 18 L36 18 M16 30 L36 30 M16 42 L30 42" {...stroke('line', 3)} opacity={0.6} />
        {[10, 24, 38, 52].map((y) => <circle key={y} cx="2" cy={y} r="4" {...fill('shade', 2.5)} />)}
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}>
          <path d="M44 132 L68 98 L78 105 L54 139 Z" {...fill('lime', 4)} />
          <path d="M68 98 L78 105 L82 99 L72 92 Z" {...fill('kumquat', 4)} />
          <path d="M44 132 L54 139 L40 146 Z" {...fill('fur', 4)} />
        </Float>
        <Float d={900}><Sparkle x={356} y={84} r={16} c="violetsoft" /></Float>
      </>
    );
    default: return null;
  }
}

/** Lord of the Edge: a crown between the horns, a kumquat cape and a scepter. */
export function EdgeLord({ slot }: CostumeProps) {
  switch (slot) {
    case 'back': return <path d="M74 500 C84 408 132 334 176 314 L224 314 C268 334 316 408 326 500 Z" {...fill('kumquat')} />;
    case 'body': return (
      <g>
        <path d="M176 330 Q200 344 224 330" {...stroke('line', 4)} />
        <circle cx="176" cy="330" r="7" {...fill('lime', 3)} />
        <circle cx="224" cy="330" r="7" {...fill('lime', 3)} />
      </g>
    );
    case 'head': return (
      <g>
        <path d="M166 132 L168 92 L185 112 L200 84 L215 112 L232 92 L234 132 Z" {...fill('lime')} />
        <circle cx="200" cy="118" r="6" {...fill('violet', 3)} />
        <circle cx="178" cy="122" r="4" {...solid('cyan')} />
        <circle cx="222" cy="122" r="4" {...solid('cyan')} />
      </g>
    );
    case 'held': return (
      <g transform="translate(6,0) rotate(30)">
        <line x1="0" y1="14" x2="0" y2="-60" {...stroke('line', 10)} />
        <line x1="0" y1="12" x2="0" y2="-58" {...stroke('lime', 4)} />
        <path d="M0 -88 L0 -100 M-6 -94 L6 -94" {...stroke('line', 4)} />
        <circle cx="0" cy="-73" r="14" {...fill('lime')} />
        <circle cx="0" cy="-73" r="5" {...solid('cyan')} />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}><Sparkle x={56} y={110} r={20} c="lime" /></Float>
        <Float d={900}><Sparkle x={354} y={84} r={14} c="lime" /></Float>
      </>
    );
    default: return null;
  }
}

/** Bleating Edge: a "Baaa!" bubble, a rocket in the hoof and sparkles. */
export function Bleating({ slot }: CostumeProps) {
  switch (slot) {
    case 'held': return (
      <g transform="translate(8,6) rotate(30) translate(-14,-84)">
        <path d="M2 50 L-10 66 L2 62 Z M26 50 L38 66 L26 62 Z" {...fill('violet', 4)} />
        <path d="M6 63 Q14 90 22 63 Z" {...solid('kumquat')} />
        <path d="M14 0 C30 14 30 46 26 62 L2 62 C-2 46 -2 14 14 0 Z" {...fill('fur')} />
        <circle cx="14" cy="28" r="7" {...fill('cyan', 4)} />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}>
          <path d="M34 220 L118 220 Q134 220 134 236 L134 258 Q134 274 118 274 L80 274 L62 290 L64 274 L34 274 Q18 274 18 258 L18 236 Q18 220 34 220 Z" {...fill('fur', 5)} />
          <Glyph x={76} y={258} size={28} c="violet">Baaa!</Glyph>
        </Float>
        <Float d={500}><Sparkle x={62} y={112} r={18} c="lime" /></Float>
        <Float d={1100}><Sparkle x={354} y={96} r={14} c="cyan" /></Float>
      </>
    );
    default: return null;
  }
}

/** Speedy Searcher: racing goggles up on the forehead, a lightning bolt, speed lines. */
export function Speedy({ slot }: CostumeProps) {
  switch (slot) {
    case 'head': return (
      <g>
        <path d="M143 160 Q200 146 257 160" {...stroke('line', 16)} />
        <path d="M143 160 Q200 146 257 160" {...stroke('violet', 9)} />
        <circle cx="178" cy="152" r="15" {...fill('cyan', 5)} />
        <circle cx="222" cy="152" r="15" {...fill('cyan', 5)} />
        <path d="M171 146 Q175 142 180 142 M215 146 Q219 142 224 142" {...stroke('fur', 3)} />
      </g>
    );
    case 'held': return <path transform="translate(10,8) rotate(28)" d="M6 -80 L-16 -32 L0 -32 L-8 6 L22 -46 L5 -46 Z" {...fill('lime')} />;
    case 'float': return (
      <>
        <Float d={0}><path d="M24 216 L100 216" {...stroke('cyan', 6)} /></Float>
        <Float d={400}><path d="M44 250 L112 250" {...stroke('fur', 6)} /></Float>
        <Float d={800}><path d="M14 284 L94 284" {...stroke('lime', 6)} /></Float>
      </>
    );
    default: return null;
  }
}

/** Data Conductor: a bow tie and a baton; music notes float by. */
export function Conductor({ slot }: CostumeProps) {
  switch (slot) {
    case 'body': return (
      <g>
        <path d="M200 344 L172 330 L172 358 Z M200 344 L228 330 L228 358 Z" {...fill('kumquat', 4)} />
        <circle cx="200" cy="344" r="8" {...fill('kumquat', 4)} />
      </g>
    );
    case 'held': return (
      <g transform="translate(6,2) rotate(20)">
        <line x1="0" y1="6" x2="40" y2="-72" {...stroke('line', 10)} />
        <line x1="0" y1="6" x2="40" y2="-72" {...stroke('fur', 4)} />
        <circle cx="2" cy="2" r="7" {...fill('shade', 3)} />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}><Note x={50} y={128} c="lime" /></Float>
        <Float d={700}><Note x={190} y={92} c="cyan" /></Float>
        <Float d={1300}><Notes x={334} y={108} c="kumquat" /></Float>
      </>
    );
    default: return null;
  }
}

/** Data Hoarder: a treasure chest in the hoof and a pile of crates; coins float by. */
export function Hoarder({ slot }: CostumeProps) {
  const crate = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width="56" height="46" rx="4" {...fill('horn')} />
      <path d={`M${x + 6} ${y + 15} L${x + 50} ${y + 15} M${x + 6} ${y + 31} L${x + 50} ${y + 31}`} {...stroke('line', 3)} opacity={0.6} />
    </g>
  );
  switch (slot) {
    case 'body': return <g>{[crate(38, 448), crate(96, 448), crate(67, 402)]}</g>;
    case 'held': return (
      <g transform="translate(-30,-40)">
        <rect x="0" y="16" width="60" height="40" rx="4" {...fill('kumquat')} />
        <path d="M0 16 C0 -4 60 -4 60 16 Z" {...fill('kumquat')} />
        <path d="M0 16 L60 16 M14 3 L14 56 M46 3 L46 56" {...stroke('lime', 4)} />
        <rect x="24" y="20" width="12" height="14" rx="2" {...fill('lime', 3)} />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}><Token x={60} y={112} r={14} c="lime" /></Float>
        <Float d={900}><Token x={356} y={78} r={11} c="kumquat" /></Float>
      </>
    );
    default: return null;
  }
}

/** AI Agent: secret-agent sunglasses, an earpiece and an "AI" badge. */
export function AiAgent({ slot }: CostumeProps) {
  switch (slot) {
    case 'head': return (
      <g>
        <path d="M152 186 L194 186 Q199 186 198 192 L194 208 Q192 216 182 216 L164 216 Q154 216 152 206 L150 192 Q150 186 152 186 Z" {...solid('line')} />
        <path d="M206 186 L248 186 Q250 186 250 192 L248 206 Q246 216 236 216 L218 216 Q208 216 206 208 L202 192 Q201 186 206 186 Z" {...solid('line')} />
        <path d="M196 191 L204 191 M152 189 L142 186 M248 189 L258 186" {...stroke('line', 5)} />
        <path d="M160 194 L172 194 M212 194 L224 194" {...stroke('cyan', 3)} opacity={0.85} />
        <path d="M262 204 Q276 212 266 224 Q256 236 270 246 Q280 254 270 266" {...stroke('shade', 4)} />
        <circle cx="262" cy="202" r="6" {...fill('shade', 3)} />
      </g>
    );
    case 'held': return (
      <g transform="translate(-20,-38)">
        <rect x="20" y="-6" width="12" height="10" rx="2" {...fill('shade', 3)} />
        <rect x="0" y="0" width="52" height="58" rx="10" {...fill('violet')} />
        <Glyph x={26} y={38} size={26} c="fur">AI</Glyph>
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}><Sparkle x={60} y={104} r={18} c="lime" /></Float>
        <Float d={900}><Sparkle x={352} y={80} r={14} c="cyan" /></Float>
      </>
    );
    default: return null;
  }
}

/** App Enthusiast: a phone full of app tiles; more tiles float by. */
export function Apps({ slot }: CostumeProps) {
  const tiles: [number, number, Paint][] = [[9, 13, 'horn'], [27, 13, 'violet'], [9, 31, 'kumquat'], [27, 31, 'lime'], [9, 49, 'cyan'], [27, 49, 'violetsoft']];
  switch (slot) {
    case 'held': return (
      <g transform="translate(-18,-50) rotate(8)">
        <rect x="0" y="0" width="48" height="80" rx="10" {...solid('line')} />
        <rect x="5" y="8" width="38" height="62" rx="4" {...solid('fur')} />
        {tiles.map(([x, y, c]) => <rect key={`${x}-${y}`} x={x} y={y} width="12" height="12" rx="3" {...solid(c)} />)}
        <circle cx="24" cy="75" r="2.5" {...solid('fur')} />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}><Tile x={36} y={92} c="kumquat" /></Float>
        <Float d={700}><Tile x={166} y={8} c="violet" /></Float>
        <Float d={1300}><Tile x={336} y={88} c="lime" /></Float>
        <Float d={500}><Tile x={28} y={196} c="cyan" /></Float>
      </>
    );
    default: return null;
  }
}

/** Bot Buddy: a little robot buddy in the hoof; chat bubbles float by. */
export function BotBuddy({ slot }: CostumeProps) {
  switch (slot) {
    case 'held': return (
      <g transform="translate(0,-46)">
        <line x1="28" y1="2" x2="28" y2="-12" {...stroke('line', 4)} />
        <circle cx="28" cy="-16" r="6" {...fill('lime', 3)} />
        <rect x="0" y="2" width="56" height="46" rx="12" {...fill('violet')} />
        <circle cx="17" cy="22" r="6" {...solid('cyan')} />
        <circle cx="39" cy="22" r="6" {...solid('cyan')} />
        <path d="M17 35 Q28 42 39 35" {...stroke('fur', 3)} />
      </g>
    );
    case 'float': return (
      <>
        <Float d={0}><Bubble x={4} y={80} c="cyan" /></Float>
        <Float d={900}><Bubble x={316} y={22} c="lime" /></Float>
      </>
    );
    default: return null;
  }
}
