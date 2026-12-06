// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RUNGS } from '../rules/archetype';
import type { RungId } from '../rules/archetype';
import Ian from './Ian';
import Silhouette from './Silhouette';
import { COSTUMES, ianLabel, isCostume } from './costumes';
import type { Costume } from './costumes';

afterEach(cleanup);

const RUNG_IDS: RungId[] = RUNGS.map((r) => r.id);

/** Every file under `dir`, recursively. */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe('costumes', () => {
  it('every RungId has a costume', () => {
    // A compile-time check too: a missing rung fails `tsc`.
    const byRung: Record<RungId, unknown> = {
      pipelinepro: COSTUMES.pipelinepro,
      edgeranger: COSTUMES.edgeranger,
      datasleuth: COSTUMES.datasleuth,
      tokentamer: COSTUMES.tokentamer,
      titan: COSTUMES.titan,
    };
    for (const id of RUNG_IDS) {
      expect(byRung[id], id).toBeTypeOf('function');
      expect(isCostume(id)).toBe(true);
    }
  });

  it('plain Ian is a costume (the cover and the drumroll silhouette)', () => {
    expect(COSTUMES.plain).toBeTypeOf('function');
    expect(isCostume('plain')).toBe(true);
    expect(isCostume('nope')).toBe(false);
  });

  it('each archetype costume adds its own layers to the plain rig', () => {
    const markup = (c: Costume) => {
      const { container, unmount } = render(<Ian costume={c} label="Ian" />);
      const html = container.querySelector('svg')?.innerHTML ?? '';
      unmount();
      return html;
    };
    const plain = markup('plain');
    const seen = new Set([plain]);
    for (const id of RUNG_IDS) {
      const html = markup(id);
      expect(html.length, id).toBeGreaterThan(plain.length);
      expect(seen.has(html), id).toBe(false);
      seen.add(html);
    }
  });

  it('labels name the archetype, and plain Ian is just Ian', () => {
    expect(ianLabel('plain')).toBe('Ian the goat, waving hello');
    expect(ianLabel('datasleuth')).toBe('Ian the goat in his Data Sleuth costume');
    expect(ianLabel('titan')).toBe('Ian the goat in his Telemetry Titan costume');
  });
});

