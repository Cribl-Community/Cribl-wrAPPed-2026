// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShaderHandle, ShaderOptions } from './shader';

const start = vi.fn<(canvas: HTMLCanvasElement, o: ShaderOptions) => ShaderHandle | null>();
vi.mock('./shader', async (orig) => ({ ...(await orig<typeof import('./shader')>()), startShader: (c: HTMLCanvasElement, o: ShaderOptions) => start(c, o) }));

const { default: Background } = await import('./Background');
const { snapshotBackground } = await import('./snapshot');

function handle() {
  return {
    setPalette: vi.fn<ShaderHandle['setPalette']>(),
    freeze: vi.fn<ShaderHandle['freeze']>(),
    snapshot: vi.fn<ShaderHandle['snapshot']>(),
    destroy: vi.fn<ShaderHandle['destroy']>(),
  };
}

beforeEach(() => start.mockReset());
afterEach(cleanup);

describe('Background', () => {
  it('renders the CSS fallback when the shader returns null', () => {
    start.mockReturnValue(null);
    const { container } = render(<Background palette="violet" paused={false} reduced={false} />);
    expect(container.querySelector('canvas')).toBeNull();
    const fb = container.querySelector('.bg-fallback')!;
    expect(fb.getAttribute('aria-hidden')).toBe('true');
    expect(fb.getAttribute('data-palette')).toBe('violet');
    expect(fb.querySelectorAll('.bg-blob')).toHaveLength(2);
    expect(fb.querySelector('feTurbulence')).not.toBeNull();
  });

  it('renders a hidden canvas and starts the shader with the first palette', () => {
    const h = handle();
    start.mockReturnValue(h);
    const { container } = render(<Background palette="lime" paused={false} reduced={false} />);
    const canvas = container.querySelector('canvas')!;
    expect(canvas.getAttribute('aria-hidden')).toBe('true');
    expect(start).toHaveBeenCalledTimes(1);
    expect(start.mock.calls[0][0]).toBe(canvas);
    expect(start.mock.calls[0][1]).toMatchObject({ still: false, palette: 'lime' });
  });

  it('starts still under reduced motion', () => {
    start.mockReturnValue(handle());
    render(<Background palette="teal" paused={false} reduced />);
    expect(start.mock.calls[0][1].still).toBe(true);
  });

  it('calls setPalette when the slide changes', () => {
    const h = handle();
    start.mockReturnValue(h);
    const { rerender } = render(<Background palette="teal" paused={false} reduced={false} />);
    rerender(<Background palette="kumquat" paused={false} reduced={false} />);
    expect(h.setPalette).toHaveBeenLastCalledWith('kumquat');
  });

  it('freeze follows paused and reduced', () => {
    const h = handle();
    start.mockReturnValue(h);
    const { rerender } = render(<Background palette="teal" paused={false} reduced={false} />);
    expect(h.freeze).toHaveBeenLastCalledWith(false);
    rerender(<Background palette="teal" paused reduced={false} />);
    expect(h.freeze).toHaveBeenLastCalledWith(true);
    rerender(<Background palette="teal" paused={false} reduced={false} />);
    expect(h.freeze).toHaveBeenLastCalledWith(false);
    rerender(<Background palette="teal" paused={false} reduced />);
    expect(h.freeze).toHaveBeenLastCalledWith(true);
  });

  it('falls back to CSS when the context is lost', () => {
    start.mockReturnValue(handle());
    const { container } = render(<Background palette="cyan" paused={false} reduced={false} />);
    act(() => start.mock.calls[0][1].onLost?.());
    expect(container.querySelector('canvas')).toBeNull();
    expect(container.querySelector('.bg-fallback')).not.toBeNull();
  });

  it('lends the share card its frame while the shader runs, and nothing once it is gone', () => {
    const frame = document.createElement('canvas');
    const h = handle();
    h.snapshot.mockReturnValue(frame);
    start.mockReturnValue(h);
    const { unmount } = render(<Background palette="teal" paused={false} reduced={false} />);
    expect(snapshotBackground()).toBe(frame);
    unmount();
    expect(snapshotBackground()).toBeNull();

    start.mockReturnValue(h);
    render(<Background palette="teal" paused={false} reduced={false} />);
    expect(snapshotBackground()).toBe(frame);
    act(() => start.mock.calls[1][1].onLost?.());
    expect(snapshotBackground()).toBeNull();
  });

  it('destroys the shader on unmount', () => {
    const h = handle();
    start.mockReturnValue(h);
    const { unmount } = render(<Background palette="teal" paused={false} reduced={false} />);
    unmount();
    expect(h.destroy).toHaveBeenCalledTimes(1);
  });
});

describe('Background under StrictMode', () => {
  it('gives each shader start its own canvas', async () => {
    const { StrictMode } = await import('react');
    const handles = [handle(), handle()];
    start.mockImplementation(() => handles.shift() ?? null);
    const { container } = render(<StrictMode><Background palette="teal" paused={false} reduced={false} /></StrictMode>);
    expect(start).toHaveBeenCalledTimes(2);
    expect(start.mock.calls[0][0]).not.toBe(start.mock.calls[1][0]);
    expect(container.querySelectorAll('canvas')).toHaveLength(1);
  });
});
