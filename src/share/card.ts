/**
 * The 1080×1080 share card (spec "The closing recap and share card"), drawn on a canvas as its own
 * composition, not a screenshot: the recap's content, the background's current frame and Ian
 * rasterized from his SVG. Ported from the prototype's `share.ts`. Never any workspace, org or
 * person names: `cardContent` takes only the archetype, the trail, bright spots and callout names.
 *
 * Delivery (spec "Share delivery"): Download and Open use JPEG at 0.92 (about 0.5 MB); Copy uses
 * PNG, because the clipboard requires it. Everything is local: no API calls.
 */
import { ARCHETYPE_PALETTE } from '../bg/palette';
import { FALLBACK_ALPHA, PALETTES } from '../bg/shader';
import type { Palette, RGB } from '../bg/shader';
import { RUNGS } from '../rules/archetype';
import type { ArchetypeResult, BrightSpot } from '../rules/archetype';
import type { StoryOk } from '../story/slides/slide';
import { nextStopText, youWere } from '../story/slides/recapText';

export interface CardContent {
  title: 'MY 2026 IN CRIBL';
  archetype: string;
  level?: number;
  /** The archetype's one-line description, as the recap shows under the name. */
  line: string;
  trail: ArchetypeResult['trail'];
  nextText?: string;
  brightSpots: BrightSpot[];
  badges: string[];
}

/** The card's content: what the recap shows, names-free. Badges are callout names only. */
export function cardContent(story: StoryOk): CardContent {
  const a = story.archetype;
  const c: CardContent = {
    title: 'MY 2026 IN CRIBL',
    archetype: a.rung.name,
    line: a.rung.line,
    trail: a.trail.map((t) => ({ stop: t.stop, state: t.state })),
    brightSpots: a.brightSpots.map((b) => ({ ...b })),
    badges: story.callouts.map((x) => x.name),
  };
  if (a.level !== undefined) c.level = a.level;
  const next = nextStopText(a);
  if (next !== undefined) c.nextText = next;
  return c;
}

/* ---------------------------------------------------------------- colors */

/**
 * The tokens the card paints with, and their tokens.css values: the fallback when a token can't be
 * read (tests, a missing stylesheet). card.test.ts keeps this in step with tokens.css.
 */
export const FALLBACK_COLORS = {
  '--c-coal': '#020E1B',
  '--c-snow': '#FFFFFF',
  '--c-mist': '#ECFBFB',
  '--c-dragons-egg': '#99EBEB',
  '--track': 'rgba(236, 251, 251, 0.12)',
  '--c-teal': '#00CCCC',
  '--c-cyan': '#00FFFF',
  '--c-violet': '#5955FF',
  '--c-violet-soft': '#B3B1FF',
  '--c-lime': '#DDFF87',
  '--c-kumquat': '#FF6600',
  '--c-kumquat-text': '#FF6A00',
} as const;
type Token = keyof typeof FALLBACK_COLORS;

/** A token's value from the live stylesheet, or its fallback. */
const readToken = (name: string): string => {
  const v = typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || FALLBACK_COLORS[name as Token] || '';
};

/** Per archetype palette: the accent for marks (dots, rules, pills) and its text-safe twin (slides.css `.s-recap-*`). */
const ACCENTS: Record<Palette, { mark: Token; text: Token }> = {
  teal: { mark: '--c-teal', text: '--c-teal' },
  cyan: { mark: '--c-cyan', text: '--c-cyan' },
  violet: { mark: '--c-violet', text: '--c-violet-soft' },
  lime: { mark: '--c-lime', text: '--c-lime' },
  kumquat: { mark: '--c-kumquat', text: '--c-kumquat-text' },
};

interface CardColors { coal: string; snow: string; mist: string; soft: string; track: string; accent: string; accentText: string }

function cardColors(p: Palette, read: (name: string) => string = readToken): CardColors {
  return {
    coal: read('--c-coal'),
    snow: read('--c-snow'),
    mist: read('--c-mist'),
    soft: read('--c-dragons-egg'),
    track: read('--track'),
    accent: read(ACCENTS[p].mark),
    accentText: read(ACCENTS[p].text),
  };
}

