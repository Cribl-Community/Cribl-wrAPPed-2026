import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Background from '../bg/Background';
import { slidePalette } from '../bg/palette';
import Controls from './Controls';
import ErrorBoundary from './ErrorBoundary';
import { showsIan } from './model';
import type { SlideSpec } from './model';
import { GATE_FALLBACK_MS, nearestTop } from './activeGate';
import { createPager } from './pager';
import { useBuild } from './useBuild';
import { useMotionPrefs } from './useMotionPrefs';
import './motion/motion.css';
import './shell.css';

interface ShellProps {
  slides: SlideSpec[];
  staleDays?: number;
  /** One slide's content. Its heading must carry `headingId`, which labels the section. */
  renderSlide(slide: SlideSpec, headingId: string): ReactNode;
}

/** Typing targets keep every key to themselves. */
const TYPING = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
/** On these, Space and Page Down press the control instead of moving. */
const CONTROL = 'button, a[href], summary, [role="button"], [role="link"]';

const asElement = (t: EventTarget | null): Element | null => (t instanceof Element ? t : null);

/**
 * The inner scroller (a long list) at or above `t` that can still scroll in the direction `dy`, or
 * null. Inner scrollers keep the wheel and keys until they reach an edge. Ported from the prototype.
 */
function scrollerFor(t: EventTarget | null, dy: number): HTMLElement | null {
  for (let el = asElement(t) as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
    const st = getComputedStyle(el);
    if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight) {
      if (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return el;
      if (dy < 0 && el.scrollTop > 0) return el;
    }
  }
  return null;
}
const innerCanScroll = (t: EventTarget | null, dy: number): boolean => scrollerFor(t, dy) !== null;

/** The direction a scrolling key goes, or 0 for any other key (Home and End always page). */
function keyDir(key: string, shift: boolean): -1 | 0 | 1 {
  if (key === ' ') return shift ? -1 : 1;
  if (key === 'ArrowDown' || key === 'PageDown') return 1;
  if (key === 'ArrowUp' || key === 'PageUp') return -1;
  return 0;
}

/** How far a key scrolls a hovered scroller: about a line for arrows, most of a box for the rest. */
const keyStep = (key: string, el: HTMLElement): number =>
  key === 'ArrowDown' || key === 'ArrowUp' ? 40 : Math.max(40, Math.round(el.clientHeight * 0.875));

/**
 * The story: one section per slide, paged so one gesture moves one slide, with builds as slides
 * arrive and always-visible controls. Sets `data-motion="full|reduced|paused"` on its root.
 */
