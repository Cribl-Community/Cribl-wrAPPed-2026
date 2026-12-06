// @vitest-environment jsdom
/**
 * `startShader` against a fake OGL and a fake GL context, for the paths jsdom can't reach with
 * real WebGL: link failure, context loss, resize, and the palette ease.
 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeProgram {
  program: object;
  vertex: string;
  fragment: string;
  uniforms: Record<string, { value: unknown }>;
  remove: () => void;
}
interface FakeRenderer {
  dpr: number;
  setSize: (w: number, h: number) => void;
}

const fake = vi.hoisted(() => ({
  linked: true,
  programs: [] as FakeProgram[],
  renderers: [] as FakeRenderer[],
}));

vi.mock('ogl', () => {
  class Renderer {
    gl: { canvas: HTMLCanvasElement };
    dpr: number;
    constructor(o: { canvas: HTMLCanvasElement; dpr: number }) {
      this.gl = o.canvas.getContext('webgl2') as unknown as { canvas: HTMLCanvasElement };
      this.dpr = o.dpr;
      fake.renderers.push(this);
    }
    setSize(w: number, h: number) {
      this.gl.canvas.width = w * this.dpr;
      this.gl.canvas.height = h * this.dpr;
    }
    render() {}
  }
  class Program {
    program = {};
    vertex: string;
    fragment: string;
    uniforms: Record<string, { value: unknown }>;
    remove = vi.fn();
    constructor(_gl: unknown, o: { vertex: string; fragment: string; uniforms: Record<string, { value: unknown }> }) {
      this.vertex = o.vertex;
      this.fragment = o.fragment;
      this.uniforms = o.uniforms;
      fake.programs.push(this);
    }
  }
  class Mesh {}
  class Triangle {}
  return { Renderer, Program, Mesh, Triangle };
});

const { MAX_DPR, PALETTES, PALETTE_EASE_MS, startShader } = await import('./shader');

let gl: {
  canvas: HTMLCanvasElement;
  LINK_STATUS: number;
  getProgramParameter: ReturnType<typeof vi.fn>;
  getExtension: ReturnType<typeof vi.fn>;
  isContextLost: () => boolean;
};
let loseContext: ReturnType<typeof vi.fn>;
let lost = false;
let rafCb: FrameRequestCallback | null = null;

function setDpr(v: number) {
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: v });
}

beforeEach(() => {
  fake.linked = true;
  fake.programs.length = 0;
  fake.renderers.length = 0;
  lost = false;
  rafCb = null;
  loseContext = vi.fn();
  vi.stubGlobal('WebGLRenderingContext', function WebGLRenderingContext() {});
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    rafCb = cb;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement, type: string) {
    if (type === '2d') return { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
    if (!gl || gl.canvas !== this) {
      gl = {
        canvas: this,
        LINK_STATUS: 0x8b82,
        getProgramParameter: vi.fn(() => fake.linked),
        getExtension: vi.fn(() => ({ loseContext })),
        isContextLost: () => lost,
      };
    }
    return gl as unknown as WebGL2RenderingContext;
  } as typeof HTMLCanvasElement.prototype.getContext);
  setDpr(1);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('startShader with a fake GL', () => {
  it('returns null and cleans up when the program fails to link', () => {
    fake.linked = false;
    expect(startShader(document.createElement('canvas'), { still: true })).toBeNull();
    expect(gl.getProgramParameter).toHaveBeenCalledWith(fake.programs[0].program, gl.LINK_STATUS);
    expect(fake.programs[0].remove).toHaveBeenCalled();
    expect(loseContext).toHaveBeenCalled();
  });

  it('returns a handle when the program links', () => {
    expect(startShader(document.createElement('canvas'), { still: true })).not.toBeNull();
  });

  it('snapshot returns null after context loss, a canvas before it', () => {
    const canvas = document.createElement('canvas');
    const h = startShader(canvas, { still: true })!;
    expect(h.snapshot()).toBeInstanceOf(HTMLCanvasElement);
    lost = true;
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(h.snapshot()).toBeNull();
  });

  it('the context-loss handler removes its own listener and reports once', () => {
    const canvas = document.createElement('canvas');
    const remove = vi.spyOn(canvas, 'removeEventListener');
    const onLost = vi.fn();
    startShader(canvas, { still: true, onLost });
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(remove).toHaveBeenCalledWith('webglcontextlost', expect.any(Function));
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(onLost).toHaveBeenCalledTimes(1);
  });

  it('destroy still removes the listeners after context loss', () => {
    const canvas = document.createElement('canvas');
    const h = startShader(canvas, { still: true })!;
    canvas.dispatchEvent(new Event('webglcontextlost'));
    const winRemove = vi.spyOn(window, 'removeEventListener');
    const canvasRemove = vi.spyOn(canvas, 'removeEventListener');
    h.destroy();
    expect(winRemove).toHaveBeenCalledWith('resize', expect.any(Function));
    expect(canvasRemove).toHaveBeenCalledWith('webglcontextlost', expect.any(Function));
    expect(loseContext).not.toHaveBeenCalled(); // already lost: nothing to release
  });

  it('re-reads the device pixel ratio on resize, capped', () => {
    startShader(document.createElement('canvas'), { still: true });
    const r = fake.renderers[0];
    expect(r.dpr).toBe(1);
    setDpr(3);
    window.dispatchEvent(new Event('resize'));
    expect(r.dpr).toBe(MAX_DPR);
    setDpr(1.25);
    window.dispatchEvent(new Event('resize'));
    expect(r.dpr).toBe(1.25);
  });

  it('a frame stamped before the ease start does not overshoot the old colors', () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const h = startShader(document.createElement('canvas'), { still: false, palette: 'teal' })!;
    const u = fake.programs[0].uniforms;
    now.mockReturnValue(2000);
    h.setPalette('kumquat');
    // The RAF timestamp lags performance.now() a little.
    rafCb!(2000 - PALETTE_EASE_MS / 10);
    expect(u.uC1.value).toEqual(PALETTES.teal[0]);
    expect(u.uC2.value).toEqual(PALETTES.teal[1]);
  });
});

describe('fragment shader source', () => {
  const fs = () => {
    startShader(document.createElement('canvas'), { still: true });
    return fake.programs[0].fragment;
  };

  it('falls back to mediump where highp is missing', () => {
    expect(fs()).toMatch(/#ifdef GL_FRAGMENT_PRECISION_HIGH\s+precision highp float;\s+#else\s+precision mediump float;\s+#endif/);
  });

  it('never calls smoothstep with edge0 > edge1', () => {
    for (const m of fs().matchAll(/smoothstep\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,/g)) {
      expect(Number(m[1])).toBeLessThan(Number(m[2]));
    }
  });
});

describe('palette timing token', () => {
  it('--dur-palette in motion.css equals PALETTE_EASE_MS', () => {
    const css = readFileSync('src/story/motion/motion.css', 'utf8');
    const m = css.match(/--dur-palette:\s*(\d+)ms;/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBe(PALETTE_EASE_MS);
  });

  it('the CSS fallback uses the token, not a literal', () => {
    const css = readFileSync('src/bg/background.css', 'utf8');
    expect(css).toMatch(/transition: color var\(--dur-palette\)/);
  });
});