describe('Ian', () => {
  it('Ian exposes its label and hides floaters', () => {
    const { container } = render(<Ian costume="datasleuth" label="Ian the goat in his Data Sleuth costume" />);
    const img = screen.getByRole('img', { name: 'Ian the goat in his Data Sleuth costume' });
    expect(img.tagName.toLowerCase()).toBe('svg');
    // One accessible name: no nested images, titles or labels to announce twice.
    expect(container.querySelectorAll('[role="img"]')).toHaveLength(1);
    expect(container.querySelectorAll('[aria-label]')).toHaveLength(1);
    expect(container.querySelectorAll('title, desc')).toHaveLength(0);
    const floaters = container.querySelector('.ian-floaters');
    expect(floaters).not.toBeNull();
    expect(floaters?.getAttribute('aria-hidden')).toBe('true');
    expect(floaters?.querySelectorAll('.ian-float').length).toBeGreaterThan(0);
  });

  it('idle motion is on .loop parts (bob, wave, blink, floaters), never on the entrance', () => {
    const { container } = render(<Ian costume="titan" label="Ian" />);
    const svg = container.querySelector('svg.ian');
    expect(svg?.classList.contains('loop')).toBe(false);
    for (const sel of ['.ian-bob', '.ian-arm', '.ian-eyes', '.ian-float']) {
      expect(container.querySelector(sel)?.classList.contains('loop'), sel).toBe(true);
    }
  });

  it('the prop sits in the waving arm, so it waves with him', () => {
    const { container } = render(<Ian costume="pipelinepro" label="Ian" />);
    expect(container.querySelector('.ian-arm .ian-held')?.childElementCount).toBeGreaterThan(0);
  });

  it('the arm slot draws inside the waving arm, under the prop (Token Tamer has a sleeve)', () => {
    const { container } = render(<Ian costume="tokentamer" label="Ian" />);
    const arm = container.querySelector('.ian-arm')!;
    const kids = [...arm.children];
    const held = kids.findIndex((k) => k.classList.contains('ian-held'));
    // The arm itself, then the sleeve, then the prop.
    expect(held).toBeGreaterThan(1);
    expect(kids[1].querySelector('.ian-c-kumquat')).not.toBeNull();
  });

  it('floaters move by tokens: costume props 3.6 s / 14 px / 8 deg, the drumroll "?" 2.6 s', () => {
    const motion = readFileSync('src/story/motion/motion.css', 'utf8');
    const ian = readFileSync('src/art/ian.css', 'utf8');
    expect(motion).toMatch(/--ian-float: 3\.6s;/);
    expect(motion).toMatch(/--ian-float-by: 14px;/);
    expect(motion).toMatch(/--ian-float-tilt: 8deg;/);
    expect(motion).toMatch(/--ian-float-q: 2\.6s;/);
    const kf = /@keyframes ian-float \{([\s\S]*?)\n\}/.exec(ian)?.[1] ?? '';
    expect(kf).toMatch(/var\(--ian-float-by\)/);
    expect(kf).toMatch(/var\(--ian-float-tilt\)/);
    expect(kf).not.toMatch(/\d+px|\d+deg/);
    expect(ian).toMatch(/\.ian-mono \.ian-float \{ --ian-float-dur: var\(--ian-float-q\); \}/);
  });

  it('the exit starts on .out (paging away) from the visible pose, and reduced motion skips it', () => {
    const ian = readFileSync('src/art/ian.css', 'utf8');
    expect(ian).toMatch(/:not\(\[data-motion="reduced"\]\) :is\(\[data-slide\]:not\(\.in\), \[data-slide\]\.out\) \.ian \{[^}]*transition:[^}]*var\(--dur-ian-exit\) var\(--ease-exit\)/);
    // The entrance must not hold the pose once done (no `both`/`forwards`), or the exit has no start value.
    const entrance = /\[data-slide\]\.in:not\(\.out\) \.ian \{ animation: ([^;]*);/.exec(ian)?.[1] ?? '';
    expect(entrance).toMatch(/ian-in .* backwards$/);
    expect(readFileSync('src/story/motion/motion.css', 'utf8')).toMatch(/--dur-ian-exit: 420ms;/);
  });

  it('no rectangle behind Ian: no background, no filters, nothing as big as the frame', () => {
    for (const c of [...RUNG_IDS, 'plain'] as Costume[]) {
      const { container, unmount } = render(<Ian costume={c} label="Ian" />);
      const svg = container.querySelector('svg')!;
      expect(svg.getAttribute('style') ?? '', c).not.toMatch(/background/);
      expect(svg.querySelectorAll('filter, [filter]'), c).toHaveLength(0);
      for (const r of svg.querySelectorAll('rect')) {
        expect(Number(r.getAttribute('width')) * Number(r.getAttribute('height')), c).toBeLessThan(400 * 500 * 0.25);
      }
      unmount();
    }
  });
});

describe('Silhouette', () => {
  it('is plain Ian, labelled as a mystery, with "?" marks hidden', () => {
    const { container } = render(<Silhouette />);
    const img = screen.getByRole('img', { name: 'A mystery silhouette of Ian the goat' });
    expect(img.getAttribute('data-costume')).toBe('plain');
    expect(img.classList.contains('ian-mono')).toBe(true);
    expect(container.querySelectorAll('[role="img"]')).toHaveLength(1);
    const floaters = container.querySelector('.ian-floaters');
    expect(floaters?.getAttribute('aria-hidden')).toBe('true');
    expect(floaters?.textContent).toMatch(/\?/);
    // The tremble is an idle loop, so pause freezes it and reduced motion never starts it.
    expect(container.querySelector('.ian-tremble')?.classList.contains('loop')).toBe(true);
  });
});

describe('art colors', () => {
  it('come from tokens: no raw hex colors in src/art', () => {
    for (const f of files('src/art').filter((p) => /\.(tsx?|css)$/.test(p) && !p.endsWith('.test.tsx'))) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });

  it('Ian palette tokens exist: white fur, dark-teal outline, two-tone teal horns, teal ears and beard', () => {
    const tokens = readFileSync('src/styles/tokens.css', 'utf8');
    for (const t of ['--ian-fur', '--ian-line', '--ian-horn', '--ian-horn-dark', '--ian-teal', '--ian-sil-fill', '--ian-sil-edge']) {
      expect(tokens, t).toMatch(new RegExp(`${t}:`));
    }
  });
});
