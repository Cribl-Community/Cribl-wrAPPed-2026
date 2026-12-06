import { describe, expect, it } from 'vitest';
import * as queries from './queries';

/** Pulls the verbatim-string patterns out of the KQL and undoes the "" doubling. */
const patterns = (kql: string): string[] =>
  [...kql.matchAll(/@"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"'));

const matcher = (id: string) => new RegExp(patterns(queries.lakehouseSearched([id]))[0]);

describe('queries', () => {
  it('activity is the prototype query', () => {
    expect(queries.activity('input')).toBe(
      'dataset="cribl_metrics" | where metric=="total.in_bytes" and value > 0 and isnotnull(input) | summarize bytes=sum(value), lastSeen=max(_time) by input, worker_group',
    );
    expect(queries.activity('output')).toBe(
      'dataset="cribl_metrics" | where metric=="total.out_bytes" and value > 0 and isnotnull(output) | summarize bytes=sum(value), lastSeen=max(_time) by output, worker_group',
    );
  });

  it('searchesByPeople counts standard and dashboard searches by people', () => {
    expect(queries.searchesByPeople()).toBe(
      'dataset="cribl_logs" channel=="SearchAuditLogger" message=="search finished" | extend app=tostring(stats.appId), t=tostring(stats.type) | where isempty(app) and (t=="standard" or t=="dashboard") | summarize n=count()',
    );
  });

  it('prototype strings', () => {
    expect(queries.appsOpened()).toBe('dataset="cribl_logs" channel=="plugins" message=="Serving app" | summarize n=count() by appId');
    expect(queries.aiByAssistant()).toBe(
      'dataset="cribl_logs" cid=="service:ai" message=="Agent usage" | summarize requests=count(), conversations=dcount(sessionId), tokens=sum(toint(usage.total_tokens)) by channel',
    );
    expect(queries.aiConversations()).toBe('dataset="cribl_logs" cid=="service:ai" message=="Agent usage" | summarize conversations=dcount(sessionId)');
    expect(queries.detect()).toBe('dataset="cribl_logs" channel=="app-backend" cid=="app:__cribl_security" | summarize n=count() by message');
  });

  it('coverage', () => {
    expect(queries.coverage('cribl_logs')).toBe('dataset="cribl_logs" | summarize earliest=min(_time)');
    expect(queries.coverage('cribl_metrics')).toBe('dataset="cribl_metrics" | summarize earliest=min(_time)');
  });
});

describe('queries.lakehouseSearched', () => {
  it('one countif per dataset over people searches', () => {
    const kql = queries.lakehouseSearched(['a', 'b']);
    expect(kql.startsWith('dataset="cribl_logs" channel=="SearchAuditLogger" message=="search finished" | extend q=tostring(stats.query), app=tostring(stats.appId) | where isempty(app) | summarize ')).toBe(true);
    expect(kql).toContain('d0=countif(q matches regex @"');
    expect(kql).toContain(', d1=countif(q matches regex @"');
    expect(patterns(kql)).toHaveLength(2);
  });

  it('keeps ids intact', () => {
    const kql = queries.lakehouseSearched(['a-b']);
    expect(kql).toContain('a\\-b');
    expect(kql).not.toContain('ab');
    expect(patterns(kql)[0]).toBe('dataset[^|]*(^|[^A-Za-z0-9_-])a\\-b($|[^A-Za-z0-9_-])');
  });

  it('whole-name matching', () => {
    const main = matcher('main');
    expect(main.test('dataset="main"')).toBe(true);
    expect(main.test('dataset=main | limit 5')).toBe(true);
    expect(main.test('dataset in ("other", "main") | limit 5')).toBe(true);
    expect(main.test('dataset="main_logs"')).toBe(false);
    expect(main.test('dataset="main-2"')).toBe(false);
    expect(main.test('dataset="x" | where host=="main"')).toBe(false);
    expect(matcher('a.b').test('dataset="axb"')).toBe(false);
    expect(matcher('a.b').test('dataset="a.b"')).toBe(true);
    expect(matcher('a-b').test('dataset="a-b"')).toBe(true);
    expect(matcher('x(1)+[y]{2}$^?*\\').test('dataset="x(1)+[y]{2}$^?*\\"')).toBe(true);
  });

  it('an id containing " is doubled in the KQL string', () => {
    const kql = queries.lakehouseSearched(['a"b']);
    expect(kql).toContain('a""b');
    expect(matcher('a"b').test('dataset=\'a"b\'')).toBe(true);
  });
});
