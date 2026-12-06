import { describe, expect, it } from 'vitest';
import { fail, ok } from './types';
import { parseAiUse, parseApps, parseDetect, parseLakehouseSearched, parseSearches } from './logs';
import { aiConversations, searchesByPeople } from './queries';
import { fixtureText } from '../../test/helpers/fixtures';

type Row = Record<string, unknown>;
const W = { days: 30 };
const rowsOf = (name: string): Row[] =>
  fixtureText(name).trim().split('\n').slice(1).map((l) => JSON.parse(l) as Row);

describe('searches', () => {
  it('excludes apps and scheduled types', () => {
    expect(searchesByPeople()).toContain('t=="standard"');
    expect(searchesByPeople()).toContain('isempty(app)');
    expect(parseSearches(rowsOf('lake-searches.ndjson'), W)).toEqual(ok(2, W));
  });
  it('treats zero rows as a real 0', () => {
    expect(parseSearches([], W)).toEqual(ok(0, W));
  });
  it('fails on a missing or non-finite n', () => {
    expect(parseSearches([{}], W).ok).toBe(false);
    expect(parseSearches([{ n: 'x' }], W).ok).toBe(false);
    expect(parseSearches([{ n: null }], W).ok).toBe(false);
  });
});

describe('apps', () => {
  it('excludes this app and dev builds', () => {
    const ids = ['cribl_2026_wrapped', '__dev__cribl_2026_wrapped', '__dev__other', '__cribl_security', 'ai-observability', '', 'ai-observability'];
    expect(parseApps(ids.map((appId) => ({ appId, n: 1 })), W))
      .toEqual(ok(['__cribl_security', 'ai-observability'], W));
  });
  it('parses the fixture without this app', () => {
    const r = parseApps(rowsOf('lake-apps.ndjson'), W);
    expect(r.ok && r.value).toContain('ai-observability');
    expect(r.ok && r.value).not.toContain('cribl_2026_wrapped');
  });
  it('fails when appId is missing', () => {
    expect(parseApps([{ n: 1 }], W).ok).toBe(false);
  });
});

describe('AI use', () => {
  const by = (rows: Row[]) => ok(rows, W);
  it('counts a conversation once across assistants', () => {
    const r = parseAiUse(
      by([
        { channel: 'agent:a', requests: 3, conversations: 2, tokens: 10 },
        { channel: 'agent:b', requests: 4, conversations: 2, tokens: 20 },
      ]),
      ok([{ conversations: 3 }], W),
      W,
    );
    expect(r.ok && r.value.conversations).toBe(3);
  });
  it('fails when the global dcount fails', () => {
    const r = parseAiUse(by([{ channel: 'agent:a', requests: 1, conversations: 1, tokens: 1 }]), fail('timeout'), W);
    expect(r).toEqual(fail('timeout'));
    expect(parseAiUse(fail('403'), ok([{ conversations: 1 }], W), W)).toEqual(fail('403'));
  });
  it('sums totals and names assistants', () => {
    const r = parseAiUse(
      by([
        { channel: 'agent:copilot_editor', requests: 13, conversations: 1, tokens: 100 },
        { channel: 'agent:kql-agent', requests: 2, conversations: 1, tokens: 50 },
        { channel: 'agent:assistant_1', requests: 1, conversations: 1, tokens: 5 },
      ]),
      ok([{ conversations: 2 }], W),
      W,
    );
    expect(r).toEqual(ok({
      conversations: 2, requests: 16, tokens: 155,
      assistants: ['AI chat', 'Search query helper', 'assistant_1'],
    }, W));
  });
  it('parses the fixtures', () => {
    expect(aiConversations()).toContain('dcount');
    const r = parseAiUse(by(rowsOf('lake-ai-assistant.ndjson')), ok(rowsOf('lake-ai-conversations.ndjson'), W), W);
    expect(r.ok && r.value.conversations).toBe(2);
    expect(r.ok && r.value.assistants).toContain('Schema recommender');
  });
  it('adds 0 tokens for a null or absent tokens column', () => {
    const r = parseAiUse(
      by([{ channel: 'agent:a', requests: 1, conversations: 1 }, { channel: 'agent:b', requests: 2, conversations: 1, tokens: null }, { channel: 'agent:c', requests: 1, conversations: 1, tokens: 7 }]),
      ok([{ conversations: 2 }], W), W);
    expect(r.ok && r.value.tokens).toBe(7);
    expect(r.ok && r.value.requests).toBe(4);
  });
  it('treats zero rows as no use, and fails on a missing column', () => {
    expect(parseAiUse(by([]), ok([], W), W)).toEqual(ok({ conversations: 0, requests: 0, tokens: 0, assistants: [] }, W));
    expect(parseAiUse(by([{ channel: 'agent:a', requests: 1, conversations: 1, tokens: 'x' }]), ok([{ conversations: 1 }], W), W).ok).toBe(false);
    expect(parseAiUse(by([{ channel: 'agent:a', conversations: 1, tokens: 1 }]), ok([{ conversations: 1 }], W), W).ok).toBe(false);
    expect(parseAiUse(by([]), ok([{}], W), W).ok).toBe(false);
  });
});

describe('detect', () => {
  const rows = (...message: string[]) => ok(message.map((m) => ({ message: m, n: 1 })));
  it('is off when Detect is not enabled', () => {
    expect(parseDetect(ok(rowsOf('lake-detect.ndjson')), ok(true))).toEqual(ok(false));
    expect(parseDetect(rows('compile: skipped, Cribl Detect is not enabled'), ok(true))).toEqual(ok(false));
  });
  it('is on from run messages', () => {
    expect(parseDetect(rows('detection alerts: run 3'), ok(false))).toEqual(ok(true));
    expect(parseDetect(rows('detection alerts: pass'), ok(false))).toEqual(ok(true));
    expect(parseDetect(rows('signal notifications: run complete'), ok(false))).toEqual(ok(true));
  });
  it('falls back to sec_ocsf when inconclusive or failed', () => {
    expect(parseDetect(rows('something else'), ok(true))).toEqual(ok(true));
    expect(parseDetect(fail('403'), ok(true))).toEqual(ok(true));
  });
  it('is unknown otherwise', () => {
    expect(parseDetect(rows('something else'), ok(false))).toEqual(fail('unknown'));
    expect(parseDetect(fail('403'), fail('403'))).toEqual(fail('unknown'));
    expect(parseDetect(ok([]), ok(false))).toEqual(fail('unknown'));
  });
});

describe('lakehouse searched', () => {
  it('returns the original ids', () => {
    expect(parseLakehouseSearched([{ d0: 1, d1: 0 }], ['a-b', 'main'], W)).toEqual(ok(['a-b'], W));
  });
  it('parses the all-zero fixture', () => {
    expect(parseLakehouseSearched(rowsOf('lake-lakehouse.ndjson'), ['x', 'y', 'z'], W)).toEqual(ok([], W));
  });
  it('is ok([]) with no window and no rows needed when there are no datasets', () => {
    expect(parseLakehouseSearched([], [], W)).toEqual({ ok: true, value: [] });
  });
  it('handles zero rows and a missing column', () => {
    expect(parseLakehouseSearched([], ['a'], W)).toEqual(ok([], W));
    expect(parseLakehouseSearched([{ d0: 1 }], ['a', 'b'], W).ok).toBe(false);
  });
});
