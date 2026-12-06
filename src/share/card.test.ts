// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Ian from '../art/Ian';
import { mockStats } from '../data/dev/mockStats';
import { ARCHETYPE_PALETTE } from '../bg/palette';
import { RUNGS } from '../rules/archetype';
import { buildStory } from '../story/model';
import type { Story } from '../story/model';
import { AA_BODY, AA_LARGE, contrastOnLuminance, TEXT_ZONE_CEILING } from '../story/motion/contrast';
import Cover from '../story/slides/Cover';
import { nextStopText } from '../story/slides/recapText';
import {
  CARD_FILE,
  CARD_SIZE,
  FALLBACK_COLORS,
  cardContent,
  cardPalette,
  cardTextColors,
  cleanIanClone,
  copyCard,
  downloadCard,
  openBlob,
  openCard,
  renderCard,
} from './card';
import type { CardContent } from './card';

type StoryOk = Extract<Story, { kind: 'story' }>;

function story(kind: Parameters<typeof mockStats>[0] = 'full'): StoryOk {
  const s = buildStory(mockStats(kind));
  if (s.kind !== 'story') throw new Error('expected a story');
  return s;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  delete (window as Partial<Window>).CRIBL_API_URL;
});

describe('cardContent', () => {
  it('never includes workspace, org or person names', () => {
    window.CRIBL_API_URL = 'https://zebrawks-acme1234.cribl.cloud/api/v1';
    const s = story();
    render(createElement(Cover, { story: s, headingId: 'h' }));
    // The cover does show the workspace, so the name is really in play.
    expect(screen.getByRole('heading', { level: 1 }).getAttribute('aria-label')).toContain('zebrawks');
    expect(s.callouts.length).toBeGreaterThan(0);

    const c = cardContent(s);
    const json = JSON.stringify(c);
    for (const bad of ['zebrawks', 'acme1234', 'cribl.cloud', '@']) expect(json).not.toContain(bad);
    expect(c.badges).toEqual(s.callouts.map((x) => x.name));
  });

  it('shows callout names only as badges, and mirrors the archetype', () => {
    const s = story();
    const c = cardContent(s);
    expect(c.title).toBe('MY 2026 IN CRIBL');
    expect(c.archetype).toBe(s.archetype.rung.name);
    expect(c.level).toBe(s.archetype.level);
    expect(c.line).toBe(s.archetype.rung.line);
    expect(c.trail).toEqual(s.archetype.trail);
    expect(c.brightSpots).toEqual(s.archetype.brightSpots);
    expect(c.badges).toEqual(s.callouts.map((x) => x.name));
    // Never the evidence or the line behind a callout.
    for (const x of s.callouts) expect(JSON.stringify(c)).not.toContain(x.line);
  });

  it('takes its next-stop line from nextStopText', () => {
    for (const kind of ['full', 'sparse', 'titan', 'nudges'] as const) {
      const s = story(kind);
      expect(cardContent(s).nextText).toBe(nextStopText(s.archetype));
    }
    expect(cardContent(story('titan')).nextText).toBe("You've walked the whole trail");
  });
});

describe('card colors', () => {
  /** `--name: value;` pairs from tokens.css, with `var(--x)` references resolved. */
  const tokens = (() => {
    const raw = new Map<string, string>();
    for (const m of readFileSync('src/styles/tokens.css', 'utf8').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) raw.set(m[1], m[2].trim());
    const resolve = (v: string, d = 0): string =>
      d > 8 ? v : v.replace(/var\((--[\w-]+)\)/g, (_, n: string) => resolve(raw.get(n) ?? `var(${n})`, d + 1));
    return (k: string) => resolve(raw.get(k) ?? '');
  })();

  it('keeps the test fallback map in step with tokens.css', () => {
    for (const [name, value] of Object.entries(FALLBACK_COLORS)) expect(value.toLowerCase(), name).toBe(tokens(name).toLowerCase());
  });

  it('meets AA at the brightest glow the background allows, for every archetype', () => {
    for (const r of RUNGS) {
      const t = cardTextColors(ARCHETYPE_PALETTE[r.id], (n) => FALLBACK_COLORS[n as keyof typeof FALLBACK_COLORS]);
      for (const fg of t.body) expect(contrastOnLuminance(fg, TEXT_ZONE_CEILING), `${r.id} body ${fg}`).toBeGreaterThanOrEqual(AA_BODY);
      for (const fg of t.display) expect(contrastOnLuminance(fg, TEXT_ZONE_CEILING), `${r.id} display ${fg}`).toBeGreaterThanOrEqual(AA_LARGE);
    }
  });

  it('finds the archetype palette from its name', () => {
    for (const r of RUNGS) expect(cardPalette(r.name)).toBe(ARCHETYPE_PALETTE[r.id]);
  });
});

