import { describe, expect, it } from 'vitest';
import { ApiError, ShapeError, count, createClient, items } from './client';
import type { ClientDeps } from './client';
import { reasonOf } from './types';

const BASE = 'https://w.example/api/v1';

/** A manual clock: sleep(ms) waits until advance() moves now past it. */
function manualClock(start = 1_000_000) {
  let now = start;
  const timers: { at: number; resolve: () => void }[] = [];
  const sleeps: number[] = [];
  return {
    now: () => now,
    sleeps,
    sleep: (ms: number) => {
      sleeps.push(ms);
      return new Promise<void>((resolve) => { timers.push({ at: now + ms, resolve }); });
    },
    async advance(ms: number) {
      now += ms;
      for (const t of timers.filter((x) => x.at <= now)) {
        timers.splice(timers.indexOf(t), 1);
        t.resolve();
      }
      await flush();
    },
  };
}

/** An auto clock: sleep resolves at once and moves now forward. */
function autoClock(start = 1_000_000) {
  let now = start;
  const sleeps: number[] = [];
  return {
    now: () => now,
    sleeps,
    sleep: (ms: number) => { sleeps.push(ms); now += ms; return Promise.resolve(); },
  };
}

/** A cancellable timer on a manual clock, counting live timers. */
function timerOn(clock: { sleep: (ms: number) => Promise<void> }) {
  const live = new Set<object>();
  let started = 0;
  return {
    get started() { return started; },
    live: () => live.size,
    set: (fn: () => void, ms: number) => {
      const t = {};
      live.add(t);
      started++;
      void clock.sleep(ms).then(() => { if (live.delete(t)) fn(); });
      return () => { live.delete(t); };
    },
  };
}

const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

interface Call { url: string; init: RequestInit }

/** Fake fetch: each call takes the next reply; 'hang' never resolves (but rejects on abort). */
function fakeFetch(replies: (Response | 'hang')[]) {
  const calls: Call[] = [];
  const fn = ((input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    const r = replies.shift() ?? 'hang';
    if (r !== 'hang') return Promise.resolve(r);
    return new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    });
  }) as typeof fetch;
  return { fn, calls };
}

