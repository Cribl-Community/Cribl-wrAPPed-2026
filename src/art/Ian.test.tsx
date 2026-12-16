// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { callouts } from '../rules/callouts';
import { mockStats } from '../data/dev/mockStats';
import { RECAP_STEPS } from '../story/slides/recapText';
import Ian from './Ian';
import Silhouette from './Silhouette';
import { CALLOUT_NAMES, COSTUME_IDS, ianLabel, isCostume } from './costume';
import { IAN_ART, IAN_MOTION, ianArtInline } from './ianArt';

vi.mock('./ianArt', async (orig) => ({
  ...(await orig<typeof import('./ianArt')>()),
  ianArtInline: vi.fn(async () => 'data:image/webp;base64,AAAA'),
}));

afterEach(cleanup);

const ianCss = () => readFileSync('src/art/ian.css', 'utf8');
const motionCss = () => readFileSync('src/story/motion/motion.css', 'utf8');

/** Every file under `dir`, recursively. */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

/** Top-level rules of a stylesheet as [selector, body] (comments stripped; @keyframes skipped). */
function rules(css: string): [string, string][] {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out: [string, string][] = [];
  let i = 0;
  while (i < src.length) {
    const open = src.indexOf('{', i);
    if (open < 0) break;
    const sel = src.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    while (depth > 0 && j < src.length) {
      if (src[j] === '{') depth++;
      else if (src[j] === '}') depth--;
      j++;
    }
    const body = src.slice(open + 1, j - 1);
    if (sel.startsWith('@media')) out.push(...rules(body));
    else if (!sel.startsWith('@keyframes')) out.push([sel, body]);
    i = j;
  }
  return out;
}

/** The body of `@keyframes name`. */
const keyframes = (css: string, name: string) => new RegExp(`@keyframes ${name} \\{([\\s\\S]*?)\\n\\}`).exec(css)?.[1];

/** Keyframe names a declaration body animates (`animation:` or `animation-name:`), `none` dropped. */
function animated(body: string): string[] {
  const names: string[] = [];
  for (const m of body.matchAll(/(?:^|[;\s])animation(-name)?:\s*([^;]+)/g)) {
    const first = m[2].trim().split(/\s+/)[0];
    if (first !== 'none') names.push(first);
  }
  return names;
}

const LOOPS = ['.ian-idle', '.ian-big', '.ian-tremble', '.ian-q', '.ian-spark-drift', '.ian-streak'];

describe('costumes', () => {
  it('callout costume names match the rules, so labels name the right callout', () => {
    const earned = callouts(mockStats('titan'));
    expect(Object.fromEntries(earned.map((c) => [c.id, c.name]))).toEqual(CALLOUT_NAMES);
    expect(ianLabel('packrat')).toBe('Ian the goat in his Pack Rat costume');
    expect(ianLabel('edgelord')).toBe('Ian the goat in his Lord of the Edge costume');
    expect(isCostume('plain')).toBe(true);
    expect(isCostume('nope')).toBe(false);
  });

  it('labels name the archetype, and plain Ian is just Ian', () => {
    expect(ianLabel('plain')).toBe('Ian the goat');
    expect(ianLabel('datasleuth')).toBe('Ian the goat in his Data Sleuth costume');
    expect(ianLabel('titan')).toBe('Ian the goat in his Telemetry Titan costume');
  });
});

