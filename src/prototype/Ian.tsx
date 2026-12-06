// THROWAWAY PROTOTYPE: a code-built Ian the goat (new art, drawn from the community references in
// inspiration/ian, which are reference only). One rig, a costume per callout. Ian always looks happy.
import type { ReactNode } from 'react';

const O = '#16343F'; // outline
const W = '#F7FBFB'; // fur
const SH = '#DCE4E8'; // shade
const T1 = '#6CCBCB'; // light teal
const T2 = '#3E8C86'; // dark teal
const LIME = '#DDFF87', KUM = '#FF6600', VIO = '#5955FF', CY = '#00FFFF';

export type Costume =
  | 'packrat' | 'inquisitor' | 'uinerd' | 'inspector' | 'edgelord'
  | 'bleating' | 'speedy' | 'conductor' | 'hoarder' | 'aiagent' | 'apps' | 'sidekick'
  // Archetypes (design doc, owner 2026-12-05): one costume per rung of the ladder.
  | 'pipelinepro' | 'edgeranger' | 'datasleuth' | 'tokentamer' | 'titan'
  // Plain Ian, no costume (the drumroll silhouette, which must not spoil the archetype).
  | 'plain';

const line = { stroke: O, strokeWidth: 6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

// Held at the raised hoof (334, 250). Drawn around the origin.
const HELD: Partial<Record<Costume, ReactNode>> = {
  packrat: (
    <g transform="translate(-26,-64)">
      <path d="M26 0 L52 13 L52 43 L26 56 L0 43 L0 13 Z" fill={T1} {...line} />
      <path d="M0 13 L26 26 L52 13 M26 26 L26 56" fill="none" {...line} strokeWidth={4} />
      <path d="M26 0 L52 13 L26 26 L0 13 Z" fill="#A6E6E6" {...line} strokeWidth={4} />
    </g>
  ),
  inquisitor: (
    <g>
      <line x1="0" y1="10" x2="0" y2="-26" {...line} strokeWidth={10} />
      <circle cx="0" cy="-54" r="28" fill="#BFFFFF" fillOpacity="0.75" {...line} />
      <path d="M-12 -66 Q-4 -74 6 -70" fill="none" stroke={W} strokeWidth={4} strokeLinecap="round" />
    </g>
  ),
  uinerd: (
    <g transform="translate(-10,-70) rotate(8)">
      <rect x="0" y="0" width="72" height="54" rx="8" fill={W} {...line} />
      <rect x="12" y="30" width="10" height="14" fill={T1} />
      <rect x="28" y="20" width="10" height="24" fill={VIO} />
      <rect x="44" y="10" width="10" height="34" fill={KUM} />
    </g>
  ),
  inspector: (
    <g transform="translate(-14,-66) rotate(-10)">
      <rect x="0" y="0" width="46" height="60" rx="5" fill={KUM} {...line} />
      <line x1="10" y1="16" x2="36" y2="16" stroke={W} strokeWidth={4} strokeLinecap="round" />
      <line x1="10" y1="28" x2="36" y2="28" stroke={W} strokeWidth={4} strokeLinecap="round" />
      <line x1="10" y1="40" x2="28" y2="40" stroke={W} strokeWidth={4} strokeLinecap="round" />
    </g>
  ),
  edgelord: (
    <g>
      <line x1="0" y1="14" x2="0" y2="-62" {...line} strokeWidth={9} />
      <line x1="0" y1="14" x2="0" y2="-62" stroke={LIME} strokeWidth={3} strokeLinecap="round" />
      <circle cx="0" cy="-72" r="14" fill={LIME} {...line} />
    </g>
  ),
  bleating: (
    <g transform="rotate(30) translate(-14,-82)">
      <path d="M14 0 C30 14 30 46 26 62 L2 62 C-2 46 -2 14 14 0 Z" fill={W} {...line} />
      <circle cx="14" cy="28" r="7" fill={CY} {...line} strokeWidth={4} />
      <path d="M2 50 L-10 66 L2 62 Z M26 50 L38 66 L26 62 Z" fill={VIO} {...line} strokeWidth={4} />
      <path className="ian-flame" d="M6 64 Q14 92 22 64 Z" fill={KUM} />
    </g>
  ),
  speedy: (
    <path d="M6 -78 L-16 -30 L0 -30 L-8 6 L20 -44 L4 -44 Z" fill={LIME} {...line} />
  ),
  conductor: (
    <g>
      <line x1="0" y1="6" x2="40" y2="-70" {...line} strokeWidth={10} />
      <line x1="0" y1="6" x2="40" y2="-70" stroke={W} strokeWidth={4} strokeLinecap="round" />
    </g>
  ),
  hoarder: (
    <g transform="translate(-28,-58)">
      <rect x="0" y="12" width="56" height="40" rx="4" fill={KUM} {...line} />
      <path d="M0 12 C0 -4 56 -4 56 12 Z" fill="#FF8A3D" {...line} />
      <rect x="22" y="18" width="12" height="14" rx="2" fill={LIME} {...line} strokeWidth={3} />
    </g>
  ),
  apps: (
    <g transform="translate(-22,-78) rotate(8)">
      <rect x="0" y="0" width="46" height="76" rx="9" fill={O} />
      <rect x="5" y="8" width="36" height="56" rx="4" fill={W} />
      <rect x="9" y="12" width="12" height="12" rx="3" fill={T1} />
      <rect x="25" y="12" width="12" height="12" rx="3" fill={VIO} />
      <rect x="9" y="28" width="12" height="12" rx="3" fill={KUM} />
      <rect x="25" y="28" width="12" height="12" rx="3" fill={LIME} />
      <rect x="9" y="44" width="12" height="12" rx="3" fill={CY} />
    </g>
  ),
  sidekick: (
    <g transform="translate(-26,-74)">
      <line x1="26" y1="2" x2="26" y2="-12" {...line} strokeWidth={4} />
      <circle cx="26" cy="-15" r="6" fill={LIME} {...line} strokeWidth={3} />
      <rect x="0" y="2" width="52" height="44" rx="12" fill={VIO} {...line} />
      <circle cx="16" cy="22" r="6" fill={CY} />
      <circle cx="36" cy="22" r="6" fill={CY} />
      <path d="M16 34 Q26 40 36 34" fill="none" stroke={W} strokeWidth={3} strokeLinecap="round" />
    </g>
  ),
  aiagent: (
    <g transform="translate(-24,-62)">
      <rect x="0" y="0" width="48" height="56" rx="10" fill={VIO} {...line} />
      <text x="24" y="36" textAnchor="middle" fill={W} style={{ font: '800 22px "Space Grotesk", system-ui, sans-serif' }}>AI</text>
    </g>
  ),
  pipelinepro: (
    <g transform="rotate(-20)">
      <rect x="-6" y="-60" width="12" height="62" rx="4" fill={SH} {...line} />
      <path d="M-20 -78 a20 20 0 1 0 40 0 l-10 0 l0 10 l-20 0 l0 -10 Z" fill={SH} {...line} />
    </g>
  ),
  edgeranger: (
    <g transform="translate(0,-40)">
      <circle cx="0" cy="0" r="30" fill={W} {...line} />
      <circle cx="0" cy="0" r="22" fill="none" stroke={T1} strokeWidth={3} />
      <path d="M0 -18 L7 0 L0 18 L-7 0 Z" fill={KUM} stroke={O} strokeWidth={3} strokeLinejoin="round" />
      <path d="M0 0 L7 0 L0 18 L-7 0 Z" fill={T2} />
    </g>
  ),
  datasleuth: (
    <g>
      <line x1="0" y1="10" x2="0" y2="-26" {...line} strokeWidth={10} />
      <circle cx="0" cy="-54" r="28" fill="#D9D8FF" fillOpacity="0.8" stroke={VIO} strokeWidth={8} />
      <circle cx="0" cy="-54" r="28" fill="none" stroke={O} strokeWidth={3} />
      <path d="M-12 -66 Q-4 -74 6 -70" fill="none" stroke={W} strokeWidth={4} strokeLinecap="round" />
    </g>
  ),
  tokentamer: (
    <g>
      <line x1="0" y1="10" x2="0" y2="-60" {...line} strokeWidth={9} />
      <line x1="0" y1="10" x2="0" y2="-60" stroke={KUM} strokeWidth={3} strokeLinecap="round" />
      <circle cx="0" cy="-70" r="12" fill={LIME} {...line} strokeWidth={4} />
    </g>
  ),
  titan: (
    <g transform="translate(0,-44) rotate(-25)">
      <line x1="0" y1="44" x2="0" y2="6" {...line} strokeWidth={8} />
      <path d="M-34 0 A34 34 0 0 0 34 0 Z" fill={W} {...line} />
      <line x1="0" y1="0" x2="0" y2="-26" stroke={O} strokeWidth={4} />
      <circle cx="0" cy="-30" r="7" fill={CY} {...line} strokeWidth={3} />
    </g>
  ),
};

function Floaters({ c }: { c: Costume }) {
  const txt = (x: number, y: number, s: string, fill: string, size: number, d: number) => (
    <text key={`${x}${y}`} className="ian-float" x={x} y={y} fill={fill} style={{ font: `800 ${size}px "Space Grotesk", system-ui, sans-serif`, ['--d' as string]: `${d}ms` }}>{s}</text>
  );
  switch (c) {
    case 'inquisitor': return <>{txt(40, 110, '?', LIME, 54, 0)}{txt(86, 60, '?', CY, 38, 600)}{txt(300, 120, '?', KUM, 44, 1200)}</>;
    case 'conductor': return <>{txt(44, 120, '♪', LIME, 50, 0)}{txt(92, 70, '♫', CY, 44, 700)}{txt(300, 110, '♪', KUM, 40, 1300)}</>;
    case 'aiagent':
    case 'bleating': return (
      <>
        {c === 'bleating' && (
          <g className="ian-float" style={{ ['--d' as string]: '0ms' }}>
            <path d="M20 224 h96 a16 16 0 0 1 16 16 v26 l18 16 l-22 -2 a16 16 0 0 1 -12 6 h-96 a16 16 0 0 1 -16 -16 v-30 a16 16 0 0 1 16 -16 Z" fill={W} {...line} />
            <text x="68" y="266" textAnchor="middle" fill={O} style={{ font: '800 28px "Space Grotesk", system-ui, sans-serif' }}>Baaa!</text>
          </g>
        )}
        {txt(c === 'bleating' ? 40 : 60, 100, '✦', LIME, 40, 400)}{txt(300, c === 'bleating' ? 120 : 80, '✦', CY, 30, 1100)}
      </>
    );
    case 'speedy': return (
      <g className="ian-speed">
        <line x1="20" y1="200" x2="100" y2="200" stroke={CY} strokeWidth={6} strokeLinecap="round" />
        <line x1="40" y1="236" x2="110" y2="236" stroke={W} strokeWidth={6} strokeLinecap="round" />
        <line x1="10" y1="272" x2="96" y2="272" stroke={LIME} strokeWidth={6} strokeLinecap="round" />
      </g>
    );
    case 'sidekick': return (
      <>
        {([[30, 70, CY, 0], [298, -6, LIME, 900]] as [number, number, string, number][]).map(([x, y, f, d]) => (
          <g key={x} className="ian-float" style={{ ['--d' as string]: `${d}ms` }}>
            <path d={`M${x} ${y} h70 a12 12 0 0 1 12 12 v22 a12 12 0 0 1 -12 12 h-46 l-14 12 l2 -12 h-12 a12 12 0 0 1 -12 -12 v-22 a12 12 0 0 1 12 -12 Z`} fill={f} {...line} strokeWidth={4} />
            <circle cx={x + 20} cy={y + 23} r="4" fill={O} /><circle cx={x + 35} cy={y + 23} r="4" fill={O} /><circle cx={x + 50} cy={y + 23} r="4" fill={O} />
          </g>
        ))}
      </>
    );
    case 'uinerd': return <>{txt(50, 110, '▲', T1, 30, 0)}{txt(300, 100, '●', VIO, 24, 800)}</>;
    case 'apps': return (
      <>
        {([[40, 90, KUM, 0], [150, 12, VIO, 700], [292, 96, LIME, 1300], [30, 200, CY, 500]] as [number, number, string, number][]).map(([x, y, f, d]) => (
          <rect key={`${x}${y}`} className="ian-float" x={x} y={y} width="30" height="30" rx="8" fill={f} stroke={O} strokeWidth={4} style={{ ['--d' as string]: `${d}ms` }} />
        ))}
      </>
    );
    case 'edgelord': return <>{txt(50, 110, '✦', LIME, 40, 0)}{txt(310, 90, '✦', LIME, 28, 900)}</>;
    case 'pipelinepro': return <>{txt(44, 110, '⚙', T1, 46, 0)}{txt(300, 120, '⚙', LIME, 34, 900)}</>;
    case 'edgeranger': return <>{txt(48, 110, '▲', T2, 34, 0)}{txt(300, 120, '▲', T1, 26, 800)}</>;
    case 'datasleuth': return <>{txt(44, 110, '?', VIO, 50, 0)}{txt(300, 118, '!', LIME, 46, 900)}</>;
    case 'tokentamer': return (
      <>
        {([[40, 96, LIME, 0], [100, 40, CY, 600], [290, 110, KUM, 1200]] as [number, number, string, number][]).map(([x, y, f, d]) => (
          <g key={x} className="ian-float" style={{ ['--d' as string]: `${d}ms` }}>
            <circle cx={x} cy={y} r="18" fill={f} {...line} strokeWidth={4} />
            <text x={x} y={y + 7} textAnchor="middle" fill={O} style={{ font: '800 20px "Space Grotesk", system-ui, sans-serif' }}>T</text>
          </g>
        ))}
      </>
    );
    case 'titan': return <>{txt(44, 110, '✦', CY, 42, 0)}{txt(306, 100, '✦', VIO, 32, 900)}</>;
    default: return null;
  }
}

export function Ian({ costume, label }: { costume: Costume; label: string }) {
  const c = costume;
  return (
    <svg className="ian" viewBox="0 0 400 500" role="img" aria-label={label}>
      <Floaters c={c} />
      <g className="ian-bob">
        {/* Cape (behind everything) */}
        {c === 'edgelord' && <path d="M78 500 C88 410 134 338 176 316 L224 316 C266 338 312 410 322 500 Z" fill={KUM} {...line} />}
        {c === 'titan' && <path d="M78 500 C88 410 134 338 176 316 L224 316 C266 338 312 410 322 500 Z" fill={VIO} {...line} />}
        {/* Body (owner, 2026-12-04: no logo chest marks) */}
        <path d="M108 500 C108 410 140 352 172 322 L228 322 C260 352 292 410 292 500 Z" fill={W} {...line} />
        {/* Crates at Ian's feet */}
        {c === 'hoarder' && (
          <g>
            {[[54, 444], [110, 444], [82, 398]].map(([x, y]) => (
              <g key={`${x}${y}`}>
                <rect x={x} y={y} width="56" height="48" rx="4" fill={T1} {...line} />
                <path d={`M${x + 8} ${y + 16} h40 M${x + 8} ${y + 32} h40`} stroke={O} strokeWidth={3} />
              </g>
            ))}
          </g>
        )}
        {/* Backpack straps */}
        {c === 'packrat' && <path d="M174 326 L160 480 M226 326 L240 480" stroke={VIO} strokeWidth={16} strokeLinecap="round" />}
        {/* Bow tie */}
        {c === 'conductor' && (
          <g>
            <path d="M200 330 L170 314 L170 346 Z M200 330 L230 314 L230 346 Z" fill={KUM} {...line} strokeWidth={4} />
            <circle cx="200" cy="330" r="8" fill={KUM} {...line} strokeWidth={4} />
          </g>
        )}
        {/* Token Tamer: ringmaster jacket with lapels and buttons */}
        {c === 'tokentamer' && (
          <g>
            <path d="M108 500 C108 410 140 352 172 322 L200 380 L228 322 C260 352 292 410 292 500 Z" fill={KUM} {...line} />
            <path d="M172 322 L186 400 L200 380 Z M228 322 L214 400 L200 380 Z" fill={LIME} {...line} strokeWidth={4} />
            {[420, 452, 484].map((y) => <circle key={y} cx="200" cy={y} r="6" fill={LIME} {...line} strokeWidth={3} />)}
          </g>
        )}
        {/* Telemetry Titan: shoulder armor */}
        {c === 'titan' && (
          <g>
            <path d="M120 392 C126 352 150 330 176 324 L184 360 C160 366 140 380 128 404 Z" fill={SH} {...line} />
            <path d="M280 392 C274 352 250 330 224 324 L216 360 C240 366 260 380 272 404 Z" fill={SH} {...line} />
            <circle cx="200" cy="350" r="12" fill={CY} {...line} strokeWidth={4} />
          </g>
        )}
        {/* Horns, ears, head */}
        <path d="M170 132 C152 86 124 58 96 50 C118 72 136 104 152 146 Z" fill={T1} {...line} />
        <path d="M230 132 C248 86 276 58 304 50 C282 72 264 104 248 146 Z" fill={T2} {...line} />
        <path d="M150 166 C122 150 92 154 76 172 C94 188 126 188 152 182 Z" fill={W} {...line} />
        <path d="M138 170 C118 164 100 166 92 172 C106 179 124 180 140 177 Z" fill={T1} />
        <path d="M250 166 C278 150 308 154 324 172 C306 188 274 188 248 182 Z" fill={W} {...line} />
        <path d="M262 170 C282 164 300 166 308 172 C294 179 276 180 260 177 Z" fill={T1} />
        <path d="M200 118 C240 118 262 140 262 176 C262 216 248 250 232 280 C224 296 214 304 200 304 C186 304 176 296 168 280 C152 250 138 216 138 176 C138 140 160 118 200 118 Z" fill={W} {...line} />
        <ellipse cx="200" cy="282" rx="26" ry="17" fill="#EAF1F2" />
        <circle cx="160" cy="232" r="10" fill={KUM} opacity="0.22" />
        <circle cx="240" cy="232" r="10" fill={KUM} opacity="0.22" />
        <path d="M190 276 q2 4 0 7 M210 276 q-2 4 0 7" fill="none" stroke={O} strokeWidth={4} strokeLinecap="round" />
        <path d="M186 292 Q200 304 214 292" fill="none" stroke={O} strokeWidth={4} strokeLinecap="round" />
        <path d="M190 303 L210 303 L200 330 Z" fill={T1} {...line} strokeWidth={4} />
        {/* Eyes (blink), unless covered */}
        {c !== 'aiagent' && (
          <g className="ian-eyes">
            <ellipse cx="176" cy="198" rx="10" ry="13" fill={O} />
            <ellipse cx="224" cy="198" rx="10" ry="13" fill={O} />
            <circle cx="179" cy="193" r="3.5" fill={W} />
            <circle cx="227" cy="193" r="3.5" fill={W} />
          </g>
        )}
        {/* Headwear and eyewear */}
        {c === 'uinerd' && (
          <g>
            <circle cx="176" cy="198" r="21" fill="rgba(255,255,255,0.12)" {...line} strokeWidth={5} />
            <circle cx="224" cy="198" r="21" fill="rgba(255,255,255,0.12)" {...line} strokeWidth={5} />
            <path d="M197 196 Q200 190 203 196" fill="none" {...line} strokeWidth={5} />
          </g>
        )}
        {c === 'aiagent' && (
          <g>
            <path d="M152 186 h44 q4 0 3 6 l-4 16 q-2 8 -12 8 h-20 q-10 0 -12 -10 l-2 -14 q0 -6 3 -6 Z" fill={O} />
            <path d="M204 186 h44 q3 0 3 6 l-2 14 q-2 10 -12 10 h-20 q-10 0 -12 -8 l-4 -16 q-1 -6 3 -6 Z" fill={O} />
            <path d="M196 192 h8" {...line} strokeWidth={5} />
            <path d="M162 194 l12 0" stroke={CY} strokeWidth={3} strokeLinecap="round" opacity="0.8" />
            <path d="M262 196 q14 8 4 20 q-10 12 4 22 q10 8 0 20" fill="none" stroke={SH} strokeWidth={4} strokeLinecap="round" />
          </g>
        )}
        {c === 'speedy' && (
          <g>
            <path d="M138 168 Q200 150 262 168" fill="none" stroke={VIO} strokeWidth={14} strokeLinecap="round" />
            <circle cx="176" cy="160" r="16" fill={CY} {...line} strokeWidth={5} />
            <circle cx="224" cy="160" r="16" fill={CY} {...line} strokeWidth={5} />
          </g>
        )}
        {c === 'edgelord' && <path d="M164 128 L168 88 L185 108 L200 80 L215 108 L232 88 L236 128 Z" fill={LIME} {...line} />}
        {c === 'pipelinepro' && (
          <g>
            <path d="M146 142 C146 92 254 92 254 142 Z" fill={KUM} {...line} />
            <path d="M128 146 L272 146 L266 156 L134 156 Z" fill={KUM} {...line} strokeWidth={5} />
            <path d="M200 96 L200 142" stroke={O} strokeWidth={4} />
            <path d="M176 104 L180 142 M224 104 L220 142" stroke={O} strokeWidth={3} opacity="0.45" />
          </g>
        )}
        {c === 'edgeranger' && (
          <g>
            <ellipse cx="200" cy="146" rx="96" ry="16" fill={T2} {...line} />
            <path d="M152 144 C152 96 170 90 200 104 C230 90 248 96 248 144 Z" fill={T2} {...line} />
            <path d="M154 132 L246 132" stroke={LIME} strokeWidth={9} />
          </g>
        )}
        {c === 'datasleuth' && (
          <g>
            <path d="M140 148 C140 96 260 96 260 148 Z" fill={VIO} {...line} />
            <path d="M170 104 L170 148 M200 98 L200 148 M230 104 L230 148 M144 122 L256 122 M141 138 L259 138" stroke="#B3B1FF" strokeWidth={3} opacity="0.7" />
            <path d="M140 148 L116 140 L134 160 Z M260 148 L284 140 L266 160 Z" fill={VIO} {...line} strokeWidth={4} />
            <path d="M190 100 Q200 84 210 100" fill="none" {...line} strokeWidth={5} />
          </g>
        )}
        {c === 'tokentamer' && (
          <g>
            <path d="M156 140 L162 92 L238 92 L244 140 Z" fill={O} {...line} />
            <path d="M162 124 L238 124" stroke={KUM} strokeWidth={9} />
            <ellipse cx="200" cy="142" rx="66" ry="10" fill={O} {...line} strokeWidth={5} />
          </g>
        )}
        {c === 'titan' && (
          <g>
            <path d="M150 144 C150 100 250 100 250 144 Z" fill={SH} {...line} />
            <path d="M200 100 L200 64" {...line} strokeWidth={5} />
            <circle cx="200" cy="60" r="9" fill={CY} {...line} strokeWidth={4} />
          </g>
        )}
        {c === 'inspector' && (
          <g>
            <path d="M140 146 C140 96 260 96 260 146 Z" fill="#E8A35C" {...line} />
            <path d="M140 146 L118 156 L150 152 Z M260 146 L282 156 L250 152 Z" fill="#E8A35C" {...line} strokeWidth={4} />
            <path d="M170 106 L170 146 M200 100 L200 146 M230 106 L230 146 M146 126 L254 126" stroke={O} strokeWidth={3} opacity="0.5" />
          </g>
        )}
        {/* Raised arm, waving, holding the callout's prop */}
        <g className="ian-arm">
          <path d="M262 362 C300 342 318 302 320 262 L348 266 C346 312 322 372 282 396 Z" fill={W} {...line} />
          <g transform="translate(334,250)">{HELD[c]}</g>
          <ellipse cx="334" cy="262" rx="17" ry="12" fill={O} />
        </g>
      </g>
    </svg>
  );
}
