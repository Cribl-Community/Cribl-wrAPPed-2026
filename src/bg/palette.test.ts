import { describe, expect, it } from 'vitest';
import type { SlideSpec } from '../story/model';
import type { Callout } from '../rules/callouts';
import { CALLOUT_ROTATION, slidePalette } from './palette';

const callout = (id: Callout['id']): SlideSpec => ({ id: `callout-${id}`, callout: { id, name: id, line: '' } });

describe('slidePalette', () => {
  it('maps stat and fixed slides to the prototype palettes', () => {
    const slides: SlideSpec[] = [
      { id: 'cover' }, { id: 'ingested' }, { id: 'reduced' }, { id: 'top' }, { id: 'hoofprint' }, { id: 'built' },
      { id: 'search' }, { id: 'ai' }, { id: 'products' }, { id: 'explore', items: [] }, { id: 'drumroll' }, { id: 'recap' },
    ];
    expect(slides.map((_, i) => slidePalette(slides, i))).toEqual([
      'teal', 'teal', 'violet', 'kumquat', 'cyan', 'lime', 'violet', 'lime', 'teal', 'kumquat', 'violet', 'teal',
    ]);
  });

  it('rotates callouts by their order among callouts', () => {
    const slides: SlideSpec[] = [{ id: 'cover' }, callout('packrat'), callout('inquisitor'), callout('uinerd'), callout('inspector'), callout('edgelord'), callout('bleating')];
    expect(slides.slice(1).map((_, i) => slidePalette(slides, i + 1))).toEqual([...CALLOUT_ROTATION, CALLOUT_ROTATION[0]]);
  });

  it('a slide’s own palette wins', () => {
    expect(slidePalette([{ id: 'recap', palette: 'kumquat' }], 0)).toBe('kumquat');
  });

  it('falls back to teal past the end', () => {
    expect(slidePalette([], 3)).toBe('teal');
  });
});