/** The colors text is drawn in: `body` at label sizes (AA 4.5), `display` as gradient stops on large text (AA 3). */
export function cardTextColors(p: Palette, read: (name: string) => string = readToken): { body: string[]; display: string[] } {
  const k = cardColors(p, read);
  return { body: [k.snow, k.mist, k.soft, k.accentText], display: [k.snow, k.accentText] };
}

/** The archetype's palette, as the recap's (ARCHETYPE_PALETTE), from its name. */
export function cardPalette(archetype: string): Palette {
  const r = RUNGS.find((x) => x.name === archetype);
  return r ? ARCHETYPE_PALETTE[r.id] : 'teal';
}

/* ---------------------------------------------------------------- Ian */

/** Computed paint copied onto each part, so the image needs no stylesheet (tokens don't survive serializing). */
const PAINT = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'fill-opacity', 'stroke-opacity', 'paint-order'];
const FONT = ['font-family', 'font-weight', 'font-size'];
/** View-box margin, in rig units: in an image the viewport clips, and props reach past the rig's frame. */
const IAN_PAD = 40;
let cloneSeq = 0;

/**
 * A clean, standalone copy of a live Ian `<svg>` for rasterizing: resolved paint inlined as
 * attributes; every class and inline style dropped, so no animation, transition or CSS transform
 * (bob, wave, blink, `.arriving`) survives, and he stands in his neutral pose; structural
 * `transform` attributes kept; every id renamed uniquely, with its `url(#…)` and `href` references.
 * The live Ian is untouched, and nothing paints a background.
 */
export function cleanIanClone(svg: SVGSVGElement): SVGSVGElement {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const src = [svg, ...svg.querySelectorAll('*')];
  const dst = [clone, ...clone.querySelectorAll('*')];
  src.forEach((el, i) => {
    const out = dst[i];
    const cs = getComputedStyle(el);
    const props = el.localName === 'text' || el.localName === 'tspan' ? [...PAINT, ...FONT] : PAINT;
    for (const p of props) {
      const v = cs.getPropertyValue(p).trim();
      if (v) out.setAttribute(p, v);
    }
    out.removeAttribute('class');
    out.removeAttribute('style');
  });

  const prefix = `share-ian-${++cloneSeq}-`;
  const ids = new Map<string, string>();
  for (const el of clone.querySelectorAll('[id]')) {
    const id = `${prefix}${ids.size}`;
    ids.set(el.id, id);
    el.id = id;
  }
  for (const el of dst) {
    for (const a of [...el.attributes]) {
      let v = a.value.replace(/url\(\s*#([^)\s]+)\s*\)/g, (m, id: string) => (ids.has(id) ? `url(#${ids.get(id)})` : m));
      if (a.localName === 'href' && v.startsWith('#') && ids.has(v.slice(1))) v = `#${ids.get(v.slice(1))}`;
      if (v !== a.value) el.setAttributeNS(a.namespaceURI, a.name, v);
    }
  }

  const [x, y, w, h] = (svg.getAttribute('viewBox') ?? '0 0 400 500').split(/[\s,]+/).map(Number);
  clone.setAttribute('viewBox', `${x - IAN_PAD} ${y - IAN_PAD} ${w + IAN_PAD * 2} ${h + IAN_PAD * 2}`);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return clone;
}

/** Ian as an image `w` wide (height from his padded view box), or null if it won't decode. */
async function ianImage(svg: SVGSVGElement, w: number): Promise<{ img: HTMLImageElement; h: number } | null> {
  const clone = cleanIanClone(svg);
  const vb = clone.getAttribute('viewBox')!.split(' ').map(Number);
  const h = Math.round((w * vb[3]) / vb[2]);
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));
  const img = new Image(w, h);
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
  try {
    await img.decode();
    return { img, h };
  } catch {
    return null; // the card still works without him
  }
}

/* ---------------------------------------------------------------- drawing */

export const CARD_SIZE = 1080;
const W = CARD_SIZE;
const H = CARD_SIZE;
const PAD = 72;
const INNER = W - PAD * 2;
/** The archetype line wraps narrower than the full width, so it reads as a line, not a banner. */
const LINE_MAX_W = 860;
/** Ian's drawn width (padded view box) on the card: the floor keeps the rig about 140 px wide. */
const IAN_MIN_W = 170;
const IAN_MAX_W = 330;
/** The smallest top and bottom margin when the content is tall. */
const MIN_MARGIN = 24;

