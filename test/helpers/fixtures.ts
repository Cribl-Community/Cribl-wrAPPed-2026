import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Allowlisted, renamed live captures. Built by scripts/build-fixtures.mjs.
 * Built from the string URL, not `new URL(...)`: under jsdom the global URL is jsdom's, which fileURLToPath rejects.
 */
export const FIXTURES_DIR = join(dirname(fileURLToPath(import.meta.url)), '../fixtures');

/** Raw text of a fixture file, e.g. `fixtureText('lake-searches.ndjson')`. */
export function fixtureText(name: string): string {
  return readFileSync(join(FIXTURES_DIR, name), 'utf8');
}

/** Parsed JSON fixture. A name without an extension gets `.json`. */
export function fixture(name: string): unknown {
  return JSON.parse(fixtureText(/\.[a-z]+$/.test(name) ? name : `${name}.json`)) as unknown;
}

export function fixtureNames(): string[] {
  return readdirSync(FIXTURES_DIR).filter((f) => f.endsWith('.json') || f.endsWith('.ndjson')).sort();
}