export default function Shell({ slides, staleDays, renderSlide }: ShellProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [pager] = useState(createPager);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const { reduced, paused, togglePause } = useMotionPrefs();
  const reducedRef = useRef(reduced);
  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  /**
   * While a programmatic move scrolls past other slides, the observer's "active" reports are
   * ignored, so the dots don't flicker and a key press moves from the target. A long smooth jump
   * (End, Home, a far dot) takes about 1.6 s in Chromium, longer than the pager lock, so the gate
   * lasts until `scrollend`, or `GATE_FALLBACK_MS` if that never fires. When it ends, the active
   * slide is re-read from the section positions, which also catches a user scroll during the gate.
   */
  const moving = useRef(false);
  const gateTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onActive = useCallback((i: number) => {
    if (moving.current) return;
    activeRef.current = i;
    setActive(i);
  }, []);
  /**
   * Only the active slide is reachable: the rest are `inert`, so Tab never pulls the story to a
   * hidden control (the nav, Pause and the dots sit outside). Owned here, not by a JSX prop, so a
   * lift in go() can never be left behind by a render React skips.
   */
  const applyInert = useCallback((i: number) => {
    rootRef.current?.querySelectorAll<HTMLElement>('[data-slide]').forEach((x, k) => x.toggleAttribute('inert', k !== i));
  }, []);
  useLayoutEffect(() => {
    applyInert(active);
  }, [active, slides, applyInert]);
  const endGate = useCallback(() => {
    clearTimeout(gateTimer.current);
    gateTimer.current = undefined;
    if (!moving.current) return;
    moving.current = false;
    const els = rootRef.current?.querySelectorAll<HTMLElement>('[data-slide]');
    if (!els || els.length === 0) return;
    // Nothing is leaving or arriving any more. A redirected move (End, then Home) or a move the
    // reader scrolled away from can leave a mark on a slide the observer never reports again, and
    // a stale `.out` hides Ian there; so clear the marks on every slide.
    els.forEach((x) => {
      x.classList.remove('out', 'arriving');
      delete x.dataset.next;
    });
    const i = nearestTop(els, activeRef.current);
    activeRef.current = i;
    setActive(i);
    applyInert(i);
  }, [applyInert]);
  useEffect(() => () => clearTimeout(gateTimer.current), []);
  useBuild(rootRef, slides, onActive);

  /** Moves to slide `i` (clamped): scroll there, then focus the arriving section. */
  const go = useCallback((i: number) => {
    const els = rootRef.current?.querySelectorAll<HTMLElement>('[data-slide]');
    if (!els || els.length === 0) return;
    const n = Math.max(0, Math.min(els.length - 1, i));
    const el = els[n];
    // The leaving slide starts its exits now, as the move starts, not when it's nearly off screen
    // (motion brief: Ian's exit). `.out` clears once it has left (useBuild) or when it's the target.
    const leaving = els[activeRef.current];
    // The target is marked `.arriving` at the same moment, so Ian's entrance starts with the move
    // and cross-fades with the leaving Ian's exit (`.in` only lands at 25% visible, ~230 ms in).
    // It clears when `.in` lands (useBuild), on the next move, and when the move ends.
    els.forEach((x) => x.classList.remove('arriving'));
    // Only a one-slide move: a far jump scrolls for over a second, so the entrance would finish
    // off-screen; the target builds on `.in` instead.
    const adjacent = Math.abs(n - activeRef.current) === 1;
    if (leaving && leaving !== el) {
      leaving.classList.add('out');
      // What comes next picks the leaving Ian's exit curve (ian.css, ruling R37): into a slide that
      // shows Ian (`data-ian`), the incoming Ian fades in from the click, so the outgoing one holds
      // and the scroll carries him off.
      if (el.dataset.ian !== undefined) leaving.dataset.next = 'ian';
      else delete leaving.dataset.next;
      if (adjacent && !el.classList.contains('in')) el.classList.add('arriving');
    }
    el.classList.remove('out');
    delete el.dataset.next;
    // Only the active slide is reachable (the rest are `inert`). The layout effect moves it on the
    // next render; lift it now so the focus below lands and the target's controls work at once.
    el.removeAttribute('inert');
    activeRef.current = n;
    setActive(n);
    moving.current = true;
    clearTimeout(gateTimer.current);
    gateTimer.current = setTimeout(endGate, GATE_FALLBACK_MS);
    el.scrollIntoView({ behavior: reducedRef.current ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  }, [endGate]);

  useEffect(() => {
    const move = (dir: -1 | 1) => {
      const count = rootRef.current?.querySelectorAll('[data-slide]').length ?? 0;
      const next = activeRef.current + dir;
      if (next >= 0 && next < count) go(next);
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || innerCanScroll(e.target, e.deltaY)) return;
      e.preventDefault();
      const dir = pager.wheel(e.deltaY, e.deltaMode, performance.now());
      if (dir !== 0) move(dir);
    };
    /**
     * One touch gesture, from the first finger down to the last finger up. It never moves a slide
     * if it ever had two fingers (pinch-zoom stays native) or began in an inner scroller that can
     * scroll the way the swipe went.
     */
    let gesture: { y: number; canDown: boolean; canUp: boolean; multi: boolean } | null = null;
    const onTouchStart = (e: TouchEvent) => {
      if (gesture) {
        if (e.touches.length > 1) gesture.multi = true;
        return;
      }
      const y = e.touches[0]?.clientY;
      if (y === undefined) return;
      gesture = { y, canDown: innerCanScroll(e.target, 1), canUp: innerCanScroll(e.target, -1), multi: e.touches.length > 1 };
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1 && gesture) gesture.multi = true;
      if (e.touches.length > 1 || gesture?.multi) return;
      if (!innerCanScroll(e.target, 1) && !innerCanScroll(e.target, -1)) e.preventDefault();
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!gesture || e.touches.length > 0) return;
      const g = gesture;
      gesture = null;
      const end = e.changedTouches[0]?.clientY;
      if (g.multi || end === undefined) return;
      const dy = g.y - end;
      if ((dy > 0 && g.canDown) || (dy < 0 && g.canUp)) return;
      const dir = pager.touch(dy, performance.now());
      if (dir !== 0) move(dir);
    };
    const onTouchCancel = () => {
      gesture = null;
    };
    const onScrollEnd = () => endGate();
    /** The element under the pointer, so keys can scroll a hovered list that doesn't have focus. */
    let hovered: Element | null = null;
    const onPointerOver = (e: MouseEvent) => {
      hovered = asElement(e.target);
    };
    const onPointerOut = (e: MouseEvent) => {
      if (e.relatedTarget === null) hovered = null;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = asElement(e.target);
      if (target?.closest(TYPING)) return;
      const onControl = !!target?.closest(CONTROL);
      // Inner scrollers scroll on their own until they reach an edge; only then does the key page.
      const dir = keyDir(e.key, e.shiftKey);
      const pressesControl = onControl && (e.key === ' ' || e.key === 'PageDown');
      if (dir !== 0 && !pressesControl) {
        // A focused scroller: the browser scrolls it.
        if (innerCanScroll(target, dir)) return;
        // A hovered one: the browser won't send it keys, so scroll it here.
        const h = hovered?.isConnected && !hovered.closest('[inert]') ? scrollerFor(hovered, dir) : null;
        if (h) {
          e.preventDefault();
          const top = dir * keyStep(e.key, h);
          if (typeof h.scrollBy === 'function') h.scrollBy({ top, behavior: reducedRef.current ? 'auto' : 'smooth' });
          else h.scrollTop += top;
          return;
        }
      }
      const r = pager.key(e.key, performance.now(), onControl, e.shiftKey);
      if (r === null) return;
      e.preventDefault();
      if (r === 'first') go(0);
      else if (r === 'last') go(Number.MAX_SAFE_INTEGER);
      else if (r !== 0) move(r);
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchCancel);
    window.addEventListener('keydown', onKey);
    window.addEventListener('mouseover', onPointerOver);
    window.addEventListener('mouseout', onPointerOut);
    window.addEventListener('scrollend', onScrollEnd);
    document.addEventListener('scrollend', onScrollEnd);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchCancel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mouseover', onPointerOver);
      window.removeEventListener('mouseout', onPointerOut);
      window.removeEventListener('scrollend', onScrollEnd);
      document.removeEventListener('scrollend', onScrollEnd);
    };
  }, [go, pager, endGate]);

  const motion = reduced ? 'reduced' : paused ? 'paused' : 'full';

  return (
    <div ref={rootRef} className="shell" data-motion={motion}>
      <Background palette={slidePalette(slides, active)} paused={paused} reduced={reduced} />
      <main className="story">
        {slides.map((s) => {
          const headingId = `slide-${s.id}-title`;
          return (
            <section
              key={s.id}
              className="slide"
              data-slide={s.id}
              data-ian={showsIan(s) ? '' : undefined}
              tabIndex={-1}
              aria-labelledby={headingId}
            >
              {/* One slide that throws is an empty, still-labelled slide; the story goes on. */}
              <ErrorBoundary fallback={<h2 id={headingId} className="sr-only">Slide unavailable</h2>}>
                {renderSlide(s, headingId)}
              </ErrorBoundary>
            </section>
          );
        })}
      </main>
      <Controls
        count={slides.length}
        active={active}
        paused={paused}
        staleDays={staleDays}
        onGo={go}
        onTogglePause={togglePause}
      />
    </div>
  );
}
