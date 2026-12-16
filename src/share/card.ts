/**
 * The 1080×1080 share card (spec "The closing recap and share card"), drawn on a canvas as its own
 * composition, not a screenshot: the recap's content, the background's current frame and Ian
 * drawn from his archetype's inline image. Ported from the prototype's `share.ts`. Never any workspace, org or
 * person names: `cardContent` takes only the archetype, the trail, bright spots and callout names.
 *
 * Delivery (spec "Share delivery"): Download and Open use JPEG at 0.92 (about 0.5 MB); Copy uses
 * PNG, because the clipboard requires it. Everything is local: no API calls.
 */
import { ARCHETYPE_PALETTE } from '../bg/palette';
import { FALLBACK_ALPHA, PALETTES } from '../bg/shader';
import type { Palette, RGB } from '../bg/shader';
import { IAN_ASPECT, ianArtInline } from '../art/ianArt';
import { RUNGS } from '../rules/archetype';
import type { RungId } from '../rules/archetype';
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
  const r = rungOf(archetype);
  return r ? ARCHETYPE_PALETTE[r.id] : 'teal';
}

/* ---------------------------------------------------------------- Ian */

/** The rung a card's archetype name belongs to, or undefined for a name no rung has. */
function rungOf(archetype: string) {
  return RUNGS.find((x) => x.name === archetype);
}

/**
 * Ian as an image `w` wide (4:5, from the design team's art as an inline `data:` URL; the sandbox
 * has no same-origin, so a plain asset URL would taint the canvas), or null if it won't load or
 * decode. The card still works without him.
 */
async function ianImage(id: RungId, w: number): Promise<{ img: HTMLImageElement; h: number } | null> {
  try {
    const h = Math.round(w / IAN_ASPECT);
    const img = new Image(w, h);
    img.src = await ianArtInline(id);
    await img.decode();
    return { img, h };
  } catch (err) {
    console.warn('[ian] could not load his image for the card', err);
    return null;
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
/** Ian's drawn width on the card (his art is 4:5): the floor keeps him readable. */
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
export async function renderCard(bg: HTMLCanvasElement | null, c: CardContent): Promise<HTMLCanvasElement> {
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
  // Ian takes what's left, between a floor that keeps him readable and a ceiling, at his art's 4:5.
  const ianW = Math.round(Math.min(IAN_MAX_W, Math.max(IAN_MIN_W, (H - PAD * 1.4 - rest) * IAN_ASPECT)));
  const ianH = Math.round(ianW / IAN_ASPECT);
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

  // ---- Ian, from his archetype's art (transparent, so no box behind him); omitted for an unknown name
  const rung = rungOf(c.archetype);
  const pic = rung ? await ianImage(rung.id, ianW) : null;
  if (pic) {
    // A ~3x downscale: smooth it so his outlines don't alias.
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }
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
