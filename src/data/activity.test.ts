import { describe, expect, it } from 'vitest';
import { aiSourcesFrom, classifyActivity, mergeActivity, topFromMetrics } from './activity';
import { fixture, fixtureText } from '../../test/helpers/fixtures';

type Cfg = Map<string, { disabled: boolean }>;
const cfgOf = (entries: Record<string, boolean>): Cfg =>
  new Map(Object.entries(entries).map(([k, disabled]) => [k, { disabled }]));
const W = { days: 30 };
const lakeRows = (name: string): Record<string, unknown>[] =>
  fixtureText(name).trim().split('\n').slice(1).map((l) => JSON.parse(l) as Record<string, unknown>);

describe('activity rules', () => {
  it('counts only with data and still enabled', () => {
    const rows = [
      { input: 'file:a', worker_group: 'g', bytes: 10 },
      { input: 'file:b', worker_group: 'g', bytes: 10 },
      { input: 'file:c', worker_group: 'g', bytes: 0 },
    ];
    const r = classifyActivity('input', rows, cfgOf({ 'g|file:a': false, 'g|file:b': true, 'g|file:c': false }), W);
    expect(r.active).toEqual({ ok: true, value: 1, window: W });
    expect(r.counted).toEqual(['file:a']);
  });

  it('devnull and datagen never count', () => {
    const i = classifyActivity('input', [{ input: 'datagen:x', worker_group: 'g', bytes: 5 }], cfgOf({ 'g|datagen:x': false }), W);
    expect(i.active).toMatchObject({ ok: true, value: 0 });
    const o = classifyActivity('output', [{ output: 'devnull:devnull', worker_group: 'g', bytes: 5 }], cfgOf({ 'g|devnull:devnull': false }), W);
    expect(o.active).toMatchObject({ ok: true, value: 0 });
  });

  it('syslog :tcp/:udp merge into their source', () => {
    const rows = [
      { input: 'syslog:s:tcp', worker_group: 'g', bytes: 3 },
      { input: 'syslog:s:udp', worker_group: 'g', bytes: 4 },
      { input: 'syslog:s', worker_group: 'g', bytes: 5 },
    ];
    expect(mergeActivity(rows, 'input')).toEqual([{ name: 'syslog:s', group: 'g', bytes: 12 }]);
    const r = classifyActivity('input', rows, cfgOf({ 'g|syslog:s': false }), W);
    expect(r.active).toMatchObject({ value: 1 });
  });

  it('collector runs, rows with no group and deleted items do not count', () => {
    const rows = [
      { input: 'collection:c', worker_group: 'g', bytes: 5 },
      { input: 'file:nogroup', bytes: 5 },
      { input: 'file:deleted', worker_group: 'g', bytes: 5 },
    ];
    const r = classifyActivity('input', rows, cfgOf({ 'g|collection:c': false, 'g|file:nogroup': false }), W);
    expect(r.active).toMatchObject({ ok: true, value: 0 });
  });

  it('config unknown makes active unknown', () => {
    const r = classifyActivity('input', [{ input: 'file:a', worker_group: 'g', bytes: 1 }], undefined, W);
    expect(r.active.ok).toBe(false);
    expect(r.top).toBeUndefined();
    expect(r.counted).toBeUndefined();
  });

  it('top 5 sorted by bytes, counted only', () => {
    const rows = Array.from({ length: 7 }, (_, n) => ({ input: `file:i${n}`, worker_group: 'g', bytes: (n + 1) * 10 }));
    rows.push({ input: 'file:big', worker_group: 'g', bytes: 9999 });
    const cfg = cfgOf(Object.fromEntries(rows.slice(0, 7).map((r) => [`g|${r.input}`, false])));
    const r = classifyActivity('input', rows, cfg, W);
    expect(r.top?.map((t) => t.id)).toEqual(['file:i6', 'file:i5', 'file:i4', 'file:i3', 'file:i2']);
  });

  it('works on the live input fixture', () => {
    const cfg = cfgOf({ 'group_9|file:input_32': false, 'group_8|file:input_30': false, 'default|datagen:input_17': false });
    const r = classifyActivity('input', lakeRows('lake-activity-input.ndjson'), cfg, W);
    expect(r.counted?.sort()).toEqual(['file:input_30', 'file:input_32']);
  });

  it('AI sources by type', () => {
    expect(aiSourcesFrom(['openai:x', 'file:y', 'bedrock_s3:z', 'openai:w', 'openai:x']))
      .toEqual(['openai:x', 'bedrock_s3:z', 'openai:w']);
  });

  it('mergeActivity reads output rows with kind output', () => {
    expect(mergeActivity([{ output: 'cribl_http:o', worker_group: 'g', bytes: 2 }], 'output'))
      .toEqual([{ name: 'cribl_http:o', group: 'g', bytes: 2 }]);
  });
});

describe('topFromMetrics', () => {
  it('drops devnull and disabled items, sums per name', () => {
    const cfg = cfgOf({
      'default|file:input_30': false, 'default|file:input_31': true,
      'default|datagen:input_17': false, 'default|cribl_http:pack_6.input_28': false,
    });
    const top = topFromMetrics('input', fixture('metrics-query-top'), cfg) ?? [];
    const ids = top.map((t) => t.id);
    expect(ids).toContain('file:input_30');
    expect(ids).toContain('cribl_http:pack_6.input_28');
    expect(ids).not.toContain('file:input_31');
    expect(ids).not.toContain('datagen:input_17');
    expect(top.length).toBeLessThanOrEqual(5);
  });

  it('matches any group, drops devnull outputs, undefined without cfg', () => {
    const cfg = cfgOf({ 'x|cribl_http:output_12': false, 'default|devnull:devnull': false });
    const top = topFromMetrics('output', fixture('metrics-query-top-output'), cfg) ?? [];
    expect(top.map((t) => t.id)).toEqual(['cribl_http:output_12']);
    expect(topFromMetrics('output', fixture('metrics-query-top-output'), undefined)).toBeUndefined();
  });
});
