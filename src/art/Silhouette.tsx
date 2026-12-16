import { useEffect, useState } from 'react';
import type { RungId } from '../rules/archetype';
import { IAN_ART, ianArtInline } from './ianArt';
import { vars } from './vars';
import './ian.css';

/** The "?" marks around him: spot (% of the frame), size and float delay. */
const MARKS = [
  { x: 6, y: 18, s: 60, d: 0 },
  { x: 86, y: 10, s: 46, d: 850 },
  { x: 12, y: 60, s: 38, d: 1700 },
];

/** The mask's data: URL once loaded, `null` while loading, `false` if it couldn't load. */
type Inline = string | null | false;

/**
 * The drumroll's mystery Ian (spec "The drumroll and the reveal"): the user's own archetype as an
 * outline only. The image's shape masks a violet fill (`--ian-sil-fill`), so no costume color or
 * name shows, with a glow that follows the shape (ian.css) and "?" marks floating around him.
 * The mask must be a data: URL (opaque-origin iframe), loaded on demand; until it arrives the
 * fill is hidden (never a violet box). If it can't load, the image itself is blacked out under
 * the same glow. Still under reduced motion; frozen on pause.
 */
export default function Silhouette({ archetype, label = 'A mystery silhouette of Ian the goat', className }: { archetype: RungId; label?: string; className?: string }) {
  const [inline, setInline] = useState<{ id: RungId; url: string | false } | null>(null);
  useEffect(() => {
    let stale = false;
    ianArtInline(archetype).then(
      (url) => { if (!stale) setInline({ id: archetype, url }); },
      (err) => {
        console.warn('[ian] could not load his silhouette mask', err);
        if (!stale) setInline({ id: archetype, url: false });
      },
    );
    return () => { stale = true; };
  }, [archetype]);
  // A result for another archetype counts as still loading.
  const mask: Inline = inline?.id === archetype ? inline.url : null;
  return (
    <div className={['ian', 'ian-mono', className ?? ''].filter(Boolean).join(' ')} role="img" aria-label={label} data-costume={archetype}>
      <div className="ian-tremble loop">
        {mask === false ? (
          <img className="ian-sil-img" src={IAN_ART[archetype]} alt="" draggable={false} />
        ) : (
          <div className="ian-sil" data-ready={mask !== null} style={mask ? vars({ '--sil': `url(${mask})` }) : undefined} />
        )}
      </div>
      <div className="ian-floaters" aria-hidden="true">
        {MARKS.map((m) => (
          <span key={m.d} className="ian-q loop" style={vars({ left: `${m.x}%`, top: `${m.y}%`, fontSize: `${m.s}px`, '--d': `${m.d}ms` })}>
            ?
          </span>
        ))}
      </div>
    </div>
  );
}
