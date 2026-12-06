import { BASE_URL } from './fakeCribl';

/**
 * A fake app KV store behind `BASE_URL + '/kvstore/'`, backed by a Map.
 * Shape measured on the live tenant (Task 4): a missing key is 404 `{"status":"error","message":"Key not found"}`.
 * Every other request goes to `fallback` (e.g. `fakeCribl().fetch`); without one it is a 404.
 */
export interface FakeKv {
  fetch: typeof fetch;
  store: Map<string, string>;
  /** Every KV request in order, as "METHOD key". Tests may push their own markers to order events. */
  log: string[];
  /** Per-key failure statuses, by method: `fail.get.set('stats/v1', 500)`. */
  fail: { get: Map<string, number>; put: Map<string, number> };
}

const PREFIX = `${BASE_URL}/kvstore/`;

function reply(status: number, text: string): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    text: async () => text,
    json: async () => JSON.parse(text) as unknown,
  } as unknown as Response;
}

export function fakeKv(fallback?: typeof fetch): FakeKv {
  const store = new Map<string, string>();
  const log: string[] = [];
  const fail = { get: new Map<string, number>(), put: new Map<string, number>() };

  const kvFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    if (!url.startsWith(PREFIX)) {
      if (fallback) return fallback(input, init);
      return reply(404, JSON.stringify({ status: 'error' }));
    }
    const key = url.slice(PREFIX.length);
    const method = (init?.method ?? 'GET').toUpperCase();
    log.push(`${method} ${key}`);
    if (method === 'GET') {
      const failed = fail.get.get(key);
      if (failed !== undefined) return reply(failed, JSON.stringify({ status: 'error' }));
      const v = store.get(key);
      return v === undefined
        ? reply(404, JSON.stringify({ status: 'error', message: 'Key not found' }))
        : reply(200, v);
    }
    if (method === 'PUT') {
      const failed = fail.put.get(key);
      if (failed !== undefined) return reply(failed, JSON.stringify({ status: 'error' }));
      store.set(key, typeof init?.body === 'string' ? init.body : '');
      return reply(200, '');
    }
    return reply(405, JSON.stringify({ status: 'error' }));
  };

  return { fetch: kvFetch as typeof fetch, store, log, fail };
}
