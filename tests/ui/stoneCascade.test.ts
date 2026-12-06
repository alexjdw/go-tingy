import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CASCADE_MAX_SOUNDS, CASCADE_MIN_GAP_MS, planCascade } from '../../src/ui/stoneCascade';

const SINGLE_STONE_VOLUME = 0.6;

describe('stone cascade plan', () => {
  it('is silent for no stones and one sound for one stone', () => {
    assert.deepEqual(planCascade(0), []);
    assert.equal(planCascade(1).length, 1);
    assert.equal(planCascade(1)[0]!.atMs, 0);
  });

  it('never plays more than the cap, whatever the count', () => {
    for (const count of [2, 3, 4, 5, 8, 12, 40, 500]) {
      const n = planCascade(count).length;
      assert.ok(n <= CASCADE_MAX_SOUNDS, `${count} stones gave ${n} sounds`);
      assert.ok(n <= count);
    }
  });

  it('includes the first and the last drop', () => {
    for (const count of [2, 5, 12, 40]) {
      const plan = planCascade(count, { dropIntervalMs: 70 });
      assert.equal(plan[0]!.atMs, 0);
      assert.ok(plan.length >= 2);
      assert.equal(plan[plan.length - 1]!.atMs, Math.max((count - 1) * 70, CASCADE_MIN_GAP_MS));
    }
  });

  it('keeps times rising and at least the minimum gap apart', () => {
    for (const count of [2, 3, 6, 12, 40]) {
      for (const dropIntervalMs of [20, 70, 150]) {
        const plan = planCascade(count, { dropIntervalMs });
        for (let i = 1; i < plan.length; i++) {
          assert.ok(plan[i]!.atMs - plan[i - 1]!.atMs >= CASCADE_MIN_GAP_MS, `${count}/${dropIntervalMs} gap`);
        }
      }
    }
  });

  it('is quieter than a single stone and falls as the count grows', () => {
    let last = Infinity;
    for (const count of [1, 2, 4, 8, 12, 50]) {
      const v = planCascade(count)[0]!.volume;
      assert.ok(v < SINGLE_STONE_VOLUME && v >= 0.25 && v <= 0.35, `volume ${v}`);
      assert.ok(v <= last);
      last = v;
    }
    assert.ok(planCascade(50)[0]!.volume < planCascade(2)[0]!.volume);
  });

  it('plays a little lower than a single stone', () => {
    for (const s of planCascade(8)) assert.ok(s.rate !== undefined && s.rate < 1);
  });
});
