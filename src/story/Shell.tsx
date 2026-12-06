import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Background from '../bg/Background';
import { slidePalette } from '../bg/palette';
import Controls from './Controls';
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
 * Inner scrollers (a long list) keep the wheel until they reach an edge in the direction `dy`.
 * Ported from the prototype.
 */
function innerCanScroll(t: EventTarget | null, dy: number): boolean {
  for (let el = asElement(t) as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
    const st = getComputedStyle(el);
    if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight) {
      if (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
      if (dy < 0 && el.scrollTop > 0) return true;
    }
  }
  return false;
}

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
  const endGate = useCallback(() => {
    clearTimeout(gateTimer.current);
    gateTimer.current = undefined;
    if (!moving.current) return;
    moving.current = false;
    const els = rootRef.current?.querySelectorAll<HTMLElement>('[data-slide]');
    if (!els || els.length === 0) return;
    // A move that never reached its target (the reader scrolled elsewhere) leaves no `.arriving`.
    els.forEach((x) => x.classList.remove('arriving'));
    const i = nearestTop(els, activeRef.current);
    activeRef.current = i;
    setActive(i);
  }, []);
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
    if (leaving && leaving !== el) {
      leaving.classList.add('out');
      // What comes next picks the leaving Ian's exit curve (ian.css, ruling R37): into a slide that
      // shows Ian (`data-ian`), the incoming Ian fades in from the click, so the outgoing one holds
      // and the scroll carries him off.
      if (el.dataset.ian !== undefined) leaving.dataset.next = 'ian';
      else delete leaving.dataset.next;
      if (!el.classList.contains('in')) el.classList.add('arriving');
    }
    el.classList.remove('out');
    delete el.dataset.next;
    // Only the active slide is reachable (the rest are `inert`). React lifts it on the next render;
    // lift it now so the focus below lands and the target's controls work at once.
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
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = asElement(e.target);
      if (target?.closest(TYPING)) return;
      const r = pager.key(e.key, performance.now(), !!target?.closest(CONTROL), e.shiftKey);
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
    window.addEventListener('scrollend', onScrollEnd);
    document.addEventListener('scrollend', onScrollEnd);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchCancel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scrollend', onScrollEnd);
      document.removeEventListener('scrollend', onScrollEnd);
    };
  }, [go, pager, endGate]);

  const motion = reduced ? 'reduced' : paused ? 'paused' : 'full';

  return (
    <div ref={rootRef} className="shell" data-motion={motion}>
      <Background palette={slidePalette(slides, active)} paused={paused} reduced={reduced} />
      <main className="story">
        {slides.map((s, i) => {
          const headingId = `slide-${s.id}-title`;
          return (
            <section
              key={s.id}
              className="slide"
              data-slide={s.id}
              data-ian={showsIan(s) ? '' : undefined}
              tabIndex={-1}
              aria-labelledby={headingId}
              // Off-screen slides are out of the tab order and the accessibility tree, so Tab never
              // pulls the story to a hidden control. The nav, Pause and the dots sit outside.
              inert={i !== active}
            >
              {renderSlide(s, headingId)}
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
