import { describe, expect, it } from 'vitest';
import { packSource } from './packs';

describe('packSource', () => {
  it('maps each outcome', () => {
    expect(packSource({ source: 'group:default' })).toBe('inherited');
    expect(packSource({ source: 'https://packs.cribl.io/x.crbl' })).toBe('dispensary');
    expect(packSource({ source: 'https://marketplace.cribl.io/x' })).toBe('dispensary');
    expect(packSource({ source: 'https://github.com/a/b' })).toBe('dispensary');
    expect(packSource({ source: 'file:x.crbl' })).toBe('file');
    expect(packSource({ source: 'file:x', author: 'Cribl, Inc.' })).toBe('preinstalled');
    expect(packSource({ source: 'file:x' })).toBe('built');
    expect(packSource({})).toBe('built');
  });
});
