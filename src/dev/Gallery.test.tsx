// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COSTUME_IDS } from '../art/costume';
import { IAN_MOTION } from '../art/ianArt';
import { RUNGS } from '../rules/archetype';
import Gallery from './Gallery';

vi.mock('../art/ianArt', async (orig) => ({
  ...(await orig<typeof import('../art/ianArt')>()),
  ianArtInline: vi.fn(async () => 'data:image/webp;base64,AAAA'),
}));

afterEach(cleanup);

describe('Ian gallery', () => {
  it('shows every costume once and every drumroll silhouette', async () => {
    const { container } = render(<Gallery />);
    await act(async () => {});
    const ians = [...container.querySelectorAll('.ian:not(.ian-mono)')].map((e) => e.getAttribute('data-costume'));
    expect(ians).toEqual([...COSTUME_IDS]);
    expect(COSTUME_IDS).toHaveLength(18);
    const sils = [...container.querySelectorAll('.ian-mono')].map((e) => e.getAttribute('data-costume'));
    expect(sils).toEqual(RUNGS.map((r) => r.id));
    expect(screen.getByText('Plain Ian (cover)')).toBeTruthy();
    expect(screen.getByText('Drumroll: Pipeline Pro')).toBeTruthy();
    expect(screen.getByText('Lord of the Edge')).toBeTruthy();
    expect(screen.getByText('rise')).toBeTruthy();
    expect(screen.getAllByText(/ground/)).toHaveLength(COSTUME_IDS.filter((c) => IAN_MOTION[c].ground).length);
  });

  it('every tile is a landed slide with a sparkle color', async () => {
    const { container } = render(<Gallery />);
    await act(async () => {});
    const tiles = container.querySelectorAll('[data-slide]');
    expect(tiles).toHaveLength(23);
    tiles.forEach((t) => {
      expect(t.classList.contains('in')).toBe(true);
      expect((t as HTMLElement).style.getPropertyValue('--spark')).toMatch(/^var\(--c-[a-z]+\)$/);
    });
  });

  it('Replay landing remounts the tiles', async () => {
    const { container } = render(<Gallery />);
    await act(async () => {});
    const before = container.querySelector('[data-tile="packrat"]');
    fireEvent.click(screen.getByRole('button', { name: 'Replay landing' }));
    await act(async () => {});
    const after = container.querySelector('[data-tile="packrat"]');
    expect(after).not.toBe(before);
  });

  it('the reduced motion toggle flips data-motion', async () => {
    const { container } = render(<Gallery />);
    await act(async () => {});
    const root = container.querySelector('.gallery')!;
    expect(root.getAttribute('data-motion')).toBe('full');
    fireEvent.click(screen.getByLabelText('Reduced motion'));
    expect(root.getAttribute('data-motion')).toBe('reduced');
  });

  it('only App.tsx references the gallery, inside the DEV branch, and its CSS has no hex', () => {
    const app = readFileSync('src/App.tsx', 'utf8');
    const refs = app.split('\n').filter((l) => /gallery/i.test(l));
    expect(refs.length).toBeGreaterThan(0);
    const devBranch = app.slice(app.indexOf("import.meta.env.DEV && new URLSearchParams(location.search).has('gallery')"));
    expect(devBranch.startsWith('import.meta.env.DEV')).toBe(true);
    // Every dynamic import of the gallery sits inside a DEV-guarded `if`.
    expect(app.match(/import\('\.\/dev\/Gallery'\)/g)).toHaveLength(1);
    expect(app).not.toMatch(/^import .*dev\/Gallery/m);
    expect(readFileSync('src/dev/gallery.css', 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
