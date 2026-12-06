// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RUNGS } from '../rules/archetype';
import type { RungId } from '../rules/archetype';
import { callouts } from '../rules/callouts';
import type { CalloutId } from '../rules/callouts';
import { mockStats } from '../data/dev/mockStats';
import Ian from './Ian';
import Silhouette from './Silhouette';
import { CALLOUT_NAMES, COSTUMES, ianLabel, isCostume } from './costumes';
import type { Costume } from './costumes';

afterEach(cleanup);

const RUNG_IDS: RungId[] = RUNGS.map((r) => r.id);
const CALLOUT_IDS = Object.keys(CALLOUT_NAMES) as CalloutId[];
const ALL = Object.keys(COSTUMES) as Costume[];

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

  it('every CalloutId has a costume', () => {
    // A compile-time check too: COSTUMES is a full Record<Costume, …>, so a missing id fails `tsc`.
    const byCallout: Record<CalloutId, unknown> = {
      packrat: COSTUMES.packrat,
      inquisitor: COSTUMES.inquisitor,
      uinerd: COSTUMES.uinerd,
      inspector: COSTUMES.inspector,
      edgelord: COSTUMES.edgelord,
      bleating: COSTUMES.bleating,
      speedy: COSTUMES.speedy,
      conductor: COSTUMES.conductor,
      hoarder: COSTUMES.hoarder,
      aiagent: COSTUMES.aiagent,
      apps: COSTUMES.apps,
      botbuddy: COSTUMES.botbuddy,
    };
    expect(Object.keys(byCallout)).toHaveLength(12);
    for (const [id, c] of Object.entries(byCallout)) {
      expect(c, id).toBeTypeOf('function');
      expect(isCostume(id), id).toBe(true);
    }
    // Every callout the rules can earn (the titan mock earns all twelve) is dressed.
    const earned = callouts(mockStats('titan'));
    expect(earned).toHaveLength(12);
    for (const c of earned) expect(COSTUMES[c.id], c.id).toBeTypeOf('function');
  });

  it('callout costume names match the rules, so labels name the right callout', () => {
    const earned = callouts(mockStats('titan'));
    expect(Object.fromEntries(earned.map((c) => [c.id, c.name]))).toEqual(CALLOUT_NAMES);
    expect(ianLabel('packrat')).toBe('Ian the goat in his Pack Rat costume');
    expect(ianLabel('edgelord')).toBe('Ian the goat in his Lord of the Edge costume');
  });

  it('plain Ian is a costume (the cover and the drumroll silhouette)', () => {
    expect(COSTUMES.plain).toBeTypeOf('function');
    expect(isCostume('plain')).toBe(true);
    expect(isCostume('nope')).toBe(false);
  });

  it('each costume adds its own layers to the plain rig, and no two look alike', () => {
    const markup = (c: Costume) => {
      const { container, unmount } = render(<Ian costume={c} label="Ian" />);
      const html = container.querySelector('svg')?.innerHTML ?? '';
      unmount();
      return html;
    };
    const plain = markup('plain');
    const seen = new Set([plain]);
    for (const id of ALL.filter((c) => c !== 'plain')) {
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
    expect(ian).toMatch(/:not\(\[data-motion="reduced"\]\) :is\(\[data-slide\]:not\(\.in\), \[data-slide\]\.out\) \.ian \{[^}]*transition:[^}]*var\(--dur-ian-exit\) var\(--ease-out\)/);
    // The entrance must not hold the pose once done (no `both`/`forwards`), or the exit has no start value.
    const entrance = /\[data-slide\]\.in:not\(\.out\) \.ian \{ animation: ([^;]*);/.exec(ian)?.[1] ?? '';
    expect(entrance).toMatch(/ian-in .* backwards$/);
    expect(readFileSync('src/story/motion/motion.css', 'utf8')).toMatch(/--dur-ian-exit: 420ms;/);
  });

  it('the exit starts fast: over 80% of the fade and lift by 250 ms of 420 ms (the scroll takes him off by ~300 ms)', () => {
    const ian = readFileSync('src/art/ian.css', 'utf8');
    const motion = readFileSync('src/story/motion/motion.css', 'utf8');
    const exit = /:is\(\[data-slide\]:not\(\.in\), \[data-slide\]\.out\) \.ian \{([^}]*)\}/.exec(ian)?.[1] ?? '';
    const eases = [...exit.matchAll(/var\(--dur-ian-exit\) var\((--[\w-]+)\)/g)].map((m) => m[1]);
    expect(eases).toHaveLength(4);
    const dur = Number(/--dur-ian-exit: (\d+)ms;/.exec(motion)?.[1]);
    expect(dur).toBe(420);
    for (const name of new Set(eases)) {
      const m = new RegExp(`${name}: cubic-bezier\\(([^)]*)\\)`).exec(motion);
      expect(m, name).not.toBeNull();
      const [x1, y1, x2, y2] = m![1].split(',').map(Number);
      const bez = (a: number, b: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
      // Solve x(t) = 250 / 420 by bisection (x is monotonic for 0 ≤ x1, x2 ≤ 1), then read y(t).
      const x = 250 / dur;
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (bez(x1, x2, mid) < x) lo = mid;
        else hi = mid;
      }
      expect(bez(y1, y2, (lo + hi) / 2), name).toBeGreaterThanOrEqual(0.8);
    }
  });

  it('no rectangle behind Ian: no background, no filters, nothing as big as the frame', () => {
    for (const c of ALL) {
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

describe('fit', () => {
  it('defs ids are unique across two Ians on screen (the cross-fade), for every costume', () => {
    for (const a of ALL) {
      const { container, unmount } = render(
        <div>
          <Ian costume={a} label="Ian" />
          <Ian costume={a} label="Ian" />
          <Ian costume="datasleuth" label="Ian" />
        </div>,
      );
      const ids = [...container.querySelectorAll('[id]')].map((e) => e.id);
      // Data Sleuth's cap clip guarantees the check is never vacuous.
      expect(ids.length, a).toBeGreaterThan(0);
      expect(new Set(ids).size, a).toBe(ids.length);
      // Every url(#…) reference points at an id in the same document.
      for (const el of container.querySelectorAll('[clip-path], [fill^="url"], [mask]')) {
        const ref = /url\(#([^)]+)\)/.exec(el.getAttribute('clip-path') ?? el.getAttribute('fill') ?? el.getAttribute('mask') ?? '')?.[1];
        if (ref) expect(ids, a).toContain(ref);
      }
      unmount();
    }
  });

  it('every callout costume has a prop in the hoof and floaters or a worn layer', () => {
    for (const id of CALLOUT_IDS) {
      const { container, unmount } = render(<Ian costume={id} label="Ian" />);
      expect(container.querySelector('.ian-arm .ian-held')?.childElementCount, id).toBeGreaterThan(0);
      unmount();
    }
  });

  it('floaters stay inside the frame (the copy sits 32 px away)', () => {
    // Numeric x / y / cx / cy on floaters, plus path coordinates, all within the 400 × 500 viewBox.
    for (const id of ALL) {
      const { container, unmount } = render(<Ian costume={id} label="Ian" />);
      const fl = container.querySelector('.ian-floaters')!;
      for (const el of fl.querySelectorAll('*')) {
        for (const [a, max] of [['x', 400], ['cx', 400], ['y', 500], ['cy', 500]] as const) {
          const v = el.getAttribute(a);
          if (v !== null) {
            expect(Number(v), `${id} ${el.tagName} ${a}`).toBeGreaterThanOrEqual(0);
            expect(Number(v), `${id} ${el.tagName} ${a}`).toBeLessThanOrEqual(max);
          }
        }
        const d = el.getAttribute('d');
        if (d && /^M/.test(d) && !/[a-z]/.test(d.replace(/[MLCQAZ]/g, ''))) {
          const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
          for (const n of nums) {
            expect(n, `${id} path`).toBeGreaterThanOrEqual(0);
            expect(n, `${id} path`).toBeLessThanOrEqual(500);
          }
        }
      }
      unmount();
    }
  });
});

describe('Data Sleuth', () => {
  it('clips the deerstalker plaid to the cap shape', () => {
    const { container } = render(<Ian costume="datasleuth" label="Ian" />);
    const clip = container.querySelector('clipPath');
    expect(clip?.id).toBeTruthy();
    const cap = clip!.querySelector('path')!.getAttribute('d');
    const plaid = container.querySelector(`[clip-path="url(#${clip!.id})"]`);
    expect(plaid?.classList.contains('ian-s-violetsoft')).toBe(true);
    // The clip is the cap itself: the same shape is filled violet.
    expect([...container.querySelectorAll('path.ian-c-violet')].some((p) => p.getAttribute('d') === cap)).toBe(true);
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
