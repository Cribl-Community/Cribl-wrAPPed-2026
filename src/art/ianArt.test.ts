// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COSTUME_IDS, ianLabel } from './costume';
import { IAN_ART, IAN_MOTION } from './ianArt';

describe('Ian art', () => {
  it('every costume has a WebP in src/assets/ian, and nothing else is there', () => {
    const files = readdirSync('src/assets/ian').filter((f) => f.endsWith('.webp')).map((f) => f.replace('.webp', '')).sort();
    expect(files).toEqual([...COSTUME_IDS].sort());
  });
  it('the shipped art stays within 3 MB', () => {
    const total = COSTUME_IDS.reduce((n, id) => n + statSync(`src/assets/ian/${id}.webp`).size, 0);
    expect(total).toBeLessThanOrEqual(3 * 1024 * 1024);
  });
  it('IAN_ART and IAN_MOTION cover every costume', () => {
    for (const id of COSTUME_IDS) { expect(IAN_ART[id], id).toBeTruthy(); expect(IAN_MOTION[id], id).toBeDefined(); }
  });
  it('the art with a painted ground is ground art, and none of it hops', () => {
    const ground = COSTUME_IDS.filter((id) => IAN_MOTION[id].ground).sort();
    expect(ground).toEqual(['apps', 'bleating', 'datasleuth', 'edgeranger', 'inspector', 'titan']);
    for (const id of ground) expect(['hop', 'dash', 'rise']).not.toContain(IAN_MOTION[id].move);
  });
  it('big moves follow the spec table', () => {
    expect(IAN_MOTION.speedy.move).toBe('dash');
    expect(IAN_MOTION.bleating.move).toBe('lunge');
    expect(IAN_MOTION.edgelord.move).toBe('rise');
    expect(IAN_MOTION.conductor.move).toBe('beat');
    expect(IAN_MOTION.botbuddy.move).toBe('pop');
    expect(IAN_MOTION.aiagent.move).toBe('pop');
    expect(IAN_MOTION.titan.move).toBe('pulse');
    expect(IAN_MOTION.packrat.move).toBe('hop');
  });
  it('plain Ian is just "Ian the goat"', () => expect(ianLabel('plain')).toBe('Ian the goat'));
  // Ian sits on the slide's own background: no image may ship with a solid box behind him.
  // Decodes with `dwebp` (libwebp, the same tool set the asset script needs); skipped where it is absent.
  const hasDwebp = (() => {
    try {
      execFileSync('dwebp', ['-version'], { stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  })();
  it.skipIf(!hasDwebp)('every image has a transparent background (all four corners clear)', () => {
    const solid = COSTUME_IDS.filter((id) => {
      const pam = execFileSync('dwebp', ['-quiet', '-pam', `src/assets/ian/${id}.webp`, '-o', '-'], { maxBuffer: 64 * 1024 * 1024 });
      const end = pam.indexOf('ENDHDR\n') + 7;
      const header = pam.subarray(0, end).toString();
      const w = Number(/WIDTH (\d+)/.exec(header)?.[1]);
      const h = Number(/HEIGHT (\d+)/.exec(header)?.[1]);
      const alpha = (x: number, y: number) => pam[end + (y * w + x) * 4 + 3];
      return [alpha(2, 2), alpha(w - 3, 2), alpha(2, h - 3), alpha(w - 3, h - 3)].some((a) => a !== 0);
    });
    expect(solid).toEqual([]);
  });
});
