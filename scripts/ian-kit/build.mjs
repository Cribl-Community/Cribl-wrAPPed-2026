// Builds the Ian design starter kit: every costume, split into the layers the rig animates, as
// editable SVG and 1200×1500 transparent PNG, plus guides, a contact sheet and a live preview.
// Run: node scripts/ian-kit/build.mjs   (output: design/ian-starter-kit/)
import { createServer } from 'vite';
import { JSDOM } from 'jsdom';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { execFile } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, readFileSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { inflateSync } from 'node:zlib';

const run = promisify(execFile);

/** Center of a PNG's opaque pixels (alpha > 8), in rig units. Reads 8-bit RGBA, non-interlaced. */
function alphaCenter(file) {
  const buf = readFileSync(file);
  let w = 0, h = 0, type = 0;
  const idat = [];
  for (let o = 8; o < buf.length;) {
    const len = buf.readUInt32BE(o), kind = buf.toString('ascii', o + 4, o + 8), data = buf.subarray(o + 8, o + 8 + len);
    if (kind === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); type = data[9]; if (data[8] !== 8 || data[12]) throw new Error(`${file}: unsupported PNG`); }
    if (kind === 'IDAT') idat.push(data);
    o += 12 + len;
  }
  const bpp = type === 6 ? 4 : type === 2 ? 3 : 0;
  if (bpp !== 4) throw new Error(`${file}: expected RGBA`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp, px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[y * stride + x - bpp] : 0, b = y ? px[(y - 1) * stride + x] : 0, c = x >= bpp && y ? px[(y - 1) * stride + x - bpp] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
      px[y * stride + x] = (src[x] + pred) & 255;
    }
  }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (px[y * stride + x * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return [200, 250];
  const s = 400 / w;
  return [+(((x0 + x1 + 1) / 2) * s).toFixed(1), +(((y0 + y1 + 1) / 2) * s).toFixed(1)];
}
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'design/ian-starter-kit');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const W = 1200, H = 1500; // 3× the rig's 400 × 500 view box
const FONT = join(ROOT, 'node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2');

// ---- Token colors (src/styles/tokens.css), resolved to plain values for the export.
const css = readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8');
const tok = (n) => {
  const m = new RegExp(`--${n}:\\s*([^;]+);`).exec(css);
  if (!m) throw new Error(`token --${n} not found`);
  return m[1].trim();
};
const hex = (n) => {
  const v = tok(n);
  if (v.startsWith('var(')) return hex(/var\(--([\w-]+)\)/.exec(v)[1]);
  return v;
};
const mix = (a, b, pa) => { // color-mix(in srgb, a pa%, b)
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((c, i) => Math.round(c * pa + y[i] * (1 - pa)).toString(16).padStart(2, '0')).join('').toUpperCase();
};
const PAINT = {
  fur: hex('ian-fur'), shade: hex('ian-shade'), line: hex('ian-line'), horn: hex('ian-horn'),
  horndark: hex('ian-horn-dark'), teal: hex('ian-horn'), muzzle: hex('ian-muzzle'), blush: hex('c-kumquat'),
  glass: mix(hex('c-violet-soft'), hex('ian-fur'), 0.7),
  kumquat: hex('c-kumquat'), lime: hex('c-lime'), violet: hex('c-violet'), violetsoft: hex('c-violet-soft'), cyan: hex('c-cyan'),
};

