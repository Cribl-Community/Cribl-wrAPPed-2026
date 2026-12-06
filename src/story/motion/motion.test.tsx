// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { isInaccessible } from '@testing-library/dom';
import { cleanup, render, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import Chars from './Chars';
import Odometer from './Odometer';
import Scramble from './Scramble';
import Words from './Words';

afterEach(cleanup);

/** A primitive the way the story renders it: inside a slide section, under the motion root. */
function inSlide(node: ReactNode, motion: 'full' | 'reduced' | 'paused' = 'full') {
  return render(
    <div data-motion={motion}>
      <section data-slide="s" className="slide in" aria-label="slide">
        <p>{node}</p>
      </section>
    </div>,
  );
}

/** Every glyph inside `el` is hidden from assistive tech, by an `aria-hidden` element below `el`. */
function splitPartsHidden(el: HTMLElement) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    n++;
    expect(isInaccessible(node.parentElement!), `"${node.textContent}" is exposed`).toBe(true);
    const hidden = node.parentElement?.closest('[aria-hidden="true"]');
    expect(hidden, `"${node.textContent}" is exposed`).not.toBeNull();
    expect(el.contains(hidden!) && hidden !== el).toBe(true);
  }
  expect(n).toBeGreaterThan(0);
}

async function noAxeViolations(container: HTMLElement) {
  const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
  expect(r.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

describe('Words', () => {
  it('› exposes final value to assistive tech, hides split parts', async () => {
    const { container } = inSlide(<Words text="Data you moved this year" hl={[{ w: 'moved', c: 'violet' }]} />);
    const el = screen.getByRole('img', { name: 'Data you moved this year' });
    expect(screen.getByLabelText('Data you moved this year')).toBe(el);
    expect(screen.queryByText('moved')).not.toBeNull(); // the glyphs are painted…
    expect(isInaccessible(within(el).getByText('moved'))).toBe(true); // …but never announced on their own
    expect(isInaccessible(el)).toBe(false);
    splitPartsHidden(el);
    await noAxeViolations(container);
  });

  it('splits into one masked word per word, highlight words carry their color', () => {
    inSlide(<Words text="You built, moved and tamed it" hl={[{ w: 'built', c: 'teal' }, { w: 'Tamed', c: 'kumquat' }]} />);
    const el = screen.getByRole('img', { name: 'You built, moved and tamed it' });
    const words = el.querySelectorAll<HTMLElement>('.m-word');
    expect([...words].map((w) => w.textContent)).toEqual(['You', 'built,', 'moved', 'and', 'tamed', 'it']);
    expect([...words].map((w) => w.style.getPropertyValue('--i'))).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(within(el).getByText('built,').closest('.m-word')?.className).toContain('m-hl-teal');
    expect(within(el).getByText('tamed').closest('.m-word')?.className).toContain('m-hl-kumquat');
    expect(within(el).getByText('moved').closest('.m-word')?.className).not.toContain('m-hl');
  });

  it('highlight sheen is a loop on its own element, so pause never freezes the build', () => {
    inSlide(<Words text="moved" hl={[{ w: 'moved', c: 'cyan' }]} />);
    const ink = within(screen.getByRole('img', { name: 'moved' })).getByText('moved');
    expect(ink.classList.contains('loop')).toBe(true);
    expect(ink.classList.contains('m-word')).toBe(false);
  });
});

describe('Chars', () => {
  it('› exposes final value to assistive tech, hides split parts', async () => {
    const { container } = render(
      <div data-motion="full">
        <section data-slide="s" className="slide in" aria-labelledby="h">
          <h2 id="h"><Chars text="Pipeline Pro" gradient /></h2>
        </section>
      </div>,
    );
    const el = screen.getByRole('img', { name: 'Pipeline Pro' });
    expect(screen.getByLabelText('Pipeline Pro', { selector: '.m-chars' })).toBe(el);
    // The heading (and so the slide it labels) is named from the final text, not the letters.
    expect(screen.getByRole('heading', { name: 'Pipeline Pro' })).toBeDefined();
    expect(screen.getByRole('region', { name: 'Pipeline Pro' })).toBeDefined();
    splitPartsHidden(el);
    await noAxeViolations(container);
  });

  it('one letter per span, numbered across words, gradient letters sheen as a loop', () => {
    inSlide(<Chars text="Edge Ranger" gradient />);
    const letters = [...screen.getByRole('img', { name: 'Edge Ranger' }).querySelectorAll<HTMLElement>('.m-ch')];
    expect(letters.map((l) => l.textContent).join('')).toBe('EdgeRanger');
    expect(letters.map((l) => l.style.getPropertyValue('--i'))).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
    expect(letters.every((l) => l.classList.contains('m-grad') && l.classList.contains('loop'))).toBe(true);
  });

  it('without gradient the letters inherit the text color and never loop', () => {
    inSlide(<Chars text="2026" />);
    const letters = [...screen.getByRole('img', { name: '2026' }).querySelectorAll('.m-ch')];
    expect(letters.some((l) => l.classList.contains('loop'))).toBe(false);
  });
});

describe('Odometer', () => {
  it('› exposes final value to assistive tech, hides split parts', async () => {
    const { container } = inSlide(<Odometer text="1,234.5" />);
    const el = screen.getByRole('img', { name: '1,234.5' });
    expect(screen.getByLabelText('1,234.5')).toBe(el);
    splitPartsHidden(el);
    await noAxeViolations(container);
  });

  it('one rolling strip per digit, landing on its value, separators stay put', () => {
    inSlide(<Odometer text="1,204" />);
    const el = screen.getByRole('img', { name: '1,204' });
    const strips = [...el.querySelectorAll<HTMLElement>('.m-odo-strip')];
    expect(strips.map((s) => s.style.getPropertyValue('--d'))).toEqual(['1', '2', '0', '4']);
    expect(strips.map((s) => s.style.getPropertyValue('--i'))).toEqual(['0', '1', '2', '3']);
    // 0–9 twice: it rolls a full turn, then on to the digit.
    expect(strips[0].children).toHaveLength(20);
    expect(strips[3].children[14].textContent).toBe('4');
    expect(el.querySelector('.m-odo-sep')?.textContent).toBe(',');
    expect(el.style.getPropertyValue('--n')).toBe('4');
  });
});

describe('Scramble', () => {
  it('› exposes final value to assistive tech, hides split parts', async () => {
    const { container } = inSlide(<Scramble value={1234} suffix="%" />);
    const el = screen.getByRole('img', { name: '1,234%' });
    expect(screen.getByLabelText('1,234%')).toBe(el);
    splitPartsHidden(el);
    await noAxeViolations(container);
  });

  it('each digit steps through random glyphs and lands on its value', () => {
    let k = 0;
    const seq = [0.05, 0.95, 0.55];
    inSlide(<Scramble value={42} rng={() => seq[k++ % seq.length]} />);
    const strips = [...screen.getByRole('img', { name: '42' }).querySelectorAll<HTMLElement>('.m-scr-strip')];
    expect(strips).toHaveLength(2);
    for (const [i, s] of strips.entries()) {
      const glyphs = [...s.children].map((c) => c.textContent);
      expect(glyphs.at(-1)).toBe('42'[i]);
      expect(s.style.getPropertyValue('--k')).toBe(String(glyphs.length - 1));
      expect(glyphs.slice(0, -1).every((g) => /^\d$/.test(g ?? ''))).toBe(true);
    }
    expect([...strips[0].children].slice(0, 3).map((c) => c.textContent)).toEqual(['0', '9', '5']);
  });

  it('is deterministic without an injected rng (no flaky renders)', () => {
    const a = inSlide(<Scramble value={987} />).container.innerHTML;
    cleanup();
    const b = inSlide(<Scramble value={987} />).container.innerHTML;
    expect(a).toBe(b);
  });

  it('formats with en-US grouping and keeps the suffix static', () => {
    inSlide(<Scramble value={1500000} suffix=" GB" />);
    const el = screen.getByRole('img', { name: '1,500,000 GB' });
    expect(el.querySelectorAll('.m-scr-strip')).toHaveLength(7);
    expect([...el.querySelectorAll('.m-scr-sep')].map((s) => s.textContent)).toEqual([',', ',', ' GB']);
  });
});

describe('motion.css', () => {
  const css = readFileSync('src/story/motion/motion.css', 'utf8');
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const body = rules.replace(/:root\s*\{[^}]*\}/, '');

  it('highlight words get a glyph-shaped drop-shadow, never text-shadow', () => {
    expect(rules).not.toMatch(/text-shadow/);
    expect(body).toMatch(/\.m-hl[^{]*\{[^}]*filter:\s*drop-shadow\(/);
  });

  it('timings outside :root come only from tokens', () => {
    expect(body.match(/(?<![\w-])\d*\.?\d+m?s\b/g) ?? []).toEqual([]);
  });

  it('sheens are loops; reduced and paused handle them', () => {
    expect(body).toMatch(/\[data-motion="paused"\] \.loop/);
    expect(body).toMatch(/\[data-motion="reduced"\] \.loop/);
  });
});