const ACCENT_FONT = '"Space Grotesk", system-ui, sans-serif';
const DISPLAY_FONT = '"Wix Madefor Display", system-ui, sans-serif';
const display = (px: number) => `800 ${px}px ${DISPLAY_FONT}`;
const F = {
  title: `600 30px ${ACCENT_FONT}`,
  lead: `600 30px ${ACCENT_FONT}`,
  level: (px: number) => `600 ${px}px ${ACCENT_FONT}`,
  trail: `600 28px ${ACCENT_FONT}`,
  next: `500 26px ${ACCENT_FONT}`,
  line: `500 26px ${ACCENT_FONT}`,
  start: `600 38px ${ACCENT_FONT}`,
  spotLabel: `600 26px ${ACCENT_FONT}`,
  spotWindow: `500 22px ${ACCENT_FONT}`,
  badge: `600 24px ${ACCENT_FONT}`,
};
/** Each family and weight the card draws with (main.tsx self-hosts exactly these). */
const FONTS_USED = [`800 100px ${DISPLAY_FONT}`, `600 30px ${ACCENT_FONT}`, `500 26px ${ACCENT_FONT}`];

const rgba = ([r, g, b]: RGB, a: number) => `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${a})`;

/** The background: the shader's frame cropped to a square, or the CSS fallback's two glows on coal. */
function drawBackground(ctx: CanvasRenderingContext2D, bg: HTMLCanvasElement | null, p: Palette, k: CardColors) {
  ctx.fillStyle = k.coal;
  ctx.fillRect(0, 0, W, H);
  if (bg && bg.width > 0 && bg.height > 0) {
    const side = Math.min(bg.width, bg.height);
    ctx.drawImage(bg, (bg.width - side) / 2, (bg.height - side) / 2, side, side, 0, 0, W, H);
    return;
  }
  // background.css .bg-blob-a / -b on a square: 80 and 70 vmax wide, at (30%, 35%) and (72%, 68%).
  const [c1, c2] = PALETTES[p];
  const [a1, a2] = FALLBACK_ALPHA[p];
  const blobs: [number, number, number, RGB, number][] = [
    [0.3 * W, 0.35 * H, 0.4 * W, c1, a1],
    [0.72 * W, 0.68 * H, 0.35 * W, c2, a2],
  ];
  for (const [x, y, r, c, a] of blobs) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(c, a));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}

/** White into the accent, left to right across the text (spec "Share cards"). */
function textGradient(ctx: CanvasRenderingContext2D, x: number, w: number, k: CardColors) {
  const g = ctx.createLinearGradient(x, 0, x + Math.max(w, 1), 0);
  g.addColorStop(0, k.snow);
  g.addColorStop(1, k.accentText);
  return g;
}

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Sets the text state a drawing block relies on, so no block depends on what the last one left. */
function textAt(ctx: CanvasRenderingContext2D, align: CanvasTextAlign) {
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
}

function hairline(ctx: CanvasRenderingContext2D, y: number, k: CardColors) {
  ctx.fillStyle = k.track;
  ctx.fillRect(PAD, y, INNER, 2);
}

const BADGE_H = 50;
const BADGE_GAP = 12;
const BADGE_PAD_X = 22;

/** Badge pills wrapped into centered rows. */
function badgeRows(ctx: CanvasRenderingContext2D, badges: string[]): { text: string; w: number }[][] {
  ctx.font = F.badge;
  const rows: { text: string; w: number }[][] = [];
  let row: { text: string; w: number }[] = [];
  let used = 0;
  for (const text of badges) {
    const w = ctx.measureText(text).width + BADGE_PAD_X * 2;
    if (row.length > 0 && used + BADGE_GAP + w > INNER) {
      rows.push(row);
      row = [];
      used = 0;
    }
    used += (row.length > 0 ? BADGE_GAP : 0) + w;
    row.push({ text, w });
  }
  if (row.length > 0) rows.push(row);
  return rows;
}

