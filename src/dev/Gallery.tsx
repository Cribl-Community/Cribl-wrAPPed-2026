import { useState } from 'react';
import { vars } from '../art/vars';
import Ian from '../art/Ian';
import Silhouette from '../art/Silhouette';
import { CALLOUT_NAMES, COSTUME_IDS, ianLabel } from '../art/costume';
import type { Costume } from '../art/costume';
import { IAN_MOTION } from '../art/ianArt';
import { ARCHETYPE_PALETTE, CALLOUT_ROTATION } from '../bg/palette';
import type { Palette } from '../bg/shader';
import { RUNGS } from '../rules/archetype';
import '../story/motion/motion.css';
import './gallery.css';

/** Dev only (`?gallery`): every Ian and silhouette on one page, so the owner can see them all. */

/** The costume's name for its caption. */
function costumeName(c: Costume): string {
  if (c === 'plain') return 'Plain Ian (cover)';
  const rung = RUNGS.find((r) => r.id === c);
  if (rung) return rung.name;
  return CALLOUT_NAMES[c as keyof typeof CALLOUT_NAMES];
}

/** Sparkle color: an archetype's own palette, else the callout colors in rotation, as the slides do. */
function sparkOf(c: Costume, calloutIndex: number): Palette {
  if (c === 'plain') return 'teal';
  const rung = RUNGS.find((r) => r.id === c);
  if (rung) return ARCHETYPE_PALETTE[rung.id];
  return CALLOUT_ROTATION[calloutIndex % CALLOUT_ROTATION.length];
}

const sparkStyle = (p: Palette) => vars({ '--spark': `var(--c-${p})` });

export default function Gallery() {
  const [round, setRound] = useState(0);
  const [reduced, setReduced] = useState(false);
  return (
    <main className="gallery" data-motion={reduced ? 'reduced' : 'full'}>
      <header className="gallery-bar">
        <h1>Ian gallery</h1>
        <button type="button" onClick={() => setRound((r) => r + 1)}>Replay landing</button>
        <label>
          <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} /> Reduced motion
        </label>
      </header>
      <section className="gallery-grid" aria-label="Costumes">
        {COSTUME_IDS.map((id, i) => {
          const spark = sparkOf(id, COSTUME_IDS.slice(0, i).filter((c) => c in CALLOUT_NAMES).length);
          const { move, ground } = IAN_MOTION[id];
          return (
            <figure key={`${id}-${round}`} className="gallery-tile in" data-slide="" data-tile={id} style={sparkStyle(spark)}>
              <Ian costume={id} label={ianLabel(id)} />
              <figcaption>
                <strong>{costumeName(id)}</strong>
                <span>{move}{ground ? ' · ground' : ''}</span>
              </figcaption>
            </figure>
          );
        })}
      </section>
      <h2 className="gallery-sub">Drumroll silhouettes</h2>
      <section className="gallery-grid" aria-label="Silhouettes">
        {RUNGS.map((r) => (
          <figure key={`${r.id}-${round}`} className="gallery-tile in" data-slide="" data-tile={`sil-${r.id}`} style={sparkStyle(ARCHETYPE_PALETTE[r.id])}>
            <Silhouette archetype={r.id} />
            <figcaption><strong>Drumroll: {r.name}</strong></figcaption>
          </figure>
        ))}
      </section>
    </main>
  );
}