// ---- Render every costume with the real component.
const vite = await createServer({ root: ROOT, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { default: Ian } = await vite.ssrLoadModule('/src/art/Ian.tsx');
const { COSTUMES, CALLOUT_NAMES } = await vite.ssrLoadModule('/src/art/costumes/index.ts');
const { RUNGS } = await vite.ssrLoadModule('/src/rules/archetype.ts');
await vite.close();

const NS = 'http://www.w3.org/2000/svg';
const doc = new JSDOM('<!doctype html><body></body>').window.document;

/** Class-based paint → presentation attributes, so the SVG stands alone (Figma, Illustrator, Chrome). */
function inlinePaint(root) {
  for (const el of [root, ...root.querySelectorAll('*')]) {
    const cls = (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
    for (const c of cls) {
      let m;
      if ((m = /^ian-c-(\w+)$/.exec(c))) el.setAttribute('fill', PAINT[m[1]]);
      else if ((m = /^ian-s-(\w+)$/.exec(c))) el.setAttribute('stroke', PAINT[m[1]]);
      else if (c === 'ian-ln') {
        el.setAttribute('stroke', PAINT.line);
        el.setAttribute('stroke-linejoin', 'round');
        el.setAttribute('stroke-linecap', 'round');
      } else if (c === 'ian-glyph') {
        el.setAttribute('font-family', 'Space Grotesk, sans-serif');
        el.setAttribute('font-weight', '700');
        el.setAttribute('paint-order', 'stroke');
      }
    }
    el.removeAttribute('aria-hidden');
  }
}

/** A standalone layer SVG from cloned nodes, with every def the costume declares. */
function layerSvg(nodes, defs) {
  const svg = doc.createElementNS(NS, 'svg');
  svg.setAttribute('xmlns', NS);
  svg.setAttribute('viewBox', '0 0 400 500');
  svg.setAttribute('width', String(W));
  svg.setAttribute('height', String(H));
  if (defs.length) {
    const d = doc.createElementNS(NS, 'defs');
    defs.forEach((n) => d.appendChild(n.cloneNode(true)));
    svg.appendChild(d);
  }
  nodes.forEach((n) => svg.appendChild(n.cloneNode(true)));
  for (const el of svg.querySelectorAll('[class]')) el.removeAttribute('class');
  for (const el of svg.querySelectorAll('[style]')) {
    // Keep font size; drop CSS custom properties (the float delay lives in the manifest).
    const fs = /font-size:\s*([\d.]+)/.exec(el.getAttribute('style'));
    el.removeAttribute('style');
    if (fs) el.setAttribute('font-size', fs[1]);
  }
  return svg.outerHTML;
}

const NAMES = { plain: 'Plain Ian (cover, drumroll silhouette)' };
RUNGS.forEach((r) => (NAMES[r.id] = `${r.name} (archetype)`));
Object.entries(CALLOUT_NAMES).forEach(([id, n]) => (NAMES[id] = `${n} (callout)`));

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const manifest = {};
const svgJobs = []; // [svgPath, pngPath]

for (const id of Object.keys(COSTUMES)) {
  const host = doc.createElement('div');
  host.innerHTML = renderToStaticMarkup(createElement(Ian, { costume: id, label: id }));
  const svg = host.querySelector('svg');
  inlinePaint(svg);

  // Hoist defs (clip paths, gradients) so a layer never loses one its parts point at.
  const defs = [...svg.querySelectorAll('clipPath, linearGradient, radialGradient, mask, pattern, filter')];
  defs.forEach((d) => d.remove());

  const floats = [...svg.querySelector('.ian-floaters').children];
  const bob = svg.querySelector('.ian-bob');
  const kids = [...bob.children];
  const bodyAt = kids.findIndex((k) => k.tagName === 'path' && (k.getAttribute('d') ?? '').startsWith('M108 500'));
  const eyesAt = kids.findIndex((k) => k.classList.contains('ian-eyes'));
  const armAt = kids.findIndex((k) => k.classList.contains('ian-arm'));
  if (bodyAt < 0 || eyesAt < 0 || armAt < 0) throw new Error(`${id}: rig structure changed`);

  // Back to front, the rig's own order: floaters sit behind Ian.
  const layers = [
    ...floats.map((f, i) => ({
      name: `float-${i + 1}`,
      nodes: [f],
      delayMs: Number(/--d:\s*(\d+)ms/.exec(f.getAttribute('style') ?? '')?.[1] ?? 0),
    })),
    { name: 'back', nodes: kids.slice(0, bodyAt) },
    { name: 'body', nodes: kids.slice(bodyAt, eyesAt) },
    { name: 'eyes', nodes: [kids[eyesAt]] },
    { name: 'head', nodes: kids.slice(eyesAt + 1, armAt) },
    { name: 'arm', nodes: [kids[armAt]] },
  ].filter((l) => l.nodes.length);

  const dir = join(OUT, 'costumes', id);
  mkdirSync(join(dir, 'svg'), { recursive: true });
  for (const l of layers) {
    const file = join(dir, 'svg', `${l.name}.svg`);
    writeFileSync(file, layerSvg(l.nodes, defs));
    svgJobs.push([file, join(dir, `${l.name}.png`)]);
  }
  const all = layers.flatMap((l) => l.nodes);
  const ref = join(dir, 'svg', '_reference.svg');
  writeFileSync(ref, layerSvg(all, defs));
  svgJobs.push([ref, join(dir, '_reference.png')]);

  manifest[id] = {
    name: NAMES[id],
    layers: layers.map((l) => l.name),
    floatDelaysMs: Object.fromEntries(layers.filter((l) => 'delayMs' in l).map((l) => [l.name, l.delayMs])),
  };
}

// ---- Guides: the frame, the arm pivot and the hoof over a faint plain Ian.
const plainRef = readFileSync(join(OUT, 'costumes/plain/svg/_reference.svg'), 'utf8')
  .replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const cross = (x, y, c, lines, dx, dy = 4) => `
  <circle cx="${x}" cy="${y}" r="7" fill="none" stroke="${c}" stroke-width="2"/>
  <path d="M${x - 14} ${y} H${x + 14} M${x} ${y - 14} V${y + 14}" stroke="${c}" stroke-width="2"/>
  ${lines.map((t, i) => `<text x="${x + dx}" y="${y + dy + i * 13}" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="${c}" text-anchor="${dx < 0 ? 'end' : 'start'}">${t}</text>`).join('')}`;
const guides = `<svg xmlns="${NS}" viewBox="0 0 400 500" width="${W}" height="${H}">
  <g opacity="0.25">${plainRef}</g>
  <rect x="0.5" y="0.5" width="399" height="499" fill="none" stroke="#FF00AA" stroke-width="1" stroke-dasharray="6 4"/>
  <text x="6" y="16" font-family="Helvetica, Arial, sans-serif" font-size="10" fill="#FF00AA">400 × 500 frame (export 1200 × 1500 px). Keep every part inside it.</text>
  ${cross(274, 382, '#FF00AA', ['ARM PIVOT (274, 382)', 'the arm layer rotates here'], -18, -2)}
  ${cross(334, 262, '#0088FF', ['HOOF (334, 262)', 'held props go here'], -22, -24)}
  <text x="6" y="492" font-family="Helvetica, Arial, sans-serif" font-size="10" fill="#FF00AA">The bust bobs as one piece; bottom edge stays at y = 500.</text>
</svg>`;
mkdirSync(join(OUT, 'template'), { recursive: true });
writeFileSync(join(OUT, 'template/guides.svg'), guides);
svgJobs.push([join(OUT, 'template/guides.svg'), join(OUT, 'template/guides.png')]);

// ---- Rasterize with headless Chrome: each SVG inline in a page with the accent font loaded.
const tmp = join(OUT, '.tmp');
mkdirSync(tmp, { recursive: true });
const fontFace = `@font-face{font-family:'Space Grotesk';font-weight:700;src:url('file://${FONT}') format('woff2')}`;
async function shoot(html, png, w, h) {
  const page = join(tmp, `${Math.random().toString(36).slice(2)}.html`);
  writeFileSync(page, `<!doctype html><style>${fontFace}html,body{margin:0;background:transparent;overflow:hidden}svg{display:block}</style>${html}`);
  await run(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    '--default-background-color=00000000', `--window-size=${w},${h}`, `--screenshot=${png}`,
    '--virtual-time-budget=1500', `file://${page}`,
  ]);
}
const POOL = 6;
for (let i = 0; i < svgJobs.length; i += POOL) {
  await Promise.all(svgJobs.slice(i, i + POOL).map(([s, p]) => shoot(readFileSync(s, 'utf8'), p, W, H)));
}

// ---- Contact sheet: every costume's reference, labelled, on the app's dark ground.
const ids = Object.keys(manifest);
const cols = 6, cw = 300, ch = 420;
const cells = ids.map((id, i) => {
  const inner = readFileSync(join(OUT, 'costumes', id, 'svg/_reference.svg'), 'utf8')
    .replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
  return `<svg x="${x + 25}" y="${y + 20}" width="250" height="312" viewBox="0 0 400 500">${inner}</svg>
  <text x="${x + cw / 2}" y="${y + 360}" text-anchor="middle" font-family="Helvetica, Arial" font-size="17" font-weight="700" fill="#F7FBFB">${manifest[id].name.replace(/ \(.*/, '')}</text>
  <text x="${x + cw / 2}" y="${y + 384}" text-anchor="middle" font-family="Helvetica, Arial" font-size="13" fill="#9FB3BA">${id}</text>`;
}).join('\n');
const sheetW = cols * cw, sheetH = Math.ceil(ids.length / cols) * ch;
await shoot(`<svg xmlns="${NS}" width="${sheetW}" height="${sheetH}"><rect width="100%" height="100%" fill="#0B1418"/>${cells}</svg>`, join(OUT, 'contact-sheet.png'), sheetW, sheetH);
rmSync(tmp, { recursive: true, force: true });

// ---- Pivots: the blink and the floater tilt turn around each part's own center (the app's
// `transform-box: fill-box`). A full-canvas PNG's box is the whole canvas, so record each part's
// center, in 400 × 500 units, from the PNG's opaque pixels.
for (const id of ids) {
  manifest[id].pivots = {};
  for (const l of manifest[id].layers.filter((x) => x === 'eyes' || x.startsWith('float-'))) {
    manifest[id].pivots[l] = alphaCenter(join(OUT, 'costumes', id, `${l}.png`));
  }
}

// ---- Manifest and the live preview (stacks the PNGs with the app's real loop timings).
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
const preview = readFileSync(join(ROOT, 'scripts/ian-kit/preview.html'), 'utf8')
  .replace('/*MANIFEST*/{}', JSON.stringify(manifest));
writeFileSync(join(OUT, 'preview.html'), preview);
copyFileSync(join(ROOT, 'scripts/ian-kit/README.md'), join(OUT, 'README.md'));

const pngs = svgJobs.filter(([, p]) => existsSync(p)).length;
console.log(`${ids.length} costumes, ${pngs}/${svgJobs.length} PNGs → ${OUT}`);
