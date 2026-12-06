// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import type { MockKind } from './data/dev/mockStats';

/** The mocks that reach the full story (`failed` shows the not-enough screen instead). */
const KINDS: MockKind[] = ['full', 'sparse', 'titan', 'fresh', 'nudges'];

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  history.replaceState(null, '', '/');
});

/** Renders the whole story from a mock, with every slide built (`.in`), as a reader would meet it. */
async function story(kind: MockKind): Promise<HTMLElement> {
  vi.stubEnv('DEV', true);
  history.replaceState(null, '', `/?mock=${kind}`);
  const { container } = render(<App />);
  await waitFor(() => {
    expect(container.querySelector('[data-slide="recap"]')).not.toBeNull();
  });
  for (const s of container.querySelectorAll('[data-slide]')) s.classList.add('in');
  return container;
}

describe('a11y', () => {
  it.each(KINDS)('no axe violations on every slide (mock %s)', async (kind) => {
    const container = await story(kind);
    expect(screen.getAllByRole('region').length).toBeGreaterThan(3);
    // jsdom has no layout or paint, so color contrast is checked by hand (release checklist).
    const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    const found = result.violations.map((v) => ({
      id: v.id,
      help: v.help,
      nodes: v.nodes.map((n) => n.html.slice(0, 160)),
    }));
    expect(found).toEqual([]);
  });

  it('no axe violations with the share options open', async () => {
    const container = await story('full');
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(screen.getByRole('group', { name: 'Share image' }).hidden).toBe(false);
    const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});
