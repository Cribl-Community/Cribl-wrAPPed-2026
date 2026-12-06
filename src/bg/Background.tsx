import { useEffect, useId, useRef, useState } from 'react';
import { FALLBACK_ALPHA, PALETTES, startShader } from './shader';
import type { Palette, RGB, ShaderHandle } from './shader';
import { clearLiveShader, setLiveShader } from './snapshot';
import './background.css';

interface BackgroundProps {
  palette: Palette;
  /** The pause control: the shader freezes on its current frame. */
  paused: boolean;
  /** Reduced motion: one still frame. */
  reduced: boolean;
}

/** Legacy comma syntax on purpose: it keeps color transitions in sRGB, which `shader.test.ts` models. */
const rgba = ([r, g, b]: RGB, a: number) => `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${a})`;

/**
 * The story's background, fixed behind the content: the WebGL shader, or, when WebGL is missing,
 * fails, or loses its context, two soft CSS glows with an SVG grain. Decorative and hidden from
 * assistive tech.
 */
export default function Background({ palette, paused, reduced }: BackgroundProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [shader, setShader] = useState<ShaderHandle | null>(null);
  const [fallback, setFallback] = useState(false);
  const start = useRef({ palette, still: paused || reduced });
  const grainId = `bg-grain-${useId().replace(/:/g, '')}`;

  /**
   * Each start gets a fresh canvas: `destroy` loses the GL context, and a lost canvas can't be
   * reused (StrictMode runs this effect twice in development).
   */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'bg-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.append(canvas);
    // The handle the share card reads (bg/snapshot.ts), set once the shader runs.
    const registered = { snapshot: (): HTMLCanvasElement | null => null };
    const h = startShader(canvas, {
      still: start.current.still,
      palette: start.current.palette,
      onLost: () => {
        clearLiveShader(registered);
        canvas.remove();
        setFallback(true);
      },
    });
    if (!h) {
      canvas.remove();
      setFallback(true);
      return;
    }
    setShader(h);
    registered.snapshot = () => h.snapshot();
    setLiveShader(registered);
    return () => {
      clearLiveShader(registered);
      h.destroy();
      canvas.remove();
      setShader(null);
    };
  }, []);

  useEffect(() => {
    shader?.setPalette(palette);
  }, [shader, palette]);

  useEffect(() => {
    shader?.freeze(paused || reduced);
  }, [shader, paused, reduced]);

  if (fallback) {
    const [c1, c2] = PALETTES[palette];
    const [a1, a2] = FALLBACK_ALPHA[palette];
    return (
      <div key="fallback" className="bg bg-fallback" data-palette={palette} data-still={paused || reduced ? '' : undefined} aria-hidden="true">
        <span className="bg-blob bg-blob-a" style={{ color: rgba(c1, a1) }} />
        <span className="bg-blob bg-blob-b" style={{ color: rgba(c2, a2) }} />
        <svg className="bg-grain" focusable="false">
          <filter id={grainId}>
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
            {/* Black specks only (noise drives alpha), so the grain can darken but never brighten. */}
            <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.16 0 0 0 -0.04" />
          </filter>
          <rect width="100%" height="100%" filter={`url(#${grainId})`} />
        </svg>
      </div>
    );
  }
  return <div key="shader" ref={hostRef} className="bg" aria-hidden="true" />;
}
