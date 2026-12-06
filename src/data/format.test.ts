import { describe, expect, it } from 'vitest';
import { formatBytes, formatTokens, formatWindow, workspaceFromApiUrl } from './format';

describe('formatBytes', () => {
  it('formats decimal units', () => {
    expect(formatBytes(2_100_000_000_000)).toEqual({ value: '2.1', unit: 'TB' });
    expect(formatBytes(0)).toEqual({ value: '0.0', unit: 'B' });
    expect(formatBytes(150e9)).toEqual({ value: '150', unit: 'GB' });
  });
});

describe('formatTokens', () => {
  it('formats K and M', () => {
    expect(formatTokens(945_000)).toBe('945K');
    expect(formatTokens(1_200_000)).toBe('1.2M');
    expect(formatTokens(12)).toBe('12');
    expect(formatTokens(1_000)).toBe('1K');
    expect(formatTokens(150_000_000)).toBe('150M');
  });
});

describe('formatWindow', () => {
  it('shows only short windows', () => {
    expect(formatWindow({ days: 12 })).toBe('12 days');
    expect(formatWindow({ days: 30 })).toBeUndefined();
    expect(formatWindow()).toBeUndefined();
  });

  it('says "1 day", and under a day is still a window', () => {
    expect(formatWindow({ days: 1 })).toBe('1 day');
    expect(formatWindow({ days: 2 })).toBe('2 days');
    expect(formatWindow({ days: 0 })).toBe('24 hours');
  });
});

describe('workspaceFromApiUrl', () => {
  it('extracts the workspace name', () => {
    expect(workspaceFromApiUrl('https://main-infallible-woger-fhvvwq3.cribl.cloud/api/v1')).toBe('main');
    expect(workspaceFromApiUrl('https://localhost:9000/api/v1')).toBeUndefined();
    expect(workspaceFromApiUrl('not a url')).toBeUndefined();
  });
});
