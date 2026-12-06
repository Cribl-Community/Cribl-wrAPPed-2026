/**
 * The animated background: a grainy two-glow fragment shader (ported from the prototype) drawn with
 * OGL. Colors ease toward the active slide's palette over `PALETTE_EASE_MS`.
 *
 * Text contrast (ruling R21): every pixel's relative luminance is soft-capped in the shader at
 * `GLOW_CAP`, just under `TEXT_ZONE_CEILING`, so text passes wherever it sits. The palette and the
 * cap constants are plain data here, so `shader.test.ts` can prove the worst case without WebGL.
 */
import { Mesh, Program, Renderer, Triangle } from 'ogl';
import { TEXT_ZONE_CEILING } from '../story/motion/contrast';

export type Palette = 'teal' | 'violet' | 'cyan' | 'lime' | 'kumquat';
export type RGB = [number, number, number];

/** Glow colors per palette, 0–1 sRGB: [main glow, second glow]. The prototype's `P` table. */
export const PALETTES: Record<Palette, [RGB, RGB]> = {
  teal: [[0, 0.8, 0.8], [0.35, 0.33, 1]],
  violet: [[0.35, 0.33, 1], [0, 0.8, 0.8]],
  kumquat: [[1, 0.4, 0], [0.35, 0.33, 1]],
  lime: [[0.87, 1, 0.53], [0, 0.8, 0.8]],
  cyan: [[0, 1, 1], [0.35, 0.33, 1]],
};

/** The shader's base color (about Coal Lump), 0–1 sRGB. */
export const BASE: RGB = [0.008, 0.055, 0.106];
/** Peak weight of each glow (prototype values). Each glow's falloff is 1 at its center. */
export const GLOW_WEIGHTS: [number, number] = [0.7, 0.55];
/** Overall glow intensity, so the cap below only has to round off the peaks. */
export const GLOW_GAIN = 0.35;
/** Grain amplitude: the noise adds at most half of this to any channel. */
export const GRAIN = 0.05;
/**
 * The luminance cap, a little under the ceiling so 8-bit output rounding can't cross it.
 * Below `GLOW_KNEE` the color is untouched; above it, luminance eases toward `GLOW_CAP` and
 * never reaches it.
 */
export const GLOW_CAP = TEXT_ZONE_CEILING * 0.93;
export const GLOW_KNEE = GLOW_CAP * 0.6;
/** How long a palette change takes (MOTION_BRIEF: about 1.2 s). */
export const PALETTE_EASE_MS = 1200;
/** Device pixel ratio cap, for weaker GPUs. */
export const MAX_DPR = 1.5;

/**
 * The CSS fallback's blob opacities per palette: [main blob, second blob]. Solved per palette so
 * both blobs overlapping at full strength stay under the ceiling (`shader.test.ts`).
 */
export const FALLBACK_ALPHA: Record<Palette, [number, number]> = {
  teal: [0.14, 0.11],
  violet: [0.14, 0.12],
  kumquat: [0.18, 0.15],
  lime: [0.09, 0.07],
  cyan: [0.11, 0.09],
};

/** 0–1 sRGB channel to linear light. */
export const toLinear = (s: number) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);
/** Linear light to 0–1 sRGB. */
export const toSrgb = (l: number) => (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);
/** Relative luminance of a 0–1 sRGB color. */
export const relLuminance = (c: RGB) => 0.2126 * toLinear(c[0]) + 0.7152 * toLinear(c[1]) + 0.0722 * toLinear(c[2]);

/** The soft luminance cap, the same curve as the shader's: identity below the knee, under the cap above it. */
export function capLuminance(y: number): number {
  if (y <= GLOW_KNEE) return y;
  const room = GLOW_CAP - GLOW_KNEE;
  return GLOW_KNEE + room * (1 - Math.exp(-(y - GLOW_KNEE) / room));
}

/** Applies the cap to one 0–1 sRGB color, keeping its hue (scales linear light). Mirrors the shader. */
export function capColor(c: RGB): RGB {
  const lin = c.map((v) => toLinear(Math.min(1, Math.max(0, v)))) as RGB;
  const y = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  const k = y > GLOW_KNEE ? capLuminance(y) / y : 1;
  return lin.map((v) => toSrgb(v * k)) as RGB;
}

