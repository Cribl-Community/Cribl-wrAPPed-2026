// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import Loading from './Loading';
import { LOAD_STEPS, WAITING_NOTE } from './loadingCopy';

afterEach(cleanup);

describe('Loading', () => {
  it('shows the checklist when this visit is computing', () => {
    render(<Loading slow={false} details={{}} />);
    expect(screen.getByText(LOAD_STEPS[0].label)).toBeTruthy();
    expect(screen.queryByText(WAITING_NOTE)).toBeNull();
  });

  it('shows the waiting note and hides the checklist while another visit refreshes', () => {
    render(<Loading slow={false} waiting details={{}} />);
    expect(screen.getByText(WAITING_NOTE)).toBeTruthy();
    expect(screen.queryByText(LOAD_STEPS[0].label)).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain(WAITING_NOTE);
  });
});