/** A recording 2D context: every method call lands in `calls`; measureText is a fixed-width guess. */
function fakeContext() {
  const calls: { name: string; args: unknown[]; align?: unknown; baseline?: unknown }[] = [];
  const state: Record<string | symbol, unknown> = { font: '10px sans-serif' };
  const gradient = () => ({ addColorStop: () => {} });
  const ctx = new Proxy(state, {
    get(t, p) {
      if (p in t) return t[p];
      if (p === 'measureText') {
        return (s: string) => {
          calls.push({ name: 'measureText', args: [s] });
          const px = Number(/(\d+)px/.exec(String(t.font))?.[1] ?? 10);
          return { width: s.length * px * 0.55 };
        };
      }
      return (...args: unknown[]) => {
        calls.push({ name: String(p), args, align: t.textAlign, baseline: t.textBaseline });
        return p === 'createLinearGradient' || p === 'createRadialGradient' ? gradient() : undefined;
      };
    },
    set(t, p, v) {
      t[p] = v;
      return true;
    },
  });
  return { ctx, calls, texts: () => calls.filter((c) => c.name === 'fillText').map((c) => String(c.args[0])) };
}

function setupCanvas() {
  const fake = fakeContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => fake.ctx) as never);
  const load = vi.fn(async () => [] as FontFace[]);
  Object.defineProperty(document, 'fonts', { configurable: true, value: { load } });
  Object.defineProperty(HTMLImageElement.prototype, 'decode', { configurable: true, writable: true, value: vi.fn(async () => {}) });
  return { ...fake, load };
}

function ianSvg(costume: 'datasleuth' | 'plain' = 'datasleuth'): SVGSVGElement {
  const { container } = render(createElement(Ian, { costume, label: 'Ian' }));
  return container.querySelector('svg')!;
}

