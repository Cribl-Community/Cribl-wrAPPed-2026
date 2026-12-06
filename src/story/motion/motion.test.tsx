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

  it('a trailing sentence period still matches; a decimal point is kept', () => {
    inSlide(<Words text="You tamed it. Up 2.5x or 3." hl={[{ w: 'it', c: 'lime' }, { w: '2.5x', c: 'cyan' }, { w: '3', c: 'teal' }]} />);
    const el = screen.getByRole('img', { name: 'You tamed it. Up 2.5x or 3.' });
    expect(within(el).getByText('it.').closest('.m-word')?.className).toContain('m-hl-lime');
    expect(within(el).getByText('2.5x').closest('.m-word')?.className).toContain('m-hl-cyan');
    expect(within(el).getByText('3.').closest('.m-word')?.className).toContain('m-hl-teal');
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
    // The sweep spans all letters: --n letters wide, each letter offset by its --i.
    expect(screen.getByRole('img', { name: 'Edge Ranger' }).style.getPropertyValue('--n')).toBe('10');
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

  it('every character sits in a fixed cell; offsets add up so one sweep spans the number', () => {
    inSlide(<Odometer text="1,204" />);
    const el = screen.getByRole('img', { name: '1,204' });
    const cells = [...el.children] as HTMLElement[];
    expect(cells.map((c) => c.style.getPropertyValue('--x'))).toEqual(['0', '1', '1.5', '2.5', '3.5']);
    expect(cells.map((c) => c.style.getPropertyValue('--cw'))).toEqual(['1', '0.5', '1', '1', '1']);
    expect(el.style.getPropertyValue('--w')).toBe('4.5');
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
  /** The declarations of the rule whose selector is exactly `sel`. */
  const decls = (sel: string) => {
    const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = new RegExp(`(?:^|\\})\\s*${esc}\\s*\\{([^}]*)\\}`).exec(body);
    expect(m, sel).not.toBeNull();
    return m![1];
  };

  /** Token values in ms (or plain numbers), from :root. */
  const tok = (() => {
    const root = /:root\s*\{([^}]*)\}/.exec(rules)![1];
    const out = new Map<string, number>();
    for (const m of root.matchAll(/(--[\w-]+)\s*:\s*([\d.]+)(ms|s)?\s*;/g)) out.set(m[1], Number(m[2]) * (m[3] === 's' ? 1000 : 1));
    return (k: string) => {
      expect(out.has(k), k).toBe(true);
      return out.get(k)!;
    };
  })();

  it('highlight words get a glyph-shaped drop-shadow, never text-shadow', () => {
    expect(rules).not.toMatch(/text-shadow/);
    expect(body).toMatch(/\.m-hl[^{]*\{[^}]*filter:\s*var\(--glyph-shadow\)/);
    expect(css).toMatch(/--glyph-shadow:\s*drop-shadow\(/);
  });

  it('timings outside :root come only from tokens', () => {
    expect(body.match(/(?<![\w-])\d*\.?\d+m?s\b/g) ?? []).toEqual([]);
  });

  it('pause and reduced always win over loops, and reduced always stops the pop (!important)', () => {
    expect(decls('[data-motion="paused"] .loop')).toMatch(/animation-play-state:\s*paused\s*!important/);
    expect(decls('[data-motion="reduced"] .loop')).toMatch(/animation:\s*none\s*!important/);
    expect(decls('[data-motion="reduced"] .m-num')).toMatch(/animation:\s*none\s*!important/);
    expect(decls('[data-motion="reduced"] :is(.m-word, .m-ch, .m-odo-strip, .m-scr-strip)')).toMatch(/transition:\s*none\s*!important/);
  });

  it('the final state is the default; parts hide only before the build, with motion on', () => {
    const guard = '[data-motion]:not([data-motion="reduced"]) [data-slide]:not(.in)';
    // Default rules carry no hiding offset…
    expect(decls('.m-word')).not.toMatch(/transform/);
    expect(decls('.m-ch')).not.toMatch(/translate/);
    expect(decls('.m-odo-strip')).toMatch(/transform:\s*translateY\(calc\(-1em \* \(10 \+ var\(--d\)\)\)\)/);
    expect(decls('.m-scr-strip')).toMatch(/transform:\s*translateY\(calc\(-1em \* var\(--k\)\)\)/);
    // …the hidden state lives only under the guard…
    expect(decls(`${guard} .m-word`)).toMatch(/translateY\(110%\)/);
    expect(decls(`${guard} .m-ch`)).toMatch(/translateY\(115%\) rotate\(8deg\)/);
    expect(decls(`${guard} .m-odo-strip`)).toMatch(/translateY\(0\)/);
    expect(decls(`${guard} .m-scr-strip`)).toMatch(/translateY\(0\)/);
    // …and nothing else sets a hiding transform.
    const hiding = [...body.matchAll(/([^{}]+)\{[^}]*transform:\s*translateY\((?:110%|115%|0\))/g)].map((m) => m[1].trim());
    expect(hiding.every((sel) => sel.startsWith(guard)), hiding.join(' | ')).toBe(true);
    // Reduced motion doesn't depend on a slide.
    expect(body).not.toMatch(/\[data-motion="reduced"\] \[data-slide\]/);
  });

  it('no fixed backgrounds; parts share one sweep width and offset by position', () => {
    expect(body).not.toMatch(/background-attachment:\s*fixed/);
    expect(decls('.m-grad')).toMatch(/background-size:\s*var\(--sw\) 100%/);
    expect(decls('.m-grad')).toMatch(/background-position:\s*calc\(-1 \* var\(--sx, 0px\)\) 0/);
    expect(decls('.m-chars .m-ch')).toMatch(/--sx:\s*calc\(var\(--i, 0\) \* var\(--ch-advance\)\)/);
    expect(decls('.m-odo :is(.m-col, .m-odo-sep)')).toMatch(/--sx:\s*calc\(var\(--x, 0\) \* 1ch\)/);
  });

  it('sheens start after the reveal, built from the build tokens', () => {
    expect(decls('[data-slide].in .m-hl:not(.m-hl-violet) .m-ink')).toMatch(
      /animation-delay:\s*calc\(var\(--lead-word\) \+ var\(--i, 0\) \* var\(--stagger-word\) \+ var\(--dur-word\)\)/,
    );
    expect(decls('[data-slide].in .m-chars .m-grad')).toMatch(
      /animation-delay:\s*calc\(var\(--lead-letter\) \+ \(var\(--n, 1\) - 1\) \* var\(--stagger-letter\) \+ var\(--dur-letter\)\)/,
    );
    expect(decls('[data-slide].in .m-odo .m-grad')).toMatch(
      /animation-delay:\s*calc\(var\(--lead-digit\) \+ \(var\(--n, 1\) - 1\) \* var\(--digit-gap\) \+ var\(--dur-number\)\)/,
    );
    // Sheens run only once the slide is in: no sheen animation outside an `.in` rule.
    const sheenRules = [...body.matchAll(/([^{}]+)\{[^}]*animation:\s*m-(?:sheen|sweep)\b/g)].map((m) => m[1].trim());
    expect(sheenRules.length).toBeGreaterThan(0);
    expect(sheenRules.every((sel) => sel.startsWith('[data-slide].in'))).toBe(true);
  });

  it('a number of up to 7 digits settles, pop included, within --build-budget', () => {
    // The CSS these numbers model:
    expect(decls('.m-num')).toMatch(/--digit-gap:\s*min\(var\(--stagger-digit\), calc\(var\(--digit-spread\) \/ max\(var\(--n, 1\) - 1, 1\)\)\)/);
    expect(decls('[data-slide].in .m-odo-strip')).toMatch(/var\(--dur-number\) var\(--ease-out\) calc\(var\(--lead-digit\) \+ var\(--i, 0\) \* var\(--digit-gap\)\)/);
    expect(decls('[data-slide].in .m-odo')).toMatch(/animation-delay:\s*calc\(var\(--lead-digit\) \+ \(var\(--n, 1\) - 1\) \* var\(--digit-gap\) \+ var\(--pop-at\) \* var\(--dur-number\)\)/);
    expect(decls('[data-slide].in .m-scr-strip')).toMatch(/calc\(var\(--dur-scramble\) \+ var\(--i, 0\) \* var\(--digit-gap\)\) steps\(var\(--k\)\) var\(--lead-digit\)/);
    expect(decls('[data-slide].in .m-scr')).toMatch(/animation-delay:\s*calc\(var\(--lead-digit\) \+ var\(--dur-scramble\) \+ \(var\(--n, 1\) - 1\) \* var\(--digit-gap\)\)/);
    const budget = tok('--build-budget');
    for (let n = 1; n <= 7; n++) {
      const gap = Math.min(tok('--stagger-digit'), tok('--digit-spread') / Math.max(n - 1, 1));
      const lastStart = (n - 1) * gap;
      const odoRoll = tok('--lead-digit') + lastStart + tok('--dur-number');
      const odoPop = tok('--lead-digit') + lastStart + tok('--pop-at') * tok('--dur-number') + tok('--dur-pop');
      const scrPop = tok('--lead-digit') + tok('--dur-scramble') + lastStart + tok('--dur-pop');
      expect(Math.max(odoRoll, odoPop, scrPop), `${n} digits`).toBeLessThanOrEqual(budget);
      // On a slide the hero waits one build step (slides.css `.s-step`); a stat-grid number also
      // waits for its stat's stagger (Hoofprint: up to 4 stats, so 3 staggers).
      const stepLead = tok('--step-gap');
      const statLead = tok('--step-gap') + 3 * tok('--stagger-stat');
      expect(stepLead + Math.max(odoRoll, odoPop, scrPop), `${n} digits after a step`).toBeLessThanOrEqual(budget);
      expect(statLead + scrPop, `${n} digits in the 4th stat`).toBeLessThanOrEqual(budget);
      // Built and Search: 8 stats in step 1 (7 staggers). AI: its 2nd stat in step 3.
      expect(tok('--step-gap') + 7 * tok('--stagger-stat') + scrPop, `${n} digits in the 8th stat`).toBeLessThanOrEqual(budget);
      expect(3 * tok('--step-gap') + tok('--stagger-stat') + scrPop, `${n} digits in the AI slide's 2nd stat`).toBeLessThanOrEqual(budget);
    }
    // Short numbers keep the brief's full stagger.
    expect(Math.min(tok('--stagger-digit'), tok('--digit-spread') / 3)).toBe(tok('--stagger-digit'));
  });
});