/**
 * The brightest pixel the shader can draw for a palette, before the cap: both glows at their
 * centers at once and the grain at its top. A deliberate over-estimate (the two centers never meet).
 */
export function peakColor(p: Palette): RGB {
  const [c1, c2] = PALETTES[p];
  const [w1, w2] = GLOW_WEIGHTS;
  return BASE.map((b, i) => b + GLOW_GAIN * (w1 * c1[i] + w2 * c2[i]) + GRAIN / 2) as RGB;
}

const VS = /* glsl */ `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const FS = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uBase;
uniform vec2 uWeights;
uniform float uGain;
uniform float uGrain;
uniform float uCap;
uniform float uKnee;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 toLin(vec3 s) {
  return mix(s / 12.92, pow((s + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), s));
}
vec3 toSrgb(vec3 l) {
  return mix(l * 12.92, 1.055 * pow(l, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), l));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float t = uTime;
  vec2 a = vec2(0.30 + 0.15 * sin(t * 0.40), 0.62 + 0.10 * cos(t * 0.30));
  vec2 b = vec2(0.72 + 0.10 * cos(t * 0.50), 0.32 + 0.12 * sin(t * 0.35));
  // 1 - smoothstep(lo, hi, x): reversed edges (edge0 > edge1) are undefined in GLSL ES.
  float ga = 1.0 - smoothstep(0.0, 0.60, distance(uv, a));
  float gb = 1.0 - smoothstep(0.0, 0.55, distance(uv, b));
  vec3 col = uBase + uGain * (ga * uC1 * uWeights.x + gb * uC2 * uWeights.y);
  col += (hash(gl_FragCoord.xy + floor(t * 24.0)) - 0.5) * uGrain;
  col = clamp(col, 0.0, 1.0);

  // Text contrast (R21): soft-cap the relative luminance, keeping the hue.
  vec3 lin = toLin(col);
  float y = dot(lin, vec3(0.2126, 0.7152, 0.0722));
  if (y > uKnee) {
    float room = uCap - uKnee;
    lin *= (uKnee + room * (1.0 - exp(-(y - uKnee) / room))) / y;
  }
  gl_FragColor = vec4(toSrgb(lin), 1.0);
}
`;

export interface ShaderHandle {
  /** Eases the glows toward a palette (snaps while frozen). */
  setPalette(p: Palette): void;
  /** Stops (true) or resumes (false) the drift. A frozen shader keeps its last frame. */
  freeze(on: boolean): void;
  /** Renders one frame and copies it to a new 2D canvas. Null once the GL context is gone. */
  snapshot(): HTMLCanvasElement | null;
  /** Cancels the frame loop, removes listeners and releases the GL context. */
  destroy(): void;
}

export interface ShaderOptions {
  /** Render one still frame and stay frozen (reduced motion). */
  still: boolean;
  /** The starting palette. Defaults to teal. */
  palette?: Palette;
  /** Called once if the GL context is lost, so the caller can show the CSS fallback. */
  onLost?: () => void;
}

const easeOut = (k: number) => 1 - (1 - k) ** 3;
const lerp = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

const dprNow = () => Math.min(window.devicePixelRatio || 1, MAX_DPR);

/**
 * Starts the shader on `canvas`. Returns null when WebGL is unavailable, setup throws, or the
 * program fails to compile or link (OGL only warns on those).
 */