describe('renderCard', () => {
  let c: CardContent;
  beforeEach(() => {
    c = cardContent(story());
  });

  it('draws the CSS-fallback glows when the background snapshot is null', async () => {
    const f = setupCanvas();
    const card = await renderCard(null, c, ianSvg());
    expect([card.width, card.height]).toEqual([CARD_SIZE, CARD_SIZE]);
    expect(f.calls.filter((x) => x.name === 'createRadialGradient')).toHaveLength(2);
    expect(f.calls.find((x) => x.name === 'fillRect')?.args).toEqual([0, 0, CARD_SIZE, CARD_SIZE]);
    expect(f.calls.some((x) => x.name === 'drawImage' && x.args[0] instanceof HTMLCanvasElement)).toBe(false);
  });

  it('bakes the shader frame, cropped to a square, when there is one', async () => {
    const f = setupCanvas();
    const bg = document.createElement('canvas');
    bg.width = 1600;
    bg.height = 900;
    await renderCard(bg, c, ianSvg());
    const draw = f.calls.find((x) => x.name === 'drawImage' && x.args[0] === bg);
    expect(draw?.args).toEqual([bg, 350, 0, 900, 900, 0, 0, CARD_SIZE, CARD_SIZE]);
    expect(f.calls.some((x) => x.name === 'createRadialGradient')).toBe(false);
  });

  it('loads every font it uses before drawing text', async () => {
    const f = setupCanvas();
    let textBeforeFonts = false;
    f.load.mockImplementation(async () => {
      if (f.texts().length > 0) textBeforeFonts = true;
      return [];
    });
    await renderCard(null, c, ianSvg());
    const asked = f.load.mock.calls.map((x) => String((x as unknown[])[0]));
    expect(asked.some((s) => /^800 .*"Wix Madefor Display"/.test(s))).toBe(true);
    expect(asked.some((s) => /^600 .*"Space Grotesk"/.test(s))).toBe(true);
    expect(asked.some((s) => /^500 .*"Space Grotesk"/.test(s))).toBe(true);
    expect(textBeforeFonts).toBe(false);
  });

  it('draws the recap: title, lead-in, name, level, trail, next stop, bright spots and badges', async () => {
    const f = setupCanvas();
    await renderCard(null, c, ianSvg());
    const t = f.texts();
    expect(t).toContain('MY 2026 IN CRIBL');
    expect(t).toContain(c.archetype);
    expect(t.some((x) => x.includes(`Level ${c.level}`))).toBe(true);
    expect(t).toContain(c.line);
    for (const stop of c.trail) expect(t).toContain(stop.stop);
    if (c.nextText) expect(t).toContain(c.nextText);
    for (const b of c.brightSpots) {
      expect(t).toContain(b.value);
      expect(t).toContain(b.label);
    }
    for (const b of c.badges) expect(t).toContain(b);
    // Ian, rasterized from his SVG.
    expect(f.calls.some((x) => x.name === 'drawImage' && x.args[0] instanceof HTMLImageElement)).toBe(true);
  });

  it('says "Your journey starts here" with no level and no bright spots, and hides an empty badge row', async () => {
    const f = setupCanvas();
    const bare: CardContent = { ...c, level: undefined, brightSpots: [], badges: [], nextText: undefined };
    await renderCard(null, bare, ianSvg());
    const t = f.texts();
    expect(t).toContain('Your journey starts here');
    expect(t.some((x) => x.startsWith('Level'))).toBe(false);
    expect(f.calls.some((x) => x.name === 'roundRect' || x.name === 'arcTo')).toBe(false);
  });
});

describe('renderCard text state', () => {
  it('draws trail labels left-aligned, each starting after its dot', async () => {
    const f = setupCanvas();
    const c = cardContent(story());
    expect(c.trail.length).toBeGreaterThan(1);
    await renderCard(null, c, ianSvg());
    for (const t of c.trail) {
      const at = f.calls.findIndex((x) => x.name === 'fillText' && x.args[0] === t.stop);
      const label = f.calls[at];
      expect(label.align, t.stop).toBe('left');
      expect(label.baseline, t.stop).toBe('alphabetic');
      const dot = f.calls.slice(0, at).reverse().find((x) => x.name === 'arc')!;
      const [dx, , r] = dot.args as number[];
      expect(Number(label.args[1]), t.stop).toBeGreaterThan(dx + r);
    }
  });

  it('sets the alignment each block needs, whatever came before', async () => {
    const f = setupCanvas();
    const c = cardContent(story());
    await renderCard(null, c, ianSvg());
    const alignOf = (text: string) => f.calls.find((x) => x.name === 'fillText' && x.args[0] === text)?.align;
    expect(alignOf(c.title)).toBe('center');
    expect(alignOf('You were a…')).toBe('center');
    expect(alignOf(c.archetype)).toBe('left');
    expect(alignOf(c.line)).toBe('center');
    if (c.nextText) expect(alignOf(c.nextText)).toBe('center');
    for (const b of c.brightSpots) {
      expect(alignOf(b.value)).toBe('left');
      expect(alignOf(b.label)).toBe('center');
    }
    for (const b of c.badges) expect(alignOf(b)).toBe('center');
    for (const x of f.calls.filter((y) => y.name === 'fillText')) expect(x.baseline).toBe('alphabetic');
  });
});

