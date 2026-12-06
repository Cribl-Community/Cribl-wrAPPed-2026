// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import type { MockKind } from './data/dev/mockStats';
import StoryError from './story/StoryError';

/** The mocks that reach the full story (`failed` shows the not-enough screen instead). */
const KINDS: MockKind[] = ['full', 'sparse', 'titan', 'fresh', 'nudges'];

/** jsdom has no layout or paint, so color contrast is checked by hand (release checklist). */
const OPTIONS: axe.RunOptions = { rules: { 'color-contrast': { enabled: false } } };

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

const sections = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('[data-slide]')];

/** Makes slide `i` the active one, as a reader paging there would (its dot runs go()). */
function activate(i: number, n: number): void {
  act(() => {
    fireEvent.click(screen.getByRole('button', { name: `Go to slide ${i + 1} of ${n}` }));
  });
}

/** Axe violations, short enough to read in a failed assertion. */
async function violations(context: axe.ElementContext) {
  const result = await axe.run(context, OPTIONS);
  return result.violations.map((v) => ({ id: v.id, help: v.help, nodes: v.nodes.map((n) => n.html.slice(0, 160)) }));
}

describe('a11y', () => {
  // Off-screen slides are inert (hidden from assistive tech), so each slide is checked while it is
  // the active one, plus the whole page (controls included) once.
  it.each(KINDS)('no axe violations on every slide (mock %s)', async (kind) => {
    const container = await story(kind);
    const all = sections(container);
    expect(all.length).toBeGreaterThan(3);
    expect(await violations(container)).toEqual([]);
    for (const [i, el] of all.entries()) {
      activate(i, all.length);
      expect(el.hasAttribute('inert'), el.dataset.slide).toBe(false);
      expect(all.filter((x) => !x.hasAttribute('inert'))).toEqual([el]);
      expect({ slide: el.dataset.slide, found: await violations(el) }).toEqual({ slide: el.dataset.slide, found: [] });
    }
  });

  it('no axe violations on the story-error screen', async () => {
    const { container } = render(<StoryError />);
    expect(await violations(container)).toEqual([]);
  });

  it('no axe violations with the share options open', async () => {
    const container = await story('full');
    const all = sections(container);
    activate(all.length - 1, all.length);
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(screen.getByRole('group', { name: 'Share image' }).hidden).toBe(false);
    expect(await violations(container)).toEqual([]);
  });
});