describe('Ian', () => {
  it("renders the costume's image as one labelled picture", () => {
    for (const id of COSTUME_IDS) {
      const { container, unmount } = render(<Ian costume={id} label={ianLabel(id)} />);
      const pic = screen.getByRole('img', { name: ianLabel(id) });
      expect(pic.getAttribute('data-costume'), id).toBe(id);
      expect(pic.getAttribute('data-move'), id).toBe(IAN_MOTION[id].move);
      expect(pic.hasAttribute('data-ground'), id).toBe(IAN_MOTION[id].ground);
      const art = pic.querySelector('img.ian-art')!;
      expect(art, id).not.toBeNull();
      expect(art.getAttribute('src'), id).toBe(IAN_ART[id]);
      expect(art.getAttribute('alt'), id).toBe('');
      // One accessible name: the inner image is decorative, nothing else is labelled.
      expect(container.querySelectorAll('[role="img"]'), id).toHaveLength(1);
      expect(container.querySelectorAll('[aria-label]'), id).toHaveLength(1);
      expect(container.querySelector('.ian-sparkles')?.getAttribute('aria-hidden'), id).toBe('true');
      unmount();
    }
  });

  it('plain Ian (the cover) fetches his image first; the others load normally', () => {
    const { container } = render(<div><Ian costume="plain" label="a" /><Ian costume="titan" label="b" /></div>);
    const [plain, titan] = container.querySelectorAll('img.ian-art');
    expect(plain.getAttribute('fetchpriority')).toBe('high');
    expect(titan.hasAttribute('fetchpriority')).toBe(false);
  });

  it('two Ians on screen (the cross-fade) share no ids', () => {
    const { container } = render(
      <div>
        <Ian costume="speedy" label="a" />
        <Ian costume="titan" label="b" />
        <Silhouette archetype="titan" />
      </div>,
    );
    expect(container.querySelectorAll('.ian')).toHaveLength(3);
    expect(container.querySelectorAll('[id]')).toHaveLength(0);
  });

  it('sparkles: a burst that pops and a few that drift, in the slide color, never a box', () => {
    const { container } = render(<Ian costume="packrat" label="a" />);
    const bursts = container.querySelectorAll('.ian-sparkles .ian-burst');
    const drift = container.querySelectorAll('.ian-sparkles .ian-spark-drift');
    expect(bursts.length).toBeGreaterThanOrEqual(6);
    expect(bursts.length).toBeLessThanOrEqual(8);
    expect(drift.length).toBeGreaterThanOrEqual(3);
    expect(drift.length).toBeLessThanOrEqual(4);
    const css = ianCss();
    expect(css).toMatch(/var\(--spark, var\(--c-teal\)\)/);
    const slides = readFileSync('src/story/slides/slides.css', 'utf8');
    for (const p of ['kumquat', 'lime', 'violet', 'cyan', 'teal']) {
      expect(slides, p).toMatch(new RegExp(`\\.s-callout-${p} \\{[^}]*--spark: var\\(--c-${p}\\);`));
    }
    expect(slides).toMatch(/\.s-recap \{ --spark: var\(--accent\); \}/);
  });

  it('the silhouette is the archetype\'s outline: a masked fill, no image, no sparkles, "?" marks', async () => {
    const { container } = render(<Silhouette archetype="titan" />);
    const pic = screen.getByRole('img', { name: 'A mystery silhouette of Ian the goat' });
    expect(pic.getAttribute('data-costume')).toBe('titan');
    expect(pic.classList.contains('ian-mono')).toBe(true);
    expect(container.querySelectorAll('[role="img"]')).toHaveLength(1);
    expect(container.querySelector('.ian-sparkles')).toBeNull();
    expect(container.querySelector('.ian-idle, .ian-big')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    // Hidden until the data URL arrives, so a violet box never shows.
    expect(container.querySelector('.ian-tremble.loop > .ian-sil')?.getAttribute('data-ready')).toBe('false');
    await act(async () => {});
    const sil = container.querySelector('.ian-sil') as HTMLElement;
    expect(sil.getAttribute('data-ready')).toBe('true');
    expect(sil.getAttribute('style')).toContain('--sil: url(data:image/webp;base64,AAAA)');
    const qs = container.querySelectorAll('.ian-q');
    expect(qs.length).toBeGreaterThan(0);
    for (const q of qs) {
      expect(q.classList.contains('loop')).toBe(true);
      expect(q.closest('[aria-hidden="true"]')).not.toBeNull();
      // Outside the masked fill, so the marks keep their color.
      expect(q.closest('.ian-tremble')).toBeNull();
    }
    const css = ianCss();
    expect(css).toMatch(/\.ian-sil \{[^}]*background: var\(--ian-sil-fill\);[^}]*mask-image: var\(--sil\);[^}]*-webkit-mask-image: var\(--sil\);[^}]*mask-size: contain;[^}]*mask-repeat: no-repeat;[^}]*mask-position: center;/);
    expect(css).toMatch(/\.ian-sil\[data-ready="false"\] \{ visibility: hidden; \}/);
    expect(css).toMatch(/\.ian-sil-img \{[^}]*filter: brightness\(0\)/);
  });

  it('the silhouette falls back to the blacked-out image if the mask cannot load', async () => {
    vi.mocked(ianArtInline).mockRejectedValueOnce(new Error('nope'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<Silhouette archetype="titan" />);
    await act(async () => {});
    expect(warn).toHaveBeenCalledWith('[ian] could not load his silhouette mask', expect.any(Error));
    expect(container.querySelector('.ian-sil')).toBeNull();
    expect(container.querySelector('.ian-tremble img.ian-sil-img')?.getAttribute('src')).toBe(IAN_ART.titan);
  });

  it('a stale load is ignored when the archetype changes', async () => {
    let first!: (u: string) => void;
    vi.mocked(ianArtInline).mockImplementationOnce(() => new Promise<string>((r) => { first = r; }));
    const { container, rerender } = render(<Silhouette archetype="titan" />);
    rerender(<Silhouette archetype="datasleuth" />);
    await act(async () => { first('data:image/webp;base64,STALE'); });
    const sil = container.querySelector('.ian-sil') as HTMLElement;
    expect(sil.getAttribute('data-ready')).toBe('true');
    expect(sil.getAttribute('style')).not.toContain('STALE');
  });

  it('reduced motion hides only the sparkles, never the silhouette', () => {
    for (const [sel] of rules(ianCss())) {
      if (sel.includes('[data-motion="reduced"]')) expect(sel, sel).not.toMatch(/\.ian-sil|\.ian-art|\.ian-mono/);
    }
    expect(ianCss()).not.toMatch(/\.ian-sil[^{]*\{[^}]*display: none/);
  });

  it('the exit starts on .out (paging away) from the visible pose, and reduced motion skips it', () => {
    const ian = readFileSync('src/art/ian.css', 'utf8');
    expect(ian).toMatch(/:not\(\[data-motion="reduced"\]\) :is\(\[data-slide\]:not\(\.in\):not\(\.arriving\), \[data-slide\]\.out\) \.ian \{[^}]*transition:[^}]*var\(--dur-ian-exit\) var\(--ease-out\)/);
    // The entrance must not hold the pose once done (no `both`/`forwards`), or the exit has no start value.
    const entrance = /\[data-slide\]:is\(\.in, \.arriving\):not\(\.out\) \.ian \{ animation: ([^;]*);/.exec(ian)?.[1] ?? '';
    expect(entrance).toMatch(/ian-in .* backwards$/);
    expect(readFileSync('src/story/motion/motion.css', 'utf8')).toMatch(/--dur-ian-exit: 420ms;/);
  });

  it('the exit starts fast: over 80% of the fade and lift by 250 ms of 420 ms (the scroll takes him off by ~300 ms)', () => {
    const ian = readFileSync('src/art/ian.css', 'utf8');
    const motion = readFileSync('src/story/motion/motion.css', 'utf8');
    const exit = /:is\(\[data-slide\]:not\(\.in\):not\(\.arriving\), \[data-slide\]\.out\) \.ian \{([^}]*)\}/.exec(ian)?.[1] ?? '';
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

  it('into a slide with Ian (callout, drumroll, recap), the exit starts slow (--ease-exit): over 0.3 opacity at 240 ms, so the scroll carries him', () => {
    const ian = readFileSync('src/art/ian.css', 'utf8');
    const motion = readFileSync('src/story/motion/motion.css', 'utf8');
    const rule = /\[data-motion\]:not\(\[data-motion="reduced"\]\) \[data-slide\]\.out\[data-next="ian"\] \.ian \{ transition-timing-function: var\((--[\w-]+)\); \}/.exec(ian);
    expect(rule?.[1]).toBe('--ease-exit');
    // It comes after the general exit rule (same specificity), so it wins.
    expect(ian.indexOf(rule![0])).toBeGreaterThan(ian.indexOf(':is([data-slide]:not(.in):not(.arriving), [data-slide].out) .ian {'));
    const [x1, y1, x2, y2] = /--ease-exit: cubic-bezier\(([^)]*)\)/.exec(motion)![1].split(',').map(Number);
    const dur = Number(/--dur-ian-exit: (\d+)ms;/.exec(motion)?.[1]);
    const bez = (a: number, b: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (bez(x1, x2, mid) < 240 / dur) lo = mid;
      else hi = mid;
    }
    expect(1 - bez(y1, y2, (lo + hi) / 2)).toBeGreaterThanOrEqual(0.3);
  });

  it('the entrance keeps its cross-fade shape', () => {
    const css = ianCss();
    const kf = keyframes(css, 'ian-in')!;
    expect(kf).toMatch(/40% \{ opacity: 1; \}/);
    // A squash on touchdown: wider than tall somewhere after the 40% point.
    expect(kf).toMatch(/scale: 1\.1 0\.85;/);
    expect(readFileSync('src/story/slides/slides.css', 'utf8')).toMatch(/\.s-drumroll\.s-ian \.ian-spot, \.s-recap\.s-ian \.ian-spot \{ --ian-at: var\(--ian-xfade-at\); \}/);
    // The recap's springier entrance keeps the same start, duration and 40% opacity point.
    expect(css).toMatch(/\[data-slide\]:is\(\.in, \.arriving\):not\(\.out\) \.s-recap \.ian \{ animation-name: ian-in-recap; \}/);
    expect(keyframes(css, 'ian-in-recap')).toMatch(/40% \{ opacity: 1; \}/);
  });

  it("the recap's burst waits for the name reveal and travels farther", () => {
    const css = ianCss();
    const delay = /\.s-recap \.ian-burst \{[^}]*animation-delay: calc\(var\(--lead-letter\) \+ (\d+(?:\.\d+)?) \* var\(--step-gap\)\)/.exec(css);
    expect(delay?.[1]).toBe(String(RECAP_STEPS.name));
    expect(css).toMatch(/\.s-recap \.ian-burst \{[^}]*--burst-k: 1\.5;/);
  });

  it('no rectangle behind Ian: only small, shaped sparkles paint a background', () => {
    for (const c of COSTUME_IDS) {
      const { container, unmount } = render(<Ian costume={c} label="Ian" />);
      for (const el of container.querySelectorAll('*')) {
        expect(el.getAttribute('style') ?? '', c).not.toMatch(/background|filter/);
      }
      unmount();
    }
    for (const [sel, body] of rules(ianCss())) {
      // The silhouette's fill is clipped to Ian's shape by its mask, so it is never a box.
      if (!/background/.test(body) || /mask-image: var\(--sil\)/.test(body)) continue;
      expect(sel, sel).toMatch(/\.ian-(burst|spark-drift|spark|streak)\b/);
      expect(body, sel).toMatch(/border-radius: 50%|clip-path:/);
    }
  });

  it('ground art never moves vertically', () => {
    const css = ianCss();
    const ground = rules(css).filter(([sel]) => sel.includes('[data-ground]')).flatMap(([, body]) => animated(body));
    // Both the idle and the big move are swapped for ground art.
    expect(ground.length).toBeGreaterThanOrEqual(2);
    expect(ground).toContain('ian-pulse');
    for (const name of ground) {
      const kf = keyframes(css, name);
      expect(kf, name).toBeTruthy();
      for (const m of kf!.matchAll(/translate:\s*([^;]+);/g)) {
        const [, y] = m[1].trim().split(/\s+/);
        expect(y === undefined || /^0(px|%)?$/.test(y), `${name}: translate ${m[1]}`).toBe(true);
      }
    }
  });

  it('each big move has its own keyframes', () => {
    const css = ianCss();
    const rs = rules(css);
    for (const move of ['dash', 'lunge', 'rise', 'beat', 'pop']) {
      const rule = rs.find(([sel]) => sel === `.ian[data-move="${move}"] .ian-big`);
      expect(rule, move).toBeDefined();
      expect(animated(rule![1]), move).toEqual([`ian-big-${move}`]);
      expect(keyframes(css, `ian-big-${move}`), move).toBeTruthy();
    }
    // Same specificity as the ground rule, so it must come after it to win.
    expect(css.indexOf('.ian[data-move="lunge"] .ian-big')).toBeGreaterThan(css.indexOf('.ian[data-ground] .ian-big'));
    // Ground art: the lunge never moves vertically.
    for (const m of keyframes(css, 'ian-big-lunge')!.matchAll(/translate:\s*([^;]+);/g)) {
      // The y component is the last token (x may be a calc() with spaces) and must be 0.
      expect(/\s0(px|%)?$/.test(m[1].trim()), `translate ${m[1]}`).toBe(true);
    }
  });

  it('the dash draws speed streaks, and only the dash', () => {
    const { container, unmount } = render(<Ian costume="speedy" label="a" />);
    const streaks = container.querySelectorAll('.ian-sparkles .ian-streak');
    expect(streaks.length).toBeGreaterThanOrEqual(2);
    expect(streaks.length).toBeLessThanOrEqual(3);
    for (const s of streaks) expect(s.classList.contains('loop')).toBe(true);
    unmount();
    for (const c of COSTUME_IDS.filter((x) => IAN_MOTION[x].move !== 'dash')) {
      const r = render(<Ian costume={c} label="a" />);
      expect(r.container.querySelector('.ian-streak'), c).toBeNull();
      r.unmount();
    }
  });

  it('every Ian animation is on the allowlist', () => {
    const css = ianCss();
    let seen = 0;
    for (const [sel, body] of rules(css)) {
      for (const name of animated(body)) {
        seen++;
        for (const s of sel.split(/,(?![^(]*\))/).map((x) => x.trim())) {
          const last = s.split(/\s+/).at(-1)!;
          if (name.startsWith('ian-in')) expect(last, `${name} on ${s}`).toBe('.ian');
          else if (name.startsWith('ian-burst')) {
            expect(last, `${name} on ${s}`).toBe('.ian-burst');
            expect(s, `${name} on ${s}`).toContain('[data-slide]:is(.in, .arriving)');
          } else expect(LOOPS.some((l) => last.startsWith(l)), `${name} on ${s}`).toBe(true);
        }
      }
    }
    expect(seen).toBeGreaterThan(4);
    // In the DOM, every loop class carries .loop (pause freezes it, reduced motion never starts it).
    const { container } = render(<div><Ian costume="titan" label="a" /><Ian costume="speedy" label="b" /><Silhouette archetype="titan" /></div>);
    for (const l of LOOPS) {
      for (const el of container.querySelectorAll(l)) expect(el.classList.contains('loop'), l).toBe(true);
    }
    for (const l of ['.ian-idle', '.ian-big', '.ian-tremble', '.ian-q', '.ian-spark-drift']) {
      expect(container.querySelector(l), l).not.toBeNull();
    }
    // The entrance and the burst are builds: never .loop.
    expect(container.querySelector('.ian.loop, .ian-burst.loop')).toBeNull();
  });

  it('every loop pauses off-slide', () => {
    const rule = rules(ianCss()).find(([sel, body]) => sel.startsWith('[data-slide]:not(.in):not(.arriving)') && /animation-play-state: paused/.test(body));
    expect(rule).toBeDefined();
    for (const l of LOOPS) expect(rule![0], l).toContain(l);
  });

  it('reduced motion hides only the sparkles', () => {
    const hidden = rules(ianCss()).filter(([sel, body]) => sel.includes('[data-motion="reduced"]') && /display: none/.test(body));
    expect(hidden.map(([sel]) => sel)).toEqual(['[data-motion="reduced"] .ian-sparkles']);
  });

  it('idle and big-move timings come from tokens', () => {
    const motion = motionCss();
    const sec = (t: string) => Number(new RegExp(`${t}: ([\\d.]+)s;`).exec(motion)?.[1]);
    expect(sec('--ian-idle')).toBeGreaterThanOrEqual(1.6);
    expect(sec('--ian-idle')).toBeLessThanOrEqual(2);
    expect(sec('--ian-big-every')).toBeGreaterThanOrEqual(5);
    expect(sec('--ian-big-every')).toBeLessThanOrEqual(7);
    expect(motion).toMatch(/--ian-burst: \d+ms;/);
    const css = ianCss();
    expect(css).toMatch(/\.ian-idle \{[^}]*var\(--ian-idle\)/);
    expect(css).toMatch(/\.ian-big \{[^}]*var\(--ian-big-every\)/);
    expect(css).toMatch(/var\(--ian-burst\)/);
    // The rig's tokens are gone.
    for (const t of ['--ian-bob', '--ian-wave', '--ian-blink', '--ian-float:', '--ian-float-by', '--ian-float-tilt']) expect(motion, t).not.toContain(t);
  });
});

describe('art colors', () => {
  it('come from tokens: no raw hex colors in src/art', () => {
    for (const f of files('src/art').filter((p) => /\.(tsx?|css)$/.test(p) && !p.endsWith('.test.tsx'))) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });

  it('the rig paint tokens are gone; the silhouette and zone tokens stay', () => {
    const tokens = readFileSync('src/styles/tokens.css', 'utf8');
    for (const t of ['--ian-fur', '--ian-shade', '--ian-line', '--ian-horn', '--ian-teal', '--ian-muzzle', '--ian-blush', '--ian-glass']) {
      expect(tokens, t).not.toMatch(new RegExp(`${t}:`));
    }
    for (const t of ['--ian-sil-fill', '--ian-sil-edge', '--ian-sil-glow', '--ian-w', '--ian-right', '--ian-gap']) {
      expect(tokens, t).toMatch(new RegExp(`${t}:`));
    }
  });
});
