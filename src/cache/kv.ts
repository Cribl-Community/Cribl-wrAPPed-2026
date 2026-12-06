import { ApiError } from '../data/client';
import type { ApiClient } from '../data/client';

export interface Kv {
  get(key: string): Promise<string | undefined>;
  put(key: string, text: string): Promise<void>;
}

/**
 * The app's KV store. `c` must be a client created WITHOUT deadlineAt, so a save after a load
 * that hit its deadline still goes through. A missing key (404 "Key not found", or an empty 200)
 * is undefined; any other error throws. There is deliberately no delete.
 */
export function createKv(c: ApiClient): Kv {
  const path = (key: string) => `/kvstore/${key}`;
  return {
    async get(key) {
      try {
        const text = await c.getText(path(key));
        return text === '' ? undefined : text;
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return undefined;
        throw e;
      }
    },
    put: (key, text) => c.putText(path(key), text),
  };
}
