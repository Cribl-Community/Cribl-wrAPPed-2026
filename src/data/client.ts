import { MAX_IN_FLIGHT, REQUEST_TIMEOUT_MS } from '../config';

/** A failed call. status 0 means the load deadline passed or the network failed. */
export class ApiError extends Error {
  status: number;
  path: string;
  constructor(status: number, path: string) {
    super(`${status || 'deadline'} on ${path}`);
    this.name = 'ApiError';
    this.status = status;
    this.path = path;
  }
}

/** A 2xx reply in an unexpected shape. */
export class ShapeError extends Error {
  path: string;
  constructor(path: string) {
    super(`unexpected reply shape on ${path}`);
    this.name = 'ShapeError';
    this.path = path;
  }
}

export interface ClientDeps {
  fetch: typeof fetch;
  baseUrl: string;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  random?: () => number;
  maxInFlight?: number;
  deadlineAt?: number;
  /** Per attempt (fetch plus body read). Defaults to REQUEST_TIMEOUT_MS. */
  requestTimeoutMs?: number;
  /** Starts a timer and returns its cancel. Defaults to setTimeout; pass one built on fake time in tests. */
  setTimer?: (fn: () => void, ms: number) => () => void;
}

const realTimer = (fn: () => void, ms: number): (() => void) => {
  const h = setTimeout(fn, ms) as unknown as { unref?: () => void };
  h.unref?.(); // a pending timeout never keeps a Node process alive
  return () => clearTimeout(h as unknown as ReturnType<typeof setTimeout>);
};

export interface ApiClient {
  getJson<T = unknown>(path: string): Promise<T>;
  getText(path: string): Promise<string>;
  postJson<T = unknown>(path: string, body: unknown): Promise<T>;
  putText(path: string, body: string): Promise<void>;
  /** Rejects with ApiError(0, 'deadline') at deadlineAt; undefined when there is no deadline. */
  readonly deadline: Promise<never> | undefined;
}

const MAX_RETRIES = 4;

export function createClient(d: ClientDeps): ApiClient {
  const maxInFlight = d.maxInFlight ?? MAX_IN_FLIGHT;
  const random = d.random ?? Math.random;
  const timeoutMs = d.requestTimeoutMs ?? REQUEST_TIMEOUT_MS;
  const setTimer = d.setTimer ?? realTimer;
  const abort = new AbortController();
  let expired = false;
  const isExpired = () => expired || (d.deadlineAt !== undefined && d.now() >= d.deadlineAt);

  let deadline: Promise<never> | undefined;
  if (d.deadlineAt !== undefined) {
    const at = d.deadlineAt;
    deadline = d.sleep(Math.max(0, at - d.now())).then(() => {
      expired = true;
      abort.abort();
      throw new ApiError(0, 'deadline');
    });
    deadline.catch(() => {}); // never an unhandled rejection; callers attach their own handlers
  }

  /** Races p against the deadline; the loser's settlement is handled by Promise.race. */
  const guard = <T>(p: Promise<T>, path: string): Promise<T> =>
    deadline
      ? Promise.race([p, deadline.catch(() => { throw new ApiError(0, path); })])
      : p;

  // Per-client limiter. A released slot passes straight to the next waiter.
  let active = 0;
  const waiters: (() => void)[] = [];
  const release = () => {
    const next = waiters.shift();
    if (next) next();
    else active--;
  };
  const acquire = (path: string): Promise<void> => {
    if (active < maxInFlight) {
      active++;
      return Promise.resolve();
    }
    let grant!: () => void;
    const granted = new Promise<void>((resolve) => { grant = resolve; waiters.push(resolve); });
    return guard(granted, path).catch((e: unknown) => {
      const i = waiters.indexOf(grant);
      if (i >= 0) waiters.splice(i, 1);
      else release(); // the slot was handed over just as the deadline won
      throw e;
    });
  };

  async function request<T>(path: string, init: RequestInit, read: (res: Response) => Promise<T>): Promise<T> {
    if (isExpired()) throw new ApiError(0, path);
    await acquire(path);
    try {
      for (let attempt = 0; ; attempt++) {
        if (isExpired()) throw new ApiError(0, path);
        // One controller per attempt: the load deadline or this attempt's timeout aborts it.
        const ac = new AbortController();
        const onDeadline = () => ac.abort();
        abort.signal.addEventListener('abort', onDeadline);
        let cancelTimer = () => {};
        const timedOut = new Promise<never>((_, reject) => {
          cancelTimer = setTimer(() => {
            reject(new ApiError(0, 'timeout')); // first, so the race sees the timeout, not the abort it causes
            ac.abort();
          }, timeoutMs);
        });
        timedOut.catch(() => {});
        const timed = <T>(p: Promise<T>): Promise<T> => guard(Promise.race([p, timedOut]), path);
        try {
          let res: Response;
          try {
            res = await timed(d.fetch(d.baseUrl + path, { ...init, signal: ac.signal }));
          } catch (e) {
            if (e instanceof ApiError && e.path === 'timeout') throw e; // never retried
            throw new ApiError(0, path); // deadline, abort or network failure
          }
          if (res.status === 429 && attempt < MAX_RETRIES) {
            cancelTimer();
            const after = Number(res.headers.get('retry-after'));
            const wait = res.headers.has('retry-after') && Number.isFinite(after) && after >= 0
              ? after * 1000
              : 800 * 2 ** attempt + random() * 400;
            await guard(d.sleep(wait), path);
            continue;
          }
          if (!res.ok) throw new ApiError(res.status, path);
          try {
            return await timed(read(res));
          } catch (e) {
            if (e instanceof ApiError) throw e;
            if (isExpired()) throw new ApiError(0, path);
            throw e;
          }
        } finally {
          cancelTimer();
          abort.signal.removeEventListener('abort', onDeadline);
        }
      }
    } finally {
      release();
    }
  }

  const readJson = <T>(path: string) => async (res: Response): Promise<T> => {
    const text = await res.text();
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ShapeError(path);
    }
  };

  return {
    getJson: <T = unknown>(path: string) => request(path, { method: 'GET' }, readJson<T>(path)),
    getText: (path: string) => request(path, { method: 'GET' }, (res) => res.text()),
    postJson: <T = unknown>(path: string, body: unknown) =>
      request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, readJson<T>(path)),
    putText: (path: string, body: string) =>
      request(path, { method: 'PUT', headers: { 'content-type': 'text/plain' }, body }, async () => {}),
    deadline,
  };
}

/** The items array of a list reply; anything else is a ShapeError, never an empty list. */
export function items<T = unknown>(j: unknown, path: string): T[] {
  const list = typeof j === 'object' && j !== null ? (j as { items?: unknown }).items : undefined;
  if (!Array.isArray(list)) throw new ShapeError(path);
  return list as T[];
}

export function count(j: unknown, path: string): number {
  return items(j, path).length;
}
