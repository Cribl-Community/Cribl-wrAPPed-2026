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
      renderSlide={(s, headingId) => (
        <>
          <h2 id={headingId}>Slide {s.id}</h2>
          {s.id === 'cover' && <ul data-testid="list" style={{ overflowY: 'auto' }}><li>row</li></ul>}
        </>
      )}
    />,
  );
}

const section = (id: string) => document.querySelector<HTMLElement>(`[data-slide="${id}"]`)!;
const currentDot = () => document.querySelector('[aria-current="step"]')?.getAttribute('aria-label');

/** Dispatches a touch event with the given finger positions (jsdom has no Touch constructor). */
function touch(target: Element, type: 'touchstart' | 'touchmove' | 'touchend', touches: number[], changed: number[] = touches): Event {
  const ev = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'touches', { value: touches.map((clientY) => ({ clientY })) });
  Object.defineProperty(ev, 'changedTouches', { value: changed.map((clientY) => ({ clientY })) });
  act(() => {
    target.dispatchEvent(ev);
  });
  return ev;
}

/** Makes an element report a real scroll range, which jsdom doesn't lay out. */
function scrollable(el: HTMLElement) {
  Object.defineProperty(el, 'scrollHeight', { configurable: true, value: 500 });
  Object.defineProperty(el, 'clientHeight', { configurable: true, value: 100 });
  el.scrollTop = 0;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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

  it('touch swipe inside a scrollable inner element does not change slide', () => {
    show();
    const list = screen.getByTestId('list');
    scrollable(list);
    touch(list, 'touchstart', [300]);
    const move = touch(list, 'touchmove', [200]);
    expect(move.defaultPrevented).toBe(false);
    touch(list, 'touchend', [], [200]);
    expect(currentDot()).toBe('Go to slide 1 of 5');
    expect(document.activeElement).not.toBe(section('ingested'));
    // The same swipe outside the scroller moves.
    const heading = screen.getByRole('heading', { name: 'Slide cover' });
    touch(heading, 'touchstart', [300]);
    expect(touch(heading, 'touchmove', [200]).defaultPrevented).toBe(true);
    touch(heading, 'touchend', [], [200]);
    expect(document.activeElement).toBe(section('ingested'));
  });

  it('two-finger gesture never prevents default and never moves', () => {
    show();
    const heading = screen.getByRole('heading', { name: 'Slide cover' });
    touch(heading, 'touchstart', [300]);
    touch(heading, 'touchstart', [300, 400]);
    expect(touch(heading, 'touchmove', [200, 450]).defaultPrevented).toBe(false);
    touch(heading, 'touchend', [450], [200]);
    expect(touch(heading, 'touchmove', [500]).defaultPrevented).toBe(false);
    touch(heading, 'touchend', [], [100]);
    expect(currentDot()).toBe('Go to slide 1 of 5');
    expect(document.activeElement).not.toBe(section('ingested'));
  });

  it('IntersectionObserver does not move the active dot during a programmatic move', () => {
    const observers: IntersectionObserverCallback[] = [];
    class CaptureObserver {
      constructor(cb: IntersectionObserverCallback) {
        observers.push(cb);
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }
    vi.stubGlobal('IntersectionObserver', CaptureObserver);
    show();
    const passBy = (id: string) => act(() => {
      for (const cb of observers) {
        cb([{ target: section(id), intersectionRatio: 0.7 } as unknown as IntersectionObserverEntry], {} as IntersectionObserver);
      }
    });
    act(() => {
      fireEvent.keyDown(window, { key: 'End' });
    });
    expect(currentDot()).toBe('Go to slide 5 of 5');
    passBy('reduced');
    expect(currentDot()).toBe('Go to slide 5 of 5');
    // Once the scroll ends, the observer drives the dots again (a scrollbar drag, say).
    act(() => {
      window.dispatchEvent(new Event('scrollend'));
    });
    passBy('drumroll');
    expect(currentDot()).toBe('Go to slide 4 of 5');
  });

  it('Shift+Space moves back', () => {
    show();
    act(() => {
      fireEvent.keyDown(window, { key: 'End' });
    });
    expect(document.activeElement).toBe(section('recap'));
    act(() => {
      fireEvent.keyDown(window, { key: ' ', shiftKey: true });
    });
    expect(document.activeElement).toBe(section('drumroll'));
  });
});