const LINE_LH = 34;
/** The line wrapped to `max` px, at most two lines (an overlong second line is cut with "…"). */
function wrapLine(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  ctx.font = F.line;
  const lines: string[] = [];
  let cur = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const test = cur ? `${cur} ${word}` : word;
    if (cur && ctx.measureText(test).width > max) {
      lines.push(cur);
      cur = word;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  if (lines.length <= 2) return lines;
  let second = lines.slice(1).join(' ');
  while (second.length > 1 && ctx.measureText(`${second}…`).width > max) second = second.slice(0, -1).trimEnd();
  return [lines[0], `${second}…`];
}

/** Shrinks `px` until `width(px)` fits `max`, down to `min`. */
function fit(px: number, min: number, max: number, width: (px: number) => number): number {
  let s = px;
  while (s > min && width(s) > max) s -= 2;
  return s;
}

/**
 * The 1080×1080 card, top to bottom as the spec lays it out: "MY 2026 IN CRIBL", Ian in his
 * archetype costume, "You were a…", the name in a white-to-accent gradient with "· Level N", the
 * trail and the next stop, a hairline, up to three bright spots (or "Your journey starts here"),
 * a hairline, the callout badges (hidden when there are none). Ian shrinks to make room for badge
 * rows, and the whole stack is centered. Every family and weight it uses is loaded first.
 */
export async function renderCard(bg: HTMLCanvasElement | null, c: CardContent, ian: SVGSVGElement): Promise<HTMLCanvasElement> {
  const card = document.createElement('canvas');
  card.width = W;
  card.height = H;
  const ctx = card.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  const p = cardPalette(c.archetype);
  const k = cardColors(p);

  if (document.fonts?.load) await Promise.all(FONTS_USED.map((f) => document.fonts.load(f).catch(() => [])));
  drawBackground(ctx, bg, p, k);

  // ---- Measure everything below Ian, so he can take what's left.
  const levelText = c.level !== undefined ? ` · Level ${c.level}` : '';
  const nameSize = fit(96, 52, INNER, (s) => {
    ctx.font = display(s);
    const nw = ctx.measureText(c.archetype).width;
    ctx.font = F.level(Math.round(s * 0.5));
    return nw + (levelText ? ctx.measureText(levelText).width : 0);
  });
  const startsHere = c.level === undefined && c.brightSpots.length === 0;
  const spots = c.brightSpots.slice(0, 3);
  const hasWindow = spots.some((b) => b.window);
  const rows = badgeRows(ctx, c.badges);
  const lineRows = wrapLine(ctx, c.line, LINE_MAX_W);

  const TITLE_H = 40;
  const LEAD_H = 46;
  const NAME_H = nameSize + 10;
  const TRAIL_H = c.trail.length > 0 ? 50 : 0;
  const NEXT_H = c.nextText ? 42 : 0;
  const LINE_H = lineRows.length > 0 ? lineRows.length * LINE_LH + 12 : 0;
  const SPOTS_H = spots.length > 0 ? 36 + 84 + 44 + (hasWindow ? 32 : 0) : startsHere ? 36 + 52 : 0;
  const BADGES_H = rows.length > 0 ? 36 + rows.length * BADGE_H + (rows.length - 1) * BADGE_GAP : 0;
  const rest = TITLE_H + 24 + 16 + LEAD_H + NAME_H + LINE_H + TRAIL_H + NEXT_H + SPOTS_H + BADGES_H;
  // Ian takes what's left, between a floor that keeps him readable and a ceiling, in his padded
  // view box's aspect (the rig's own size from his SVG).
  const vb = ian.viewBox?.baseVal;
  const rigW = vb && vb.width > 0 ? vb.width : 400;
  const rigH = vb && vb.height > 0 ? vb.height : 500;
  const aspect = (rigW + IAN_PAD * 2) / (rigH + IAN_PAD * 2);
  const ianW = Math.round(Math.min(IAN_MAX_W, Math.max(IAN_MIN_W, (H - PAD * 1.4 - rest) * aspect)));
  const ianH = Math.round(ianW / aspect);
  // Centered; when it's tight, the margins shrink (never below MIN_MARGIN) rather than Ian.
  let y = Math.max(MIN_MARGIN, (H - (rest + ianH)) / 2);

  // ---- Title
  textAt(ctx, 'center');
  ctx.font = F.title;
  ctx.fillStyle = k.mist;
  const spaced = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  spaced.letterSpacing = '4px';
  ctx.fillText(c.title, W / 2, y + 30);
  spaced.letterSpacing = '0px';
  y += TITLE_H + 24;

  // ---- Ian, from his SVG (no background in the SVG, so no box behind him)
  const pic = await ianImage(ian, ianW);
  if (pic) ctx.drawImage(pic.img, (W - ianW) / 2, y, ianW, pic.h);
  y += ianH + 16;

  // ---- "You were a…", then the name in the gradient with "· Level N"
  textAt(ctx, 'center');
  ctx.font = F.lead;
  ctx.fillStyle = k.mist;
  ctx.fillText(youWere(c.archetype), W / 2, y + 32);
  y += LEAD_H;
  textAt(ctx, 'left');
  ctx.font = display(nameSize);
  const nw = ctx.measureText(c.archetype).width;
  ctx.font = F.level(Math.round(nameSize * 0.5));
  const lw = levelText ? ctx.measureText(levelText).width : 0;
  const nx = (W - nw - lw) / 2;
  const base = y + nameSize * 0.85;
  ctx.font = display(nameSize);
  ctx.fillStyle = textGradient(ctx, nx, nw, k);
  ctx.fillText(c.archetype, nx, base);
  if (levelText) {
    ctx.font = F.level(Math.round(nameSize * 0.5));
    ctx.fillStyle = k.snow;
    ctx.fillText(levelText, nx + nw, base);
  }
  y += NAME_H;

  // ---- The archetype's line, as on the recap
  textAt(ctx, 'center');
  ctx.font = F.line;
  ctx.fillStyle = k.mist;
  lineRows.forEach((l, i) => ctx.fillText(l, W / 2, y + 26 + i * LINE_LH));
  y += LINE_H;

  // ---- Trail: reached stops lit, the next stop hollow and soft; then the next-stop line
  if (c.trail.length > 0) {
    textAt(ctx, 'left'); // each label starts after its dot
    ctx.font = F.trail;
    const DOT = 18;
    const LINK = 44;
    const widths = c.trail.map((t) => DOT + 10 + ctx.measureText(t.stop).width);
    let x = (W - (widths.reduce((a, b) => a + b, 0) + LINK * (c.trail.length - 1))) / 2;
    const mid = y + 26;
    c.trail.forEach((t, i) => {
      if (i > 0) {
        ctx.fillStyle = t.state === 'next' ? k.track : k.accent;
        ctx.fillRect(x - LINK + 8, mid - 1.5, LINK - 16, 3);
      }
      ctx.beginPath();
      ctx.arc(x + DOT / 2, mid, DOT / 2, 0, Math.PI * 2);
      if (t.state === 'reached') {
        ctx.fillStyle = k.accent;
        ctx.fill();
      } else {
        ctx.strokeStyle = k.soft;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = t.state === 'reached' ? k.snow : k.soft;
      ctx.fillText(t.stop, x + DOT + 10, mid + 10);
      x += widths[i] + LINK;
    });
    y += TRAIL_H;
  }
  if (c.nextText) {
    textAt(ctx, 'center');
    ctx.font = F.next;
    ctx.fillStyle = k.soft;
    ctx.fillText(c.nextText, W / 2, y + 28);
    y += NEXT_H;
  }

  // ---- Bright spots (up to three across), or the warm line when there's nothing to show
  if (spots.length > 0) {
    y += 18;
    hairline(ctx, y, k);
    y += 18;
    const cw = INNER / spots.length;
    spots.forEach((b, i) => {
      const cx = PAD + cw * i + cw / 2;
      const unitFont = (s: number) => display(Math.round(s * 0.5));
      const size = fit(84, 44, cw - 24, (s) => {
        ctx.font = display(s);
        const vw = ctx.measureText(b.value).width;
        ctx.font = unitFont(s);
        return vw + (b.unit ? ctx.measureText(b.unit).width + 6 : 0);
      });
      ctx.font = display(size);
      const vw = ctx.measureText(b.value).width;
      ctx.font = unitFont(size);
      const uw = b.unit ? ctx.measureText(b.unit).width + 6 : 0;
      const vx = cx - (vw + uw) / 2;
      textAt(ctx, 'left');
      ctx.font = display(size);
      ctx.fillStyle = textGradient(ctx, vx, vw, k);
      ctx.fillText(b.value, vx, y + 76);
      if (b.unit) {
        ctx.font = unitFont(size);
        ctx.fillStyle = k.accentText;
        ctx.fillText(b.unit, vx + vw + 6, y + 76);
      }
      textAt(ctx, 'center');
      ctx.font = F.spotLabel;
      ctx.fillStyle = k.mist;
      ctx.fillText(b.label, cx, y + 84 + 32);
      if (b.window) {
        ctx.font = F.spotWindow;
        ctx.fillStyle = k.soft;
        ctx.fillText(b.window, cx, y + 84 + 64);
      }
    });
    y += SPOTS_H - 36;
  } else if (startsHere) {
    y += 18;
    hairline(ctx, y, k);
    y += 18;
    textAt(ctx, 'center');
    ctx.font = F.start;
    ctx.fillStyle = k.accentText;
    ctx.fillText('Your journey starts here', W / 2, y + 40);
    y += SPOTS_H - 36;
  }

  // ---- Callout badges: names only, outlined pills in the accent
  if (rows.length > 0) {
    y += 18;
    hairline(ctx, y, k);
    y += 18;
    textAt(ctx, 'center');
    ctx.font = F.badge;
    for (const row of rows) {
      let x = (W - (row.reduce((a, b) => a + b.w, 0) + BADGE_GAP * (row.length - 1))) / 2;
      for (const b of row) {
        pill(ctx, x, y, b.w, BADGE_H);
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = k.coal;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = k.accent;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = k.snow;
        ctx.fillText(b.text, x + b.w / 2, y + 33);
        x += b.w + BADGE_GAP;
      }
      y += BADGE_H + BADGE_GAP;
    }
  }
  return card;
}

/* ---------------------------------------------------------------- delivery */

/** A fixed, name-free file name. */
export const CARD_FILE = 'cribl-wrapped-2026.jpg';
export const JPEG_QUALITY = 0.92;
/** A download reads its URL as the click lands; revoke a moment later. */
const DOWNLOAD_REVOKE_MS = 1000;
/** A new tab loads its URL on its own schedule; give it a full minute. */
const OPEN_REVOKE_MS = 60_000;

export function encodeCard(card: HTMLCanvasElement, type: 'image/jpeg' | 'image/png'): Promise<Blob> {
  return new Promise((resolve, reject) => {
    card.toBlob((b) => (b ? resolve(b) : reject(new Error('The image could not be encoded.'))), type, type === 'image/jpeg' ? JPEG_QUALITY : undefined);
  });
}

/**
 * Downloads the card as a JPEG. A blocked download can't be detected inside the sandboxed iframe,
 * so the menu always offers the other two afterwards.
 */
export async function downloadCard(card: HTMLCanvasElement): Promise<void> {
  const url = URL.createObjectURL(await encodeCard(card, 'image/jpeg'));
  const a = document.createElement('a');
  a.href = url;
  a.download = CARD_FILE;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_REVOKE_MS);
}

/**
 * Copies the card as a PNG. Takes the card as a promise and calls `clipboard.write` at once, so the
 * write starts inside the click's user activation (Safari needs that) while the image finishes.
 */
export async function copyCard(card: Promise<HTMLCanvasElement>): Promise<void> {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('Copying images is not available here.');
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': card.then((c) => encodeCard(c, 'image/png')) })]);
}

/**
 * Opens an already-encoded JPEG in a new tab, synchronously, so it runs inside the click's user
 * activation (Safari and popup blockers). Throws when the tab is blocked.
 */
export function openBlob(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const tab = window.open(url, '_blank');
  if (!tab) {
    URL.revokeObjectURL(url);
    throw new Error('The new tab was blocked.');
  }
  setTimeout(() => URL.revokeObjectURL(url), OPEN_REVOKE_MS);
}

/** Encodes the card as a JPEG, then opens it (the fallback when the blob isn't ready at the click). */
export async function openCard(card: HTMLCanvasElement): Promise<void> {
  openBlob(await encodeCard(card, 'image/jpeg'));
}
