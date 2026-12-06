import type { ShaderHandle } from './shader';

/**
 * The live background shader, for the share card (Task 25). `<Background>` registers its handle
 * while the shader runs and clears it when the shader stops or loses its context, so the card can
 * bake the current frame without reaching into the component.
 */
let live: Pick<ShaderHandle, 'snapshot'> | null = null;

/** Registers the running shader (Background only). */
export function setLiveShader(h: Pick<ShaderHandle, 'snapshot'>): void {
  live = h;
}

/** Clears the registration, only if `h` is still the one registered (StrictMode starts twice). */
export function clearLiveShader(h: Pick<ShaderHandle, 'snapshot'>): void {
  if (live === h) live = null;
}

/**
 * A copy of the background's current frame, or null when there is no shader (the CSS fallback, a
 * lost context, or nothing mounted). The card then draws the fallback's glows itself.
 */
export function snapshotBackground(): HTMLCanvasElement | null {
  return live?.snapshot() ?? null;
}