export function startShader(canvas: HTMLCanvasElement, o: ShaderOptions): ShaderHandle | null {
  let renderer: Renderer;
  let program: Program;
  let mesh: Mesh;
  if (typeof WebGLRenderingContext === 'undefined') return null;
  try {
    // OGL logs and throws on a null context, so create it first; OGL then reuses the same one.
    const attrs: WebGLContextAttributes = {
      alpha: false,
      depth: false,
      stencil: false,
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    };
    if (!canvas.getContext('webgl2', attrs) && !canvas.getContext('webgl', attrs)) return null;
    renderer = new Renderer({ canvas, dpr: dprNow(), ...attrs });
    const gl = renderer.gl;
    const [c1, c2] = PALETTES[o.palette ?? 'teal'];
    program = new Program(gl, {
      vertex: VS,
      fragment: FS,
      uniforms: {
        uRes: { value: [1, 1] },
        uTime: { value: 0 },
        uC1: { value: [...c1] },
        uC2: { value: [...c2] },
        uBase: { value: [...BASE] },
        uWeights: { value: [...GLOW_WEIGHTS] },
        uGain: { value: GLOW_GAIN },
        uGrain: { value: GRAIN },
        uCap: { value: GLOW_CAP },
        uKnee: { value: GLOW_KNEE },
      },
    });
    // A failed compile leaves the program unlinked, so this one check covers both.
    if (!gl.getProgramParameter(program.program, gl.LINK_STATUS)) {
      program.remove();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return null;
    }
    mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
  } catch {
    return null;
  }
  const gl = renderer.gl;
  const u = program.uniforms;

  let cur1: RGB = [...PALETTES[o.palette ?? 'teal'][0]];
  let cur2: RGB = [...PALETTES[o.palette ?? 'teal'][1]];
  let target: Palette = o.palette ?? 'teal';
  let ease: { from: [RGB, RGB]; to: [RGB, RGB]; start: number } | null = null;
  let frozen = o.still;
  let raf = 0;
  let dead = false;
  /** Drift time in seconds; only advances while running, so unfreezing resumes in place. */
  let drift = 0;
  let last = performance.now();

  const draw = (now: number) => {
    if (ease) {
      // RAF timestamps can trail the performance.now() start slightly, so clamp at 0 too.
      const k = Math.min(1, Math.max(0, (now - ease.start) / PALETTE_EASE_MS));
      cur1 = lerp(ease.from[0], ease.to[0], easeOut(k));
      cur2 = lerp(ease.from[1], ease.to[1], easeOut(k));
      if (k >= 1) ease = null;
    }
    u.uRes.value = [gl.canvas.width, gl.canvas.height];
    u.uTime.value = drift;
    u.uC1.value = cur1;
    u.uC2.value = cur2;
    renderer.render({ scene: mesh });
  };

  const tick = (now: number) => {
    raf = 0;
    if (dead || frozen) return;
    drift += Math.min(now - last, 100) / 1000; // a backgrounded tab doesn't jump the glows
    last = now;
    draw(now);
    raf = requestAnimationFrame(tick);
  };
  const run = () => {
    if (raf || dead || frozen) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const resize = () => {
    renderer.dpr = dprNow(); // the window may have moved to another screen
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (frozen) draw(performance.now());
  };

  const unlisten = () => {
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('webglcontextlost', onLost);
  };
  const stop = () => {
    dead = true;
    cancelAnimationFrame(raf);
    raf = 0;
    unlisten();
  };
  function onLost() {
    if (dead) return;
    stop();
    o.onLost?.();
  }

  renderer.setSize(window.innerWidth, window.innerHeight);
  window.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', onLost);
  draw(performance.now());
  run();

  return {
    setPalette(p) {
      if (dead || p === target) return;
      target = p;
      const [t1, t2] = PALETTES[p];
      if (frozen) {
        ease = null;
        cur1 = [...t1];
        cur2 = [...t2];
        draw(performance.now());
      } else {
        ease = { from: [cur1, cur2], to: [[...t1], [...t2]], start: performance.now() };
      }
    },
    freeze(on) {
      if (dead || on === frozen) return;
      frozen = on;
      if (on) {
        cancelAnimationFrame(raf);
        raf = 0;
        // Land any palette ease so the still frame shows the slide's own colors.
        if (ease) {
          cur1 = ease.to[0];
          cur2 = ease.to[1];
          ease = null;
        }
        draw(performance.now());
      } else {
        run();
      }
    },
    snapshot() {
      if (dead || gl.isContextLost()) return null;
      draw(performance.now());
      const out = document.createElement('canvas');
      out.width = gl.canvas.width;
      out.height = gl.canvas.height;
      out.getContext('2d')?.drawImage(gl.canvas, 0, 0);
      return out;
    },
    destroy() {
      const wasDead = dead;
      stop(); // removing listeners twice is harmless
      if (!wasDead) gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