const json = (v: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json', ...headers } });

const deps = (f: typeof fetch, clock: { now: () => number; sleep: (ms: number) => Promise<void> }, extra: Partial<ClientDeps> = {}): ClientDeps =>
  ({ fetch: f, baseUrl: BASE, now: clock.now, sleep: clock.sleep, random: () => 0, ...extra });

describe('createClient', () => {
  it('limits in-flight to 6', async () => {
    const f = fakeFetch([]);
    const c = createClient(deps(f.fn, manualClock()));
    for (let i = 0; i < 10; i++) c.getJson(`/x/${i}`).catch(() => {});
    await flush();
    expect(f.calls.length).toBe(6);
  });

  it('starts a queued call when a slot frees', async () => {
    const f = fakeFetch([json({ a: 1 }), 'hang', 'hang', 'hang', 'hang', 'hang', json({ b: 2 })]);
    const c = createClient(deps(f.fn, manualClock()));
    const first = c.getJson('/x/0');
    for (let i = 1; i < 7; i++) c.getJson(`/x/${i}`).catch(() => {});
    expect(await first).toEqual({ a: 1 });
    await flush();
    expect(f.calls.length).toBe(7);
  });

  it('retries 429 honoring Retry-After', async () => {
    const clock = autoClock();
    const f = fakeFetch([json({}, 429, { 'retry-after': '2' }), json({ ok: true })]);
    const c = createClient(deps(f.fn, clock));
    expect(await c.getJson('/x')).toEqual({ ok: true });
    expect(clock.sleeps).toEqual([2000]);
  });

  it('backs off exponentially without Retry-After', async () => {
    const clock = autoClock();
    const f = fakeFetch([json({}, 429), json({}, 429), json({ ok: true })]);
    const c = createClient(deps(f.fn, clock, { random: () => 0.5 }));
    await c.getJson('/x');
    expect(clock.sleeps).toEqual([1000, 1800]);
  });

  it('gives up after 4 retries', async () => {
    const clock = autoClock();
    const f = fakeFetch([0, 1, 2, 3, 4].map(() => json({}, 429)));
    const c = createClient(deps(f.fn, clock));
    const err = await c.getJson('/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(429);
    expect(f.calls.length).toBe(5);
  });

  it('throws ApiError on 403 with path', async () => {
    const f = fakeFetch([json({}, 403)]);
    const c = createClient(deps(f.fn, autoClock()));
    const err = await c.getJson('/system/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 403, path: '/system/x' });
    expect(f.calls[0].url).toBe(BASE + '/system/x');
  });

  it('maps a network failure to status 0', async () => {
    const fn = (() => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch;
    const c = createClient(deps(fn, autoClock()));
    await expect(c.getJson('/x')).rejects.toMatchObject({ status: 0, path: '/x' });
  });

  it('throws ShapeError when a 2xx body is not JSON', async () => {
    const f = fakeFetch([new Response('not json', { status: 200 })]);
    const c = createClient(deps(f.fn, autoClock()));
    const err = await c.getJson('/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ShapeError);
    expect((err as ShapeError).path).toBe('/x');
  });

  it('in-flight request rejects at deadline', async () => {
    const clock = manualClock();
    const f = fakeFetch(['hang']);
    const c = createClient(deps(f.fn, clock, { deadlineAt: clock.now() + 5000 }));
    const p = c.getJson('/x').catch((e: unknown) => e);
    await flush();
    expect(f.calls.length).toBe(1);
    await clock.advance(5000);
    const err = await p;
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 0, path: '/x' });
    expect(f.calls[0].init.signal?.aborted).toBe(true);
    await expect(c.deadline).rejects.toMatchObject({ status: 0 });
  });

  it('a body read that hangs rejects at deadline', async () => {
    const clock = manualClock();
    const body = new ReadableStream({ start() { /* never enqueues */ } });
    const f = fakeFetch([new Response(body, { status: 200 })]);
    const c = createClient(deps(f.fn, clock, { deadlineAt: clock.now() + 1000 }));
    const p = c.getText('/x').catch((e: unknown) => e);
    await flush();
    await clock.advance(1000);
    expect(await p).toMatchObject({ status: 0, path: '/x' });
  });

  it('a retry wait rejects at deadline', async () => {
    const clock = manualClock();
    const f = fakeFetch([json({}, 429, { 'retry-after': '60' }), json({ ok: true })]);
    const c = createClient(deps(f.fn, clock, { deadlineAt: clock.now() + 1000 }));
    const p = c.getJson('/x').catch((e: unknown) => e);
    await flush();
    await clock.advance(1000);
    expect(await p).toMatchObject({ status: 0, path: '/x' });
    expect(f.calls.length).toBe(1);
  });

  it('queued calls reject at deadline and release slots', async () => {
    const clock = manualClock();
    const f = fakeFetch([]);
    const c = createClient(deps(f.fn, clock, { deadlineAt: clock.now() + 1000 }));
    const ps = Array.from({ length: 8 }, (_, i) => c.getJson(`/x/${i}`).catch((e: unknown) => e));
    await flush();
    expect(f.calls.length).toBe(6);
    await clock.advance(1000);
    const errs = await Promise.all(ps);
    errs.forEach((e, i) => expect(e).toMatchObject({ status: 0, path: `/x/${i}` }));
    expect(f.calls.length).toBe(6);
  });

  it('a request that never resolves rejects at the request timeout and frees its slot', async () => {
    const clock = manualClock();
    const timer = timerOn(clock);
    const f = fakeFetch(['hang', 'hang', 'hang', 'hang', 'hang', 'hang', json({ seventh: true })]);
    const c = createClient(deps(f.fn, clock, { requestTimeoutMs: 30_000, setTimer: timer.set }));
    const first = c.getJson('/x/0').catch((e: unknown) => e);
    for (let i = 1; i < 6; i++) c.getJson(`/x/${i}`).catch(() => {});
    const seventh = c.getJson('/x/6');
    await flush();
    expect(f.calls.length).toBe(6);
    await clock.advance(29_999);
    expect(f.calls.length).toBe(6);
    await clock.advance(1);
    const err = await first;
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 0, path: 'timeout' });
    expect(f.calls[0].init.signal?.aborted).toBe(true);
    expect(await seventh).toEqual({ seventh: true });
    expect(f.calls.length).toBe(7); // no retry of a timeout
  });

  it('a request that never resolves and ignores abort still times out', async () => {
    const clock = manualClock();
    const timer = timerOn(clock);
    const fn = (() => new Promise<Response>(() => {})) as typeof fetch;
    const c = createClient(deps(fn, clock, { requestTimeoutMs: 1000, setTimer: timer.set }));
    const p = c.getJson('/x').catch((e: unknown) => e);
    await flush();
    await clock.advance(1000);
    expect(await p).toMatchObject({ status: 0, path: 'timeout' });
  });

  it('a request that settles in time clears its timer', async () => {
    const clock = manualClock();
    const timer = timerOn(clock);
    const f = fakeFetch([json({ a: 1 }), json({}, 403)]);
    const c = createClient(deps(f.fn, clock, { requestTimeoutMs: 30_000, setTimer: timer.set }));
    expect(await c.getJson('/x')).toEqual({ a: 1 });
    await expect(c.getJson('/y')).rejects.toMatchObject({ status: 403 });
    expect(timer.started).toBe(2);
    expect(timer.live()).toBe(0);
  });

  it('the deadline still wins over a longer request timeout', async () => {
    const clock = manualClock();
    const timer = timerOn(clock);
    const f = fakeFetch(['hang']);
    const c = createClient(deps(f.fn, clock, { deadlineAt: clock.now() + 5000, requestTimeoutMs: 30_000, setTimer: timer.set }));
    const p = c.getJson('/x').catch((e: unknown) => e);
    await flush();
    await clock.advance(5000);
    expect(await p).toMatchObject({ status: 0, path: '/x' });
    expect(timer.live()).toBe(0);
  });

  it('started after deadline never fetches', async () => {
    const clock = manualClock();
    const f = fakeFetch([json({})]);
    const c = createClient(deps(f.fn, clock, { deadlineAt: clock.now() + 1000 }));
    await clock.advance(1000);
    await expect(c.getJson('/late')).rejects.toMatchObject({ status: 0, path: '/late' });
    expect(f.calls.length).toBe(0);
  });

  it('has no deadline without deadlineAt', async () => {
    const f = fakeFetch([json({ a: 1 })]);
    const c = createClient(deps(f.fn, autoClock()));
    expect(c.deadline).toBeUndefined();
    expect(await c.getJson('/x')).toEqual({ a: 1 });
  });

  it('putText sends text/plain', async () => {
    const f = fakeFetch([new Response(null, { status: 200 })]);
    const c = createClient(deps(f.fn, autoClock()));
    const body = '{"a": 1, "s": "x\\ny"}';
    await c.putText('/kvstore/k', body);
    const { url, init } = f.calls[0];
    expect(url).toBe(BASE + '/kvstore/k');
    expect(init.method).toBe('PUT');
    expect(new Headers(init.headers).get('content-type')).toBe('text/plain');
    expect(init.body).toBe(body);
  });

  it('postJson sends a JSON body', async () => {
    const f = fakeFetch([json({ r: 1 })]);
    const c = createClient(deps(f.fn, autoClock()));
    expect(await c.postJson('/kvstore/keys', { prefix: 'p' })).toEqual({ r: 1 });
    const { init } = f.calls[0];
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('content-type')).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual({ prefix: 'p' });
  });
});

describe('items', () => {
  it('throws ShapeError when items is missing or not an array; returns [] for items: []', () => {
    expect(() => items({}, '/p')).toThrow(ShapeError);
    expect(() => items({ items: {} }, '/p')).toThrow(ShapeError);
    expect(() => items(null, '/p')).toThrow(ShapeError);
    expect(() => items('x', '/p')).toThrow(ShapeError);
    expect(items({ items: [] }, '/p')).toEqual([]);
    expect(items({ items: [1, 2] }, '/p')).toEqual([1, 2]);
  });
  it('count is items length', () => {
    expect(count({ items: [1, 2, 3] }, '/p')).toBe(3);
    expect(() => count({ count: 3 }, '/p')).toThrow(ShapeError);
  });
});

describe('reasonOf with client errors', () => {
  it('maps ApiError statuses', () => {
    expect(reasonOf(new ApiError(403, '/x'))).toBe('403');
    expect(reasonOf(new ApiError(0, '/x'))).toBe('deadline');
  });
});
