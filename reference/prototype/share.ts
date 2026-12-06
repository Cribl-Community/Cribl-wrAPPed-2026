// THROWAWAY PROTOTYPE — builds a square 1080x1080 share card (separate composition, not a DOM screenshot)
// and offers three ways out: Download, Copy image, Open image.

export interface CardContent {
  eyebrow: string;
  big: string;
  unit?: string;
  caption: string;
  accent: string; // CSS color
  footer?: string; // e.g. workspace / org, only when the toggle is on
  // Recap layout (closing slide, owner 2026-12-05): archetype + level, the trail, bright spots, callout badges.
  recap?: {
    archetype: string; level?: number;
    trail: { stop: string; state: 'reached' | 'next' }[];
    next?: string;
    spots: { key: string; label: string; value: string; unit?: string; window?: string }[];
    badges: { text: string; accent: string }[];
  };
}

const W = 1080;
const H = 1080;

export async function renderCard(bg: HTMLCanvasElement | null, c: CardContent): Promise<HTMLCanvasElement> {
  const card = document.createElement('canvas');
  card.width = W;
  card.height = H;
  const ctx = card.getContext('2d')!;
  // Background: a baked frame of the live shader, cropped to portrait; fallback gradient.
  if (bg && bg.width > 0) {
    const srcAspect = bg.width / bg.height;
    const dstAspect = W / H;
    let sw = bg.width, sh = bg.height, sx = 0, sy = 0;
    if (srcAspect > dstAspect) { sw = bg.height * dstAspect; sx = (bg.width - sw) / 2; } else { sh = bg.width / dstAspect; sy = (bg.height - sh) / 2; }
    ctx.drawImage(bg, sx, sy, sw, sh, 0, 0, W, H);
  } else {
    const g = ctx.createRadialGradient(W * 0.4, H * 0.4, 50, W * 0.5, H * 0.5, H * 0.7);
    g.addColorStop(0, '#0b6b78');
    g.addColorStop(1, '#020E1B');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  await document.fonts.ready;
  const pad = 96;
  ctx.fillStyle = '#ECFBFB';
  ctx.font = '600 40px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText('CRIBL WRAPPED ' + new Date().getFullYear(), pad, 150);
  if (c.recap) {
    await drawRecap(ctx, c, pad);
    return card;
  }
  ctx.fillStyle = c.accent;
  ctx.font = '600 44px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(c.eyebrow.toUpperCase(), pad, 380);
  let size = 240;
  ctx.font = `800 ${size}px "Wix Madefor Display", system-ui, sans-serif`;
  while (ctx.measureText(c.big).width > W - pad * 2 && size > 100) {
    size -= 10;
    ctx.font = `800 ${size}px "Wix Madefor Display", system-ui, sans-serif`;
  }
  ctx.fillStyle = textGradient(ctx, pad, ctx.measureText(c.big).width, c.accent);
  ctx.fillText(c.big, pad - 6, 380 + size * 0.95);
  let y = 380 + size * 0.95;
  if (c.unit) {
    ctx.fillStyle = c.accent;
    ctx.font = '800 96px "Wix Madefor Display", system-ui, sans-serif';
    y += 110;
    ctx.fillText(c.unit, pad, y);
  }
  ctx.fillStyle = '#ECFBFB';
  ctx.font = '500 44px "Wix Madefor Text", system-ui, sans-serif';
  wrap(ctx, c.caption, pad, y + 90, W - pad * 2, 56);
  if (c.footer) {
    ctx.fillStyle = 'rgba(236,251,251,0.75)';
    ctx.font = '500 36px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(c.footer, pad, H - 80);
  }
  return card;
}

async function drawRecap(ctx: CanvasRenderingContext2D, c: CardContent, pad: number) {
  const r = c.recap!;
  // The header line above already says "Cribl Wrapped 2026", so no second eyebrow here.
  // Ian in the archetype costume, copied from the on-screen recap (a still frame of the SVG).
  const ianX = pad - 10, ianY = 190, ianW = 290, ianH = 362;
  const svg = document.querySelector<SVGSVGElement>('.recap-ian svg');
  if (svg) {
    try {
      const xml = new XMLSerializer().serializeToString(svg);
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
      await img.decode();
      ctx.drawImage(img, ianX, ianY, ianW, ianH);
    } catch { /* card still works without Ian */ }
  }
  // Archetype name, sized to fit, then the level.
  const tx = ianX + ianW + 20, tw = W - pad - tx;
  let size = 110;
  const words = r.archetype.split(' ');
  ctx.font = `800 ${size}px "Wix Madefor Display", system-ui, sans-serif`;
  while (Math.max(...words.map((w) => ctx.measureText(w).width)) > tw && size > 56) { size -= 4; ctx.font = `800 ${size}px "Wix Madefor Display", system-ui, sans-serif`; }
  let y = ianY + 40;
  for (const w of words) {
    y += size * 0.95;
    ctx.fillStyle = textGradient(ctx, tx, ctx.measureText(w).width, c.accent);
    ctx.fillText(w, tx, y);
  }
  if (r.level !== undefined) {
    y += 70;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 54px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(`Level ${r.level}`, tx, y);
  }
  // Trail: reached stops filled, the next stop faint. Shrinks to fit the column.
  y += 70;
  let ts = 28;
  const trailW = () => r.trail.reduce((a, t) => a + 26 + ctx.measureText(t.stop).width + 44, -44);
  ctx.font = `600 ${ts}px "Space Grotesk", system-ui, sans-serif`;
  while (trailW() > W - pad / 2 - tx && ts > 18) { ts -= 1; ctx.font = `600 ${ts}px "Space Grotesk", system-ui, sans-serif`; }
  let x = tx;
  r.trail.forEach((t, i) => {
    if (i > 0) {
      ctx.strokeStyle = t.state === 'next' ? 'rgba(255,255,255,0.3)' : c.accent;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x - 30, y - 9); ctx.lineTo(x - 10, y - 9); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(x + 9, y - 9, 9, 0, Math.PI * 2);
    if (t.state === 'reached') { ctx.fillStyle = c.accent; ctx.fill(); } else { ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.fillStyle = t.state === 'reached' ? '#FFFFFF' : 'rgba(255,255,255,0.55)';
    ctx.fillText(t.stop, x + 26, y);
    x += 26 + ctx.measureText(t.stop).width + 44;
  });
  if (r.next) {
    y += 52;
    ctx.fillStyle = 'rgba(236,251,251,0.8)';
    ctx.font = '500 30px "Wix Madefor Text", system-ui, sans-serif';
    ctx.fillText(r.next, tx, y);
  }
  // Bright spots, up to three across.
  let sy = Math.max(ianY + ianH + 30, y + 50);
  if (r.spots.length) {
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(pad, sy - 10); ctx.lineTo(W - pad, sy - 10); ctx.stroke();
    const cw = (W - pad * 2) / 3;
    r.spots.slice(0, 3).forEach((b, i) => {
      const bx = pad + i * cw;
      let fs = 84;
      const fit = () => (ctx.font = `800 ${fs}px "Wix Madefor Display", system-ui, sans-serif`);
      fit();
      const unitFont = () => `800 ${Math.round(fs * 0.42)}px "Wix Madefor Display", system-ui, sans-serif`;
      const uw = () => { const f = ctx.font; ctx.font = unitFont(); const w = b.unit ? ctx.measureText(b.unit).width + 6 : 0; ctx.font = f; return w; };
      while (ctx.measureText(b.value).width + uw() > cw - 24 && fs > 48) { fs -= 4; fit(); }
      const vw = ctx.measureText(b.value).width;
      ctx.fillStyle = textGradient(ctx, bx, vw, c.accent);
      ctx.fillText(b.value, bx, sy + fs * 0.95);
      if (b.unit) { ctx.font = unitFont(); ctx.fillStyle = c.accent; ctx.fillText(b.unit, bx + vw + 6, sy + fs * 0.95); }
      ctx.fillStyle = '#ECFBFB';
      ctx.font = '600 28px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText(b.label, bx, sy + 84 + 40);
      if (b.window) { ctx.fillStyle = 'rgba(236,251,251,0.65)'; ctx.font = '500 24px "Space Grotesk", system-ui, sans-serif'; ctx.fillText(b.window, bx, sy + 84 + 72); }
    });
    sy += 84 + (r.spots.some((b) => b.window) ? 100 : 70);
  }
  // Callout badges, wrapping.
  if (r.badges.length) {
    ctx.font = '700 28px "Space Grotesk", system-ui, sans-serif';
    let bx = pad, by = sy + 6;
    const ph = 54;
    for (const b of r.badges) {
      const w = ctx.measureText(b.text).width + 44;
      if (bx + w > W - pad) { bx = pad; by += ph + 14; }
      if (by + ph > H - 36) break;
      ctx.fillStyle = 'rgba(2, 14, 27, 0.45)';
      roundRect(ctx, bx, by, w, ph, ph / 2); ctx.fill();
      ctx.strokeStyle = b.accent; ctx.lineWidth = 4;
      roundRect(ctx, bx, by, w, ph, ph / 2); ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(b.text, bx + 22, by + 37);
      bx += w + 12;
    }
  }
}

// White into the accent color, left to right, across the text's width.
function textGradient(ctx: CanvasRenderingContext2D, x: number, w: number, accent: string) {
  const g = ctx.createLinearGradient(x, 0, x + Math.max(w, 1), 0);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.45, accent);
  g.addColorStop(1, '#00FFFF');
  return g;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = w;
      y += lh;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, y);
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode failed'))), type, q));

export type ShareResult = { ok: boolean; message: string };

export async function downloadCard(card: HTMLCanvasElement, name: string): Promise<ShareResult> {
  const blob = await toBlob(card, 'image/jpeg', 0.92);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.jpg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // We can't detect whether the browser actually saved it; the sandbox may block it silently.
  return { ok: true, message: 'Download requested. If nothing saved, try Copy image or Open image.' };
}

export async function copyCard(card: HTMLCanvasElement): Promise<ShareResult> {
  try {
    const blob = await toBlob(card, 'image/png'); // clipboard images must be PNG
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return { ok: true, message: 'Copied. Paste it into Slack, an email, or a doc.' };
  } catch (e) {
    return { ok: false, message: `Copy failed: ${(e as Error).message}` };
  }
}

export async function openCard(card: HTMLCanvasElement): Promise<ShareResult> {
  const blob = await toBlob(card, 'image/jpeg', 0.92);
  const w = window.open(URL.createObjectURL(blob), '_blank');
  return w ? { ok: true, message: 'Opened in a new tab. Save or share it from there.' } : { ok: false, message: 'The new tab was blocked.' };
}
