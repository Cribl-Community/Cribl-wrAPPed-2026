// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GATE_FALLBACK_MS } from './activeGate';
import { readFileSync } from 'node:fs';
import Shell from './Shell';
import { BUILD_BUDGET_MS } from './useBuild';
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

/** Captures the IntersectionObserver callbacks; `pass(id, ratio)` reports a slide at that ratio. */
function captureObserversForOut() {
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
  return (id: string, ratio: number) => act(() => {
    for (const cb of observers) {
      cb([{ target: section(id), intersectionRatio: ratio } as unknown as IntersectionObserverEntry], {} as IntersectionObserver);
    }
  });
}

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

  it('makes every slide but the active one inert, and never the controls', () => {
    show();
    const inert = () => SLIDES.filter((s) => section(s.id).hasAttribute('inert')).map((s) => s.id);
    expect(inert()).toEqual(['ingested', 'reduced', 'drumroll', 'recap']);
    for (const b of screen.getAllByRole('button')) expect(b.closest('[inert]')).toBeNull();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Go to slide 4 of 5' }));
    });
    expect(inert()).toEqual(['cover', 'ingested', 'reduced', 'recap']);
  });

  it('go() lifts inert from the target before it focuses it', () => {
    show();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    let inertAtFocus: boolean | undefined;
    focus.mockImplementation(function (this: HTMLElement) {
      if (this === section('reduced')) inertAtFocus = this.hasAttribute('inert');
    });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Go to slide 3 of 5' }));
    });
    expect(inertAtFocus).toBe(false);
    expect(section('reduced').hasAttribute('inert')).toBe(false);
    expect(section('cover').hasAttribute('inert')).toBe(true);
  });

  it('moves inert with the active slide when the reader scrolls (observer, no go())', () => {
    const pass = captureObserversForOut();
    show();
    pass('ingested', 0.6);
    expect(section('ingested').hasAttribute('inert')).toBe(false);
    expect(section('cover').hasAttribute('inert')).toBe(true);
    expect(screen.getByRole('button', { name: 'Go to slide 2 of 5' }).getAttribute('aria-current')).toBe('step');
  });

  it('marks the leaving slide .out as go() fires, so its exits start with the move', () => {
    const pass = captureObserversForOut();
    show();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    });
    expect(section('cover').classList.contains('out')).toBe(true);
    expect(section('ingested').classList.contains('out')).toBe(false);
    // Once it has left, the mark clears, so coming back by any route rebuilds it.
    pass('cover', 0.02);
    expect(section('cover').classList.contains('out')).toBe(false);
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Previous slide' }));
    });
    expect(section('ingested').classList.contains('out')).toBe(true);
    expect(section('cover').classList.contains('out')).toBe(false);
  });

  it('marks the target .arriving with .out on the leaving slide; it clears and never sticks', () => {
    vi.useFakeTimers();
    try {
      const pass = captureObserversForOut();
      show();
      const arriving = () => [...document.querySelectorAll('[data-slide].arriving')].map((e) => e.getAttribute('data-slide'));
      act(() => {
        fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
      });
      // Set in the same go() as .out, so Ian's entrance starts with the move.
      expect(section('cover').classList.contains('out')).toBe(true);
      expect(arriving()).toEqual(['ingested']);
      // Clears when .in lands.
      pass('ingested', 0.3);
      expect(section('ingested').classList.contains('in')).toBe(true);
      expect(arriving()).toEqual([]);
      // The next move clears any earlier mark; a target already built isn't marked.
      act(() => {
        fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
      });
      expect(arriving()).toEqual(['reduced']);
      act(() => {
        fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
      });
      expect(arriving()).toEqual(['drumroll']);
      act(() => {
        fireEvent.click(screen.getByRole('button', { name: 'Go to slide 2 of 5' }));
      });
      expect(arriving()).toEqual([]);
      // A far jump never marks its target: its entrance would play off-screen (it builds on .in).
      act(() => {
        fireEvent.click(screen.getByRole('button', { name: 'Go to slide 5 of 5' }));
      });
      expect(arriving()).toEqual([]);
      act(() => {
        fireEvent.click(screen.getByRole('button', { name: 'Go to slide 2 of 5' }));
      });
      expect(arriving()).toEqual([]);
      // A move that never builds its target (the reader scrolled away) clears when the move ends.
      act(() => {
        fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
      });
      expect(arriving()).toEqual(['reduced']);
      act(() => {
        vi.advanceTimersByTime(GATE_FALLBACK_MS + 10);
      });
      expect(arriving()).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('marks the leaving slide data-next="ian" only when the target shows Ian (callouts, drumroll, recap), and clears it', () => {
    const pass = captureObserversForOut();
    const c = (id: 'packrat' | 'inquisitor'): SlideSpec => ({ id: `callout-${id}`, callout: { id, name: id, line: id } });
    render(
      <Shell
        slides={[{ id: 'cover' }, { id: 'ingested' }, c('packrat'), c('inquisitor'), { id: 'drumroll' }, { id: 'recap' }]}
        renderSlide={(s, headingId) => <h2 id={headingId}>Slide {s.id}</h2>}
      />,
    );
    // The per-slide flag Shell reads (ruling R37).
    const flagged = [...document.querySelectorAll<HTMLElement>('[data-slide]')].filter((x) => x.dataset.ian !== undefined).map((x) => x.dataset.slide);
    expect(flagged).toEqual(['cover', 'callout-packrat', 'callout-inquisitor', 'drumroll', 'recap']);
    const next = (id: string) => section(id).dataset.next;
    const step = () => act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    });
    const back = () => act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Previous slide' }));
    });
    step(); // cover → Ingested: no Ian there, so the fast exit
    expect(section('cover').classList.contains('out')).toBe(true);
    expect(next('cover')).toBeUndefined();
    step(); // Ingested → Pack Rat
    expect(next('ingested')).toBe('ian');
    step(); // Pack Rat → Inquisitor
    expect(next('callout-packrat')).toBe('ian');
    step(); // Inquisitor → drumroll (the silhouette)
    expect(next('callout-inquisitor')).toBe('ian');
    step(); // drumroll → recap (the costumed Ian)
    expect(next('drumroll')).toBe('ian');
    // Clears with .out once the slide has left, and on the slide it pages back to.
    pass('callout-packrat', 0.02);
    expect(next('callout-packrat')).toBeUndefined();
    back(); // recap → drumroll
    expect(next('recap')).toBe('ian');
    expect(next('drumroll')).toBeUndefined();
    back(); // drumroll → Inquisitor
    expect(next('drumroll')).toBe('ian');
    expect(next('callout-inquisitor')).toBeUndefined();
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

  /** Captures the IntersectionObserver callbacks so a test can report a slide passing by. */
  function captureObservers() {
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
    return (id: string) => act(() => {
      for (const cb of observers) {
        cb([{ target: section(id), intersectionRatio: 0.7 } as unknown as IntersectionObserverEntry], {} as IntersectionObserver);
      }
    });
  }

  /** Lays the sections out 900 px apart with `landed` at the viewport top (jsdom has no layout). */
  function layOut(landed: string) {
    const order: string[] = SLIDES.map((s) => s.id);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const i = order.indexOf(this.dataset.slide ?? '');
      const top = i < 0 ? 0 : (i - order.indexOf(landed)) * 900;
      return { top, bottom: top + 900, left: 0, right: 1200, width: 1200, height: 900, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
  }

  it('holds the active dot through a long smooth jump (1000 ms in, no scrollend yet)', () => {
    vi.useFakeTimers();
    try {
      const passBy = captureObservers();
      show();
      act(() => {
        fireEvent.keyDown(window, { key: 'End' });
      });
      expect(currentDot()).toBe('Go to slide 5 of 5');
      // Past the 750 ms pager lock, the scroll is still passing slide 4 (live: 13 → 12 → 13).
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      passBy('drumroll');
      expect(currentDot()).toBe('Go to slide 5 of 5');
      act(() => {
        vi.advanceTimersByTime(500);
      });
      passBy('reduced');
      expect(currentDot()).toBe('Go to slide 5 of 5');
    } finally {
      vi.useRealTimers();
    }
  });

  it('recomputes the active slide from section positions at scrollend', () => {
    const passBy = captureObservers();
    show();
    act(() => {
      fireEvent.keyDown(window, { key: 'End' });
    });
    passBy('drumroll');
    expect(currentDot()).toBe('Go to slide 5 of 5');
    // The user scrolled back during the move: slide 3 is at the top when the scroll ends.
    layOut('reduced');
    act(() => {
      window.dispatchEvent(new Event('scrollend'));
    });
    expect(currentDot()).toBe('Go to slide 3 of 5');
    // A key press now moves from the recomputed slide.
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowDown' });
    });
    expect(document.activeElement).toBe(section('drumroll'));
  });

  it('ends the gate at the fallback when scrollend never fires, and recomputes', () => {
    vi.useFakeTimers();
    try {
      const passBy = captureObservers();
      show();
      act(() => {
        fireEvent.keyDown(window, { key: 'End' });
      });
      layOut('recap');
      act(() => {
        vi.advanceTimersByTime(GATE_FALLBACK_MS - 1);
      });
      passBy('drumroll');
      expect(currentDot()).toBe('Go to slide 5 of 5');
      layOut('drumroll');
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(currentDot()).toBe('Go to slide 4 of 5');
      // After the gate, the observer drives the dots again.
      passBy('ingested');
      expect(currentDot()).toBe('Go to slide 2 of 5');
    } finally {
      vi.useRealTimers();
    }
  });

  it('clears every stale .out, .arriving and data-next when a move ends, the redirected leaver included', () => {
    vi.useFakeTimers();
    try {
      captureObserversForOut();
      show();
      // End, then Home before the recap arrives: the recap was marked as it left, and the observer
      // never reports it again (it never got on screen).
      act(() => {
        fireEvent.keyDown(window, { key: 'End' });
      });
      act(() => {
        fireEvent.keyDown(window, { key: 'Home' });
      });
      expect(section('recap').classList.contains('out')).toBe(true);
      expect(section('recap').dataset.next).toBe('ian');
      act(() => {
        window.dispatchEvent(new Event('scrollend'));
      });
      const marked = [...document.querySelectorAll<HTMLElement>('[data-slide]')]
        .filter((x) => x.classList.contains('out') || x.classList.contains('arriving') || x.dataset.next !== undefined);
      expect(marked).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('re-asserts inert when a move ends, so a lifted slide never stays reachable', () => {
    show();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    });
    section('recap').removeAttribute('inert');
    act(() => {
      window.dispatchEvent(new Event('scrollend'));
    });
    const inert = () => SLIDES.filter((s) => section(s.id).hasAttribute('inert')).map((s) => s.id);
    expect(inert()).toEqual(['cover', 'reduced', 'drumroll', 'recap']);
  });

  describe('keys and inner scrollers', () => {
    const key = (target: EventTarget, k: string, shiftKey = false) => {
      const ev = new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true, cancelable: true });
      act(() => {
        target.dispatchEvent(ev);
      });
      return ev;
    };

    it('a focused scroller that can still scroll keeps ↓, PageDown and Space (the browser scrolls it)', () => {
      show();
      const list = screen.getByTestId('list');
      scrollable(list);
      for (const k of ['ArrowDown', 'PageDown', ' ']) {
        const ev = key(list, k);
        expect(ev.defaultPrevented).toBe(false);
        expect(currentDot()).toBe('Go to slide 1 of 5');
      }
    });

    it('a focused scroller at its edge lets the key turn the page', () => {
      show();
      const list = screen.getByTestId('list');
      scrollable(list);
      list.scrollTop = 400;
      const ev = key(list, 'ArrowDown');
      expect(ev.defaultPrevented).toBe(true);
      expect(currentDot()).toBe('Go to slide 2 of 5');
    });

    it('↑, PageUp and Shift+Space scroll a focused scroller back before they page', () => {
      show();
      const list = screen.getByTestId('list');
      scrollable(list);
      list.scrollTop = 200;
      for (const [k, shift] of [['ArrowUp', false], ['PageUp', false], [' ', true]] as const) {
        expect(key(list, k, shift).defaultPrevented).toBe(false);
      }
      expect(currentDot()).toBe('Go to slide 1 of 5');
    });

    it('a hovered scroller that can scroll takes the key, scrolled by the app', () => {
      show();
      const list = screen.getByTestId('list');
      scrollable(list);
      fireEvent.mouseOver(list);
      const ev = key(section('cover'), 'ArrowDown');
      expect(ev.defaultPrevented).toBe(true);
      expect(list.scrollTop).toBeGreaterThan(0);
      expect(currentDot()).toBe('Go to slide 1 of 5');
      const before = list.scrollTop;
      key(section('cover'), 'PageDown');
      expect(list.scrollTop).toBeGreaterThan(before);
      expect(currentDot()).toBe('Go to slide 1 of 5');
      // At its bottom edge, the key turns the page.
      list.scrollTop = 400;
      key(section('cover'), 'ArrowDown');
      expect(currentDot()).toBe('Go to slide 2 of 5');
    });

    it('a hovered scroller does not take keys once the pointer has left the page', () => {
      show();
      const list = screen.getByTestId('list');
      scrollable(list);
      fireEvent.mouseOver(list);
      fireEvent.mouseOut(list, { relatedTarget: null });
      key(section('cover'), 'ArrowDown');
      expect(list.scrollTop).toBe(0);
      expect(currentDot()).toBe('Go to slide 2 of 5');
    });

    it('Space on a button inside a scroller still presses the button', () => {
      render(
        <Shell
          slides={SLIDES}
          renderSlide={(s, headingId) => (
            <>
              <h2 id={headingId}>Slide {s.id}</h2>
              {s.id === 'cover' && <div data-testid="box" style={{ overflowY: 'auto' }}><button type="button">Press</button></div>}
            </>
          )}
        />,
      );
      scrollable(screen.getByTestId('box'));
      const ev = key(screen.getByRole('button', { name: 'Press' }), ' ');
      expect(ev.defaultPrevented).toBe(false);
      expect(currentDot()).toBe('Go to slide 1 of 5');
    });
  });

  it('marks a slide .built once its build budget has passed, and clears it when the slide un-builds', () => {
    vi.useFakeTimers();
    try {
      const pass = captureObserversForOut();
      show();
      pass('ingested', 0.3);
      expect(section('ingested').classList.contains('in')).toBe(true);
      act(() => {
        vi.advanceTimersByTime(BUILD_BUDGET_MS - 1);
      });
      expect(section('ingested').classList.contains('built')).toBe(false);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(section('ingested').classList.contains('built')).toBe(true);
      pass('ingested', 0.02);
      expect(section('ingested').classList.contains('built')).toBe(false);
      // A slide that leaves before its budget is up never gets the mark late.
      pass('reduced', 0.3);
      pass('reduced', 0.02);
      act(() => {
        vi.advanceTimersByTime(BUILD_BUDGET_MS);
      });
      expect(section('reduced').classList.contains('built')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('BUILD_BUDGET_MS is the --build-budget token', () => {
    const css = readFileSync('src/story/motion/motion.css', 'utf8');
    expect(css).toMatch(new RegExp(`--build-budget:\\s*${BUILD_BUDGET_MS}ms;`));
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
