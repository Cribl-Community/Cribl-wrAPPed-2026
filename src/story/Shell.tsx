import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Controls from './Controls';
import type { SlideSpec } from './model';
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

  const onActive = useCallback((i: number) => {
    activeRef.current = i;
    setActive(i);
  }, []);
  useBuild(rootRef, slides, onActive);

  /** Moves to slide `i` (clamped): scroll there, then focus the arriving section. */
  const go = useCallback((i: number) => {
    const els = rootRef.current?.querySelectorAll<HTMLElement>('[data-slide]');
    if (!els || els.length === 0) return;
    const n = Math.max(0, Math.min(els.length - 1, i));
    const el = els[n];
    activeRef.current = n;
    setActive(n);
    el.scrollIntoView({ behavior: reducedRef.current ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  }, []);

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
    let touchY: number | null = null;
    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0]?.clientY ?? null;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!innerCanScroll(e.target, 1) && !innerCanScroll(e.target, -1)) e.preventDefault();
    };
    const onTouchEnd = (e: TouchEvent) => {
      const end = e.changedTouches[0]?.clientY;
      if (touchY === null || end === undefined) return;
      const dir = pager.touch(touchY - end, performance.now());
      touchY = null;
      if (dir !== 0) move(dir);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = asElement(e.target);
      if (target?.closest(TYPING)) return;
      const r = pager.key(e.key, performance.now(), !!target?.closest(CONTROL));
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
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKey);
    };
  }, [go, pager]);

  const motion = reduced ? 'reduced' : paused ? 'paused' : 'full';

  return (
    <div ref={rootRef} className="shell" data-motion={motion}>
      <main className="story">
        {slides.map((s) => {
          const headingId = `slide-${s.id}-title`;
          return (
            <section key={s.id} className="slide" data-slide={s.id} tabIndex={-1} aria-labelledby={headingId}>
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
