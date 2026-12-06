import { describe, expect, it } from 'vitest';
import { createKv } from './kv';
import { createClient } from '../data/client';
import { ApiError } from '../data/client';
import { BASE_URL, fakeClock } from '../../test/helpers/fakeCribl';
import { fakeKv } from '../../test/helpers/fakeKv';

function setup() {
  const store = fakeKv();
  const clock = fakeClock();
  const kv = createKv(createClient({ fetch: store.fetch, baseUrl: BASE_URL, now: clock.now, sleep: clock.sleep }));
  return { store, kv };
}

describe('createKv', () => {
  it('a missing key (404 Key not found) is undefined', async () => {
    const { kv, store } = setup();
    expect(await kv.get('stats/v1')).toBeUndefined();
    expect(store.log).toEqual(['GET stats/v1']);
  });
  it('an empty 200 is undefined', async () => {
    const { kv, store } = setup();
    store.store.set('stats/v1', '');
    expect(await kv.get('stats/v1')).toBeUndefined();
  });
  it('put then get round-trips the text under /kvstore/<key>', async () => {
    const { kv, store } = setup();
    await kv.put('stats/refreshing', '{"startedAt":1}');
    expect(store.store.get('stats/refreshing')).toBe('{"startedAt":1}');
    expect(await kv.get('stats/refreshing')).toBe('{"startedAt":1}');
    expect(store.log).toEqual(['PUT stats/refreshing', 'GET stats/refreshing']);
  });
  it('other errors throw', async () => {
    const { kv, store } = setup();
    store.fail.get.set('stats/v1', 500);
    await expect(kv.get('stats/v1')).rejects.toBeInstanceOf(ApiError);
    store.fail.put.set('stats/v1', 403);
    await expect(kv.put('stats/v1', 'x')).rejects.toMatchObject({ status: 403 });
  });
});
