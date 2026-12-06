// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Shell from './Shell';
import type { SlideSpec } from './model';

const SLIDES: SlideSpec[] = [{ id: 'cover' }, { id: 'ingested' }, { id: 'reduced' }, { id: 'drumroll' }, { id: 'recap' }];

function show(staleDays?: number) {
  return render(
    <Shell
      slides={SLIDES}
      staleDays={staleDays}
      renderSlide={(s, headingId) => <h2 id={headingId}>Slide {s.id}</h2>}
    />,
  );
}

const section = (id: string) => document.querySelector<HTMLElement>(`[data-slide="${id}"]`)!;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Shell', () => {
  it('arriving slide receives focus', () => {
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
    show();
    expect(section('cover').getAttribute('tabindex')).toBe('-1');
    expect(section('cover').getAttribute('aria-labelledby')).toBe('slide-cover-title');
    expect(screen.getByRole('region', { name: 'Slide ingested' })).toBe(section('ingested'));

    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowDown' });
    });
    expect(document.activeElement).toBe(section('ingested'));
    expect(scroll).toHaveBeenLastCalledWith({ behavior: 'smooth' });
    expect(screen.getByRole('button', { name: 'Go to slide 2 of 5' }).getAttribute('aria-current')).toBe('step');
    expect(screen.getByRole('button', { name: 'Go to slide 1 of 5' }).getAttribute('aria-current')).toBeNull();

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Go to slide 4 of 5' }));
    });
    expect(document.activeElement).toBe(section('drumroll'));

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Previous slide' }));
    });
    expect(document.activeElement).toBe(section('reduced'));

    act(() => {
      fireEvent.keyDown(window, { key: 'End' });
    });
    expect(document.activeElement).toBe(section('recap'));
  });

  it('pause button toggles data-motion', () => {
    const { container } = show();
    const root = container.querySelector('[data-motion]')!;
    const pause = screen.getByRole('button', { name: 'Pause motion' });
    expect(root.getAttribute('data-motion')).toBe('full');
    expect(pause.getAttribute('aria-pressed')).toBe('false');
    act(() => {
      fireEvent.click(pause);
    });
    expect(root.getAttribute('data-motion')).toBe('paused');
    expect(pause.getAttribute('aria-pressed')).toBe('true');
    act(() => {
      fireEvent.click(pause);
    });
    expect(root.getAttribute('data-motion')).toBe('full');
  });

  it('reduced motion jumps and wins over pause', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }));
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
    const { container } = show();
    const root = container.querySelector('[data-motion]')!;
    expect(root.getAttribute('data-motion')).toBe('reduced');
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    });
    expect(scroll).toHaveBeenLastCalledWith({ behavior: 'auto' });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Pause motion' }));
    });
    expect(root.getAttribute('data-motion')).toBe('reduced');
  });

  it('stale note shows "Updated 3 days ago"', () => {
    show(3);
    expect(screen.getByText('Updated 3 days ago')).not.toBeNull();
    cleanup();
    show();
    expect(screen.queryByText(/^Updated/)).toBeNull();
  });
});
