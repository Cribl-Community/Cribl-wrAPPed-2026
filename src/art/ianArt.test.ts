// @vitest-environment node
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
    expect(ground).toEqual(['apps', 'bleating', 'datasleuth', 'inspector', 'titan']);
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
});
