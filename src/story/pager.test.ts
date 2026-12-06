import { describe, expect, it } from 'vitest';
import { createPager } from './pager';

describe('pager', () => {
  it('small nudge does nothing', () => {
    const p = createPager();
    expect(p.wheel(59, 0, 0)).toBe(0);
    // A separate nudge after the gesture ended starts from zero again.
    expect(p.wheel(59, 0, 1000)).toBe(0);
    expect(p.wheel(-59, 0, 2000)).toBe(0);
  });

  it('one gesture one slide', () => {
    const p = createPager();
    expect(p.wheel(30, 0, 0)).toBe(0);
    expect(p.wheel(30, 0, 16)).toBe(1);
    // Trackpad momentum: events every 16 ms, well past the lock, all ignored.
    for (let t = 32; t <= 1600; t += 16) expect(p.wheel(80, 0, t)).toBe(0);
  });

  it('new gesture after quiet moves again only after 750 ms gap', () => {
    const p = createPager();
    expect(p.wheel(60, 0, 0)).toBe(1);
    // Quiet for 300 ms ends the gesture, but the lock still holds.
    expect(p.wheel(60, 0, 300)).toBe(0);
    expect(p.wheel(60, 0, 749)).toBe(0);
    // Quiet again, and past the lock: moves.
    expect(p.wheel(60, 0, 1000)).toBe(1);
    expect(p.wheel(-60, 0, 2000)).toBe(-1);
  });

  it('deltaMode 1 lines scaled ×16', () => {
    const p = createPager();
    expect(p.wheel(3, 1, 0)).toBe(0); // 48 px
    expect(p.wheel(1, 1, 10)).toBe(1); // 64 px
    const q = createPager();
    expect(q.wheel(-4, 1, 0)).toBe(-1);
  });

  it('touch over 50px moves', () => {
    const p = createPager();
    expect(p.touch(50, 0)).toBe(0);
    expect(p.touch(51, 0)).toBe(1);
    expect(p.touch(-80, 100)).toBe(0); // locked
    expect(p.touch(-80, 800)).toBe(-1);
  });

  it('Space and PageDown ignored when a button has focus', () => {
    const p = createPager();
    expect(p.key(' ', 0, true)).toBeNull();
    expect(p.key('PageDown', 0, true)).toBeNull();
    expect(p.key('ArrowDown', 0, true)).toBe(1);
    expect(p.key(' ', 1000, false)).toBe(1);
    expect(p.key('PageDown', 2000, false)).toBe(1);
    // Handled but locked: 0, so the caller still stops the page scrolling natively.
    expect(p.key('ArrowUp', 2100, false)).toBe(0);
    expect(p.key('PageUp', 3000, false)).toBe(-1);
    expect(p.key('a', 4000, false)).toBeNull();
  });

  it('Home/End', () => {
    const p = createPager();
    expect(p.key('Home', 0, false)).toBe('first');
    expect(p.key('End', 0, true)).toBe('last');
  });

  it('Shift+Space goes back, and is left alone on a control', () => {
    const p = createPager();
    expect(p.key(' ', 0, false, true)).toBe(-1);
    expect(p.key(' ', 1000, true, true)).toBeNull();
  });
});
