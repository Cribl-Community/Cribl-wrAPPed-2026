// Derives the shipped Ian art (src/assets/ian/<costume-id>.webp) from the design team's PNGs.
// Run: node scripts/ian-art/build.mjs   (needs `cwebp`; the generated files are committed).
// Fails if a mapped original is missing, a PNG in the folder is unmapped, or the total is over 3 MB.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(root, 'inspiration', 'design-team-2026-12-16');
const OUT = join(root, 'src', 'assets', 'ian');
const MAX_TOTAL = 3 * 1024 * 1024;

/** Delivered file name (without .png) to costume id. */
const NAMES = {
  'Plain Ian': 'plain',
  'Pipeline Pro': 'pipelinepro',
  'Edge Ranger': 'edgeranger',
  'Data Sleuth': 'datasleuth',
  'Token Tamer': 'tokentamer',
  'Telemetry Titan': 'titan',
  Packrat: 'packrat',
  Inquisitor: 'inquisitor',
  'UI Nerd': 'uinerd',
  Inspector: 'inspector',
  'Lord of the Edge': 'edgelord',
  Bleating: 'bleating',
  'Speedy Searcher': 'speedy',
  'Data Conductor': 'conductor',
  'Data Hoarder': 'hoarder',
  'AI Agent': 'aiagent',
  'App Enthusiast': 'apps',
  'Bot Buddy': 'botbuddy',
};

const errors = [];
const delivered = readdirSync(SRC).filter((f) => f.toLowerCase().endsWith('.png'));
for (const f of delivered) {
  if (!(f.slice(0, -4) in NAMES)) errors.push(`unmapped original: ${f}`);
}
for (const name of Object.keys(NAMES)) {
  if (!existsSync(join(SRC, `${name}.png`))) errors.push(`missing original: ${name}.png`);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
let total = 0;
for (const [name, id] of Object.entries(NAMES)) {
  const out = join(OUT, `${id}.webp`);
  execFileSync(
    'cwebp',
    ['-quiet', '-q', '82', '-alpha_q', '100', '-sharp_yuv', '-resize', '1000', '1250', join(SRC, `${name}.png`), '-o', out],
    { stdio: 'inherit' },
  );
  const size = statSync(out).size;
  total += size;
  console.log(`${id}.webp  ${(size / 1024).toFixed(1)} KB`);
}
console.log(`${Object.keys(NAMES).length} files, total ${(total / 1024 / 1024).toFixed(2)} MB`);
if (total > MAX_TOTAL) {
  console.error('Over the 3 MB budget: lower -q in steps of 4 (not the size).');
  process.exit(1);
}
