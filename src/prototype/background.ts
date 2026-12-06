// THROWAWAY PROTOTYPE — grainy two-glow WebGL background. Colors ease toward the active slide's palette.
// Falls back to a CSS gradient (handled in CSS) when WebGL is unavailable.

export type RGB = [number, number, number];

const VS = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FS = `precision highp float;
uniform vec2 r; uniform float t; uniform vec3 c1; uniform vec3 c2; uniform float motion;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
void main(){
  vec2 uv = gl_FragCoord.xy / r;
  float tt = t * motion;
  vec3 base = vec3(0.008, 0.055, 0.106);
  vec2 a = vec2(0.30 + 0.15*sin(tt*0.40), 0.62 + 0.10*cos(tt*0.30));
  vec2 b = vec2(0.72 + 0.10*cos(tt*0.50), 0.32 + 0.12*sin(tt*0.35));
  float ga = smoothstep(0.60, 0.0, distance(uv, a));
  float gb = smoothstep(0.55, 0.0, distance(uv, b));
  vec3 col = base + ga * c1 * 0.70 + gb * c2 * 0.55;
  col += (h(gl_FragCoord.xy + floor(tt*24.)) - 0.5) * 0.05;
  gl_FragColor = vec4(col, 1.);
}`;

export interface Background {
  setPalette(c1: RGB, c2: RGB): void;
  canvas: HTMLCanvasElement;
  destroy(): void;
}

export function startBackground(canvas: HTMLCanvasElement, reducedMotion: boolean): Background | null {
  const gl = (canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false }) as WebGLRenderingContext | null);
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const ur = u('r'), ut = u('t'), uc1 = u('c1'), uc2 = u('c2'), um = u('motion');

  let cur1: RGB = [0, 0.8, 0.8], cur2: RGB = [0.35, 0.33, 1];
  let tgt1 = cur1, tgt2 = cur2;
  let raf = 0;
  const t0 = performance.now();
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5); // cap DPR for weaker GPUs
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  resize();
  addEventListener('resize', resize);
  const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const frame = (now: number) => {
    cur1 = mix(cur1, tgt1, reducedMotion ? 1 : 0.04);
    cur2 = mix(cur2, tgt2, reducedMotion ? 1 : 0.04);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(ur, canvas.width, canvas.height);
    gl.uniform1f(ut, (now - t0) / 1000);
    gl.uniform1f(um, reducedMotion ? 0 : 1);
    gl.uniform3fv(uc1, cur1);
    gl.uniform3fv(uc2, cur2);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return {
    canvas,
    setPalette(c1, c2) { tgt1 = c1; tgt2 = c2; },
    destroy() { cancelAnimationFrame(raf); removeEventListener('resize', resize); },
  };
}
