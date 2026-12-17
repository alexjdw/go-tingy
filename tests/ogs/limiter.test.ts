import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { FetchFn } from '../../src/ogs/api';
import { type LimiterState, limitFetch } from '../../src/ogs/limiter';

/** a clock that only moves when the limiter sleeps */
function setup(status = 200, headers: Record<string, string> = {}) {
  let t = 1_000_000;
  const slept: number[] = [];
  const hits: number[] = [];
  const f: FetchFn = async () => {
    hits.push(t);
    return new Response('{}', { status, headers });
  };
  let saved: LimiterState | null = null;
  const opts = {
    now: () => t,
    sleep: async (ms: number) => {
      slept.push(ms);
      t += ms;
    },
    save: (s: LimiterState) => (saved = { calls: [...s.calls], blockedUntil: s.blockedUntil }),
  };
  return { f, opts, slept, hits, advance: (ms: number) => (t += ms), saved: () => saved, at: () => t };
}

describe('limiting requests to OGS', () => {
  it('spaces reads 2 seconds apart and writes 15 seconds after the request before', async () => {
    const s = setup();
    const lf = limitFetch(s.f, s.opts);
    await lf('/a');
    await lf('/b');
    await lf('/c', { method: 'POST' });
    await lf('/d');
    assert.deepEqual(s.slept, [2000, 2000, 15000]);
  });

  it('queues requests made at once, so they still come one by one', async () => {
    const s = setup();
    const lf = limitFetch(s.f, s.opts);
    await Promise.all([lf('/a'), lf('/b'), lf('/c')]);
    assert.deepEqual(
      s.hits.map((h, i) => h - s.hits[0] - i * 2000),
      [0, 0, 0],
    );
  });

  it('does not wait when the last request was long ago', async () => {
    const s = setup();
    const lf = limitFetch(s.f, s.opts);
    await lf('/a');
    s.advance(60_000);
    await lf('/b');
    assert.deepEqual(s.slept, []);
  });

  it('stops at its hourly budget, says when to come back, and goes on when the hour has passed', async () => {
    const s = setup();
    const lf = limitFetch(s.f, { ...s.opts, perHour: 3 });
    for (let i = 0; i < 3; i++) await lf('/x');
    await assert.rejects(lf('/x'), /at most 3 requests an hour/);
    assert.equal(s.hits.length, 3, 'the refused request was never sent');
    s.advance(3_600_001);
    await lf('/x');
    assert.equal(s.hits.length, 4);
  });

  it('keeps the count across page loads', async () => {
    const s = setup();
    const first = limitFetch(s.f, { ...s.opts, perHour: 2 });
    await first('/a');
    await first('/b');
    const again = limitFetch(s.f, { ...s.opts, perHour: 2, load: () => s.saved() });
    await assert.rejects(again('/c'), /at most 2/);
  });

  it('after a 429 sends nothing until the time OGS names, or 10 minutes', async () => {
    const named = setup(429, { 'retry-after': '120' });
    const lf = limitFetch(named.f, named.opts);
    await lf('/a');
    await assert.rejects(lf('/b'), /slow down/);
    named.advance(119_000);
    await assert.rejects(lf('/b'), /slow down/);
    named.advance(2_000);
    await lf('/b');
    assert.equal(named.hits.length, 2);

    const unnamed = setup(429);
    const uf = limitFetch(unnamed.f, unnamed.opts);
    await uf('/a');
    unnamed.advance(599_000);
    await assert.rejects(uf('/b'), /slow down/);
    unnamed.advance(2_000);
    await uf('/b');
  });

  it('a refused request does not hold up the ones after it', async () => {
    const s = setup();
    const lf = limitFetch(s.f, { ...s.opts, perHour: 1 });
    await lf('/a');
    const results = await Promise.allSettled([lf('/b'), lf('/c')]);
    assert.deepEqual(
      results.map((r) => r.status),
      ['rejected', 'rejected'],
    );
  });
});
