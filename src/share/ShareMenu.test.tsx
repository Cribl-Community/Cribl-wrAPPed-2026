// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardContent } from './card';

const card = document.createElement('canvas');
const renderCard = vi.fn(async () => card);
const downloadCard = vi.fn(async () => {});
const copyCard = vi.fn(async () => {});
const openCard = vi.fn(async () => {});
const snapshotBackground = vi.fn<() => HTMLCanvasElement | null>(() => null);

vi.mock('./card', () => ({ renderCard, downloadCard, copyCard, openCard }));
vi.mock('../bg/snapshot', () => ({ snapshotBackground }));

const { default: ShareMenu, DOWNLOAD_HINT } = await import('./ShareMenu');

const content: CardContent = { title: 'MY 2026 IN CRIBL', archetype: 'Data Sleuth', level: 3, trail: [], brightSpots: [], badges: ['Pack Rat'] };
const ian = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

beforeEach(() => {
  for (const f of [renderCard, downloadCard, copyCard, openCard, snapshotBackground]) f.mockClear();
});
afterEach(cleanup);

function setup(withIan: SVGSVGElement | null = ian) {
  render(<ShareMenu content={content} ian={withIan} />);
  const share = screen.getByRole('button', { name: 'Share' });
  const status = screen.getByRole('status');
  return { share, status, option: (name: string) => screen.getByRole('button', { name }) };
}

describe('ShareMenu', () => {
  it('is a real button that discloses three options and focuses the first', () => {
    const { share } = setup();
    expect(share.tagName).toBe('BUTTON');
    expect(share.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: 'Download' })).toBeNull();
    fireEvent.click(share);
    expect(share.getAttribute('aria-expanded')).toBe('true');
    const group = document.getElementById(share.getAttribute('aria-controls')!)!;
    expect([...group.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Download', 'Copy image', 'Open image']);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Download' }));
  });

  it('renders the card once on open, from the background snapshot and the live Ian', () => {
    const bg = document.createElement('canvas');
    snapshotBackground.mockReturnValueOnce(bg);
    fireEvent.click(setup().share);
    expect(renderCard).toHaveBeenCalledOnce();
    expect(renderCard).toHaveBeenCalledWith(bg, content, ian);
  });

  it('keeps a polite live region mounted from the start', () => {
    const { status } = setup();
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.textContent).toBe('');
  });

  it('always shows the "Nothing downloaded?" line after Download', async () => {
    const { share, status, option } = setup();
    fireEvent.click(share);
    await act(async () => fireEvent.click(option('Download')));
    expect(downloadCard).toHaveBeenCalledWith(card);
    expect(status.textContent).toBe(DOWNLOAD_HINT);
    expect(DOWNLOAD_HINT).toBe('Nothing downloaded? Downloads can be blocked here. Try Copy image or Open image.');
  });

  it('copies, and shows a copy error inline', async () => {
    const { share, status, option } = setup();
    fireEvent.click(share);
    await act(async () => fireEvent.click(option('Copy image')));
    expect(copyCard).toHaveBeenCalledOnce();
    expect(status.textContent).toMatch(/^Copied/);
    copyCard.mockRejectedValueOnce(new Error('denied'));
    await act(async () => fireEvent.click(option('Copy image')));
    expect(status.textContent).toMatch(/Couldn't copy/);
  });

  it('opens, and shows a blocked tab inline', async () => {
    const { share, status, option } = setup();
    fireEvent.click(share);
    await act(async () => fireEvent.click(option('Open image')));
    expect(openCard).toHaveBeenCalledWith(card);
    expect(status.textContent).toMatch(/^Opened in a new tab/);
    openCard.mockRejectedValueOnce(new Error('blocked'));
    await act(async () => fireEvent.click(option('Open image')));
    expect(status.textContent).toMatch(/blocked/);
  });

  it('says so when Ian has not mounted yet', async () => {
    const { share, status, option } = setup(null);
    fireEvent.click(share);
    expect(renderCard).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(option('Download')));
    expect(downloadCard).not.toHaveBeenCalled();
    expect(status.textContent).toMatch(/isn't ready/);
  });

  it('moves between options with arrows without paging the story, and Esc closes back to Share', () => {
    const pager = vi.fn();
    window.addEventListener('keydown', pager);
    try {
      const { share, option } = setup();
      fireEvent.click(share);
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
      expect(document.activeElement).toBe(option('Copy image'));
      fireEvent.keyDown(document.activeElement!, { key: 'End' });
      expect(document.activeElement).toBe(option('Open image'));
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
      expect(document.activeElement).toBe(option('Download'));
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
      expect(document.activeElement).toBe(option('Open image'));
      expect(pager).not.toHaveBeenCalled();
      fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
      expect(share.getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(share);
      expect(pager).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('keydown', pager);
    }
  });

  it('closes on a press outside', () => {
    const { share } = setup();
    fireEvent.click(share);
    fireEvent.pointerDown(document.body);
    expect(share.getAttribute('aria-expanded')).toBe('false');
  });
});