describe('renderCard fit', () => {
  const ianDraw = (f: ReturnType<typeof setupCanvas>) => f.calls.find((x) => x.name === 'drawImage' && x.args[0] instanceof HTMLImageElement)!.args as number[];

  it('wraps the archetype line to at most two lines', async () => {
    const f = setupCanvas();
    const long = Array.from({ length: 40 }, (_, i) => `word${i}`).join(' ');
    await renderCard(null, { ...cardContent(story()), line: long }, ianSvg());
    const rows = f.texts().filter((t) => t.startsWith('word'));
    expect(rows).toHaveLength(2);
    expect(rows[1].endsWith('…')).toBe(true);
  });

  it('keeps Ian at a readable size and everything on the card with the tallest content (titan, 12 badges)', async () => {
    const f = setupCanvas();
    const c = cardContent(story('titan'));
    expect(c.badges).toHaveLength(12);
    await renderCard(null, { ...c, line: `${c.line} ${c.line}` }, ianSvg());
    const [, , , w, h] = ianDraw(f);
    expect(w).toBeGreaterThanOrEqual(170);
    const ys = f.calls.filter((x) => x.name === 'fillText').map((x) => Number(x.args[2]));
    expect(Math.min(...ys)).toBeGreaterThan(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(CARD_SIZE - 24);
    expect(h).toBeGreaterThan(w);
  });

  it("sizes Ian from his SVG's view box", async () => {
    const f = setupCanvas();
    const svg = ianSvg();
    svg.setAttribute('viewBox', '0 0 400 250');
    Object.defineProperty(svg, 'viewBox', { configurable: true, value: { baseVal: { x: 0, y: 0, width: 400, height: 250 } } });
    await renderCard(null, cardContent(story()), svg);
    const [, , y, w, h] = ianDraw(f);
    expect(w / h).toBeCloseTo(480 / 330, 1);
    // The layout below him follows the same size: the lead-in sits right under his box.
    const lead = f.calls.find((x) => x.name === 'fillText' && String(x.args[0]).startsWith('You were'))!;
    expect(Number(lead.args[2]) - (y + h)).toBeCloseTo(48, 0);
  });
});

describe('cleanIanClone', () => {
  it('drops every class, inline style and animation, and keeps structural transforms', () => {
    const svg = ianSvg();
    const clone = cleanIanClone(svg);
    const all = [clone, ...clone.querySelectorAll('*')];
    expect(all.some((el) => el.hasAttribute('class'))).toBe(false);
    expect(all.some((el) => el.hasAttribute('style'))).toBe(false);
    expect(new XMLSerializer().serializeToString(clone)).not.toMatch(/loop|ian-bob|ian-arm|ian-eyes|ian-float|arriving/);
    expect(clone.querySelector('[transform="translate(334,250)"]')).not.toBeNull();
    expect(clone.getAttribute('xmlns')).toBe('http://www.w3.org/2000/svg');
    // The live Ian is untouched.
    expect(svg.querySelector('.ian-bob')).not.toBeNull();
  });

  it('gives every id a fresh name and rewrites its references', () => {
    const svg = ianSvg('datasleuth');
    expect(svg.querySelector('clipPath[id]')).not.toBeNull();
    const a = cleanIanClone(svg);
    const b = cleanIanClone(svg);
    const ids = (el: Element) => [...el.querySelectorAll('[id]')].map((x) => x.id);
    const docIds = new Set(ids(document.body));
    const aIds = ids(a);
    expect(aIds.length).toBeGreaterThan(0);
    expect(new Set(aIds).size).toBe(aIds.length);
    for (const id of aIds) {
      expect(docIds.has(id)).toBe(false);
      expect(ids(b)).not.toContain(id);
    }
    const refs = [...new XMLSerializer().serializeToString(a).matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(aIds).toContain(r);
  });

  it('inlines the resolved paint, so the image needs no stylesheet', () => {
    const style = document.createElement('style');
    style.textContent = '.ian-c-fur { fill: rgb(1, 2, 3); } .ian-ln { stroke: rgb(4, 5, 6); }';
    document.head.append(style);
    try {
      const svg = ianSvg('plain');
      const i = [...svg.querySelectorAll('*')].findIndex((el) => el.classList.contains('ian-c-fur'));
      const twin = cleanIanClone(svg).querySelectorAll('*')[i];
      expect(twin.getAttribute('fill')?.replace(/\s/g, '')).toBe('rgb(1,2,3)');
      expect(twin.getAttribute('stroke')?.replace(/\s/g, '')).toBe('rgb(4,5,6)');
    } finally {
      style.remove();
    }
  });

  it('pads the view box so props at the edge are not cut, keeping it 4:5-ish around the rig', () => {
    const vb = cleanIanClone(ianSvg()).getAttribute('viewBox')!.split(/\s+/).map(Number);
    expect(vb[0]).toBeLessThan(0);
    expect(vb[1]).toBeLessThan(0);
    expect(vb[2]).toBeGreaterThan(400);
    expect(vb[3]).toBeGreaterThan(500);
  });
});

describe('delivery', () => {
  function fakeCard(): HTMLCanvasElement {
    const card = document.createElement('canvas');
    card.toBlob = (cb: BlobCallback, type?: string) => cb(new Blob(['x'], { type: type ?? 'image/png' }));
    return card;
  }

  beforeEach(() => {
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, writable: true, value: vi.fn(() => 'blob:card') });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: vi.fn() });
  });

  it('downloads a JPEG at 0.92 with a name-free file name, then revokes the URL', async () => {
    vi.useFakeTimers();
    const card = fakeCard();
    const toBlob = vi.spyOn(card, 'toBlob');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe(CARD_FILE);
      expect(this.href).toBe('blob:card');
    });
    await downloadCard(card);
    expect(toBlob.mock.calls[0].slice(1)).toEqual(['image/jpeg', 0.92]);
    expect(click).toHaveBeenCalledOnce();
    expect(CARD_FILE).not.toMatch(/zebrawks|acme|@/);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card');
  });

  it('copies a PNG through ClipboardItem', async () => {
    const write = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write } });
    class Item {
      items: Record<string, Promise<Blob>>;
      constructor(items: Record<string, Promise<Blob>>) {
        this.items = items;
      }
    }
    vi.stubGlobal('ClipboardItem', Item);
    await copyCard(Promise.resolve(fakeCard()));
    const item = (write.mock.calls[0] as unknown as [Item[]])[0][0];
    expect(Object.keys(item.items)).toEqual(['image/png']);
    expect((await item.items['image/png']).type).toBe('image/png');
    vi.unstubAllGlobals();
  });

  it('fails copy cleanly when the clipboard is missing', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    await expect(copyCard(Promise.resolve(fakeCard()))).rejects.toThrow();
  });

  it('opens a JPEG in a new tab and revokes it only after a delay', async () => {
    vi.useFakeTimers();
    const open = vi.spyOn(window, 'open').mockReturnValue({} as Window);
    const card = fakeCard();
    const toBlob = vi.spyOn(card, 'toBlob');
    await openCard(card);
    expect(toBlob.mock.calls[0].slice(1)).toEqual(['image/jpeg', 0.92]);
    expect(open).toHaveBeenCalledWith('blob:card', '_blank');
    vi.advanceTimersByTime(5000);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card');
  });

  it('opens a ready blob synchronously', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue({} as Window);
    openBlob(new Blob(['x'], { type: 'image/jpeg' }));
    expect(open).toHaveBeenCalledWith('blob:card', '_blank');
    vi.spyOn(window, 'open').mockReturnValue(null);
    expect(() => openBlob(new Blob(['x']))).toThrow(/blocked/i);
  });

  it('reports a blocked tab', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    await expect(openCard(fakeCard())).rejects.toThrow(/blocked/i);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card');
  });
});
