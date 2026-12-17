import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { emptyLearningState, recordTimedResult } from '../../src/domain/progress/learning';
import {
  COOLDOWN_MS,
  TRIED_SHARE,
  markSeen,
  pickNext,
  resetSet,
  setStatus,
  solveResult,
} from '../../src/domain/study/skillbuilder';

const NOW = 1_000_000_000_000;
const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
/** a state where the first `n` ids were seen long ago */
const seenState = (seen: string[], at = NOW - COOLDOWN_MS - 1) =>
  seen.reduce((s, id) => markSeen(s, id, at), emptyLearningState());
const withLevel = (s: ReturnType<typeof emptyLearningState>, id: string, moves: number, ms: number, mistakes = 0) =>
  recordTimedResult(s, id, solveResult({ moves, ms, mistakes }, NOW));

describe('skillbuilder scoring', () => {
  it('scores one line by moves per minute, halved per mistake, with the guided learning levels', () => {
    assert.equal(solveResult({ moves: 3, ms: 6000, mistakes: 0 }, 1).level, 'diamond'); // 30 per minute
    assert.equal(solveResult({ moves: 3, ms: 6000, mistakes: 1 }, 1).level, 'gold'); // 15 is not above 15
    assert.equal(solveResult({ moves: 3, ms: 12000, mistakes: 0 }, 1).level, 'gold'); // 15, the same
    assert.equal(solveResult({ moves: 2, ms: 12000, mistakes: 0 }, 1).level, 'green'); // 10 is not above 10: green
    assert.equal(solveResult({ moves: 3, ms: 30000, mistakes: 0 }, 1).level, 'green'); // 6
    assert.equal(solveResult({ moves: 1, ms: 60000, mistakes: 0 }, 1).level, 'none');
    assert.equal(solveResult({ moves: 1, ms: 5000, mistakes: 0 }, 1).lines, 1);
  });
});

describe('picking the next puzzle', () => {
  it('about 70% seen before and 30% new, and the other kind fills in when one runs out', () => {
    const s = seenState(['a', 'b', 'c', 'd']);
    let tried = 0;
    const N = 2000;
    for (let k = 0; k < N; k++) {
      const id = pickNext(ids, s, NOW, Math.random)!;
      if (['a', 'b', 'c', 'd'].includes(id)) tried++;
    }
    assert.ok(Math.abs(tried / N - TRIED_SHARE) < 0.05, `share ${tried / N}`);
    assert.ok(
      ['a', 'b'].includes(pickNext(['a', 'b'], seenState(['a', 'b']), NOW, () => 0.99)!),
      'only seen ones left',
    );
    assert.ok(['e', 'f'].includes(pickNext(['e', 'f'], seenState(['a']), NOW, () => 0)!), 'only new ones left');
  });

  it('does not show a puzzle again within 6 hours, until the whole set has been shown within it', () => {
    let s = seenState(['a', 'b', 'c'], NOW - 1000); // just shown
    s = markSeen(
      markSeen(markSeen(s, 'd', NOW - COOLDOWN_MS - 5), 'e', NOW - COOLDOWN_MS - 5),
      'f',
      NOW - COOLDOWN_MS - 5,
    );
    for (let k = 0; k < 50; k++) assert.ok(['d', 'e', 'f'].includes(pickNext(ids, s, NOW, Math.random)!));
    const all = seenState(ids, NOW - 1000);
    assert.ok(ids.includes(pickNext(ids, all, NOW, Math.random)!), 'everything was shown: it starts over');
    assert.notEqual(
      pickNext(ids, all, NOW, () => 0, 'a'),
      'a',
      'but not the one just shown',
    );
    assert.equal(pickNext(['a'], markSeen(emptyLearningState(), 'a', NOW), NOW, Math.random, 'a'), 'a', 'a set of one');
  });

  it('never shows a diamond, and a collection of nothing but diamonds is done', () => {
    let s = withLevel(emptyLearningState(), 'a', 10, 1000); // fast: diamond
    assert.equal(setStatus(['a', 'b'], s, NOW).diamond, 1);
    for (let k = 0; k < 30; k++) assert.equal(pickNext(['a', 'b'], s, NOW, Math.random), 'b');
    s = withLevel(s, 'b', 10, 1000);
    assert.equal(pickNext(['a', 'b'], s, NOW, Math.random), null);
    assert.equal(pickNext([], s, NOW, Math.random), null);
  });

  it('shows lower levels more often among the ones seen before', () => {
    let s = seenState(['a', 'b']);
    s = withLevel(s, 'b', 3, 12000); // gold-ish: b is higher than a
    const count = { a: 0, b: 0 };
    for (let k = 0; k < 2000; k++) count[pickNext(['a', 'b'], s, NOW, Math.random) as 'a' | 'b']++;
    assert.ok(count.a > count.b, `${count.a} vs ${count.b}`);
  });

  it('a shown puzzle starts its cooldown, and resetting the set clears results, seen marks and diamonds', () => {
    let s = markSeen(emptyLearningState(), 'a', NOW);
    assert.equal(setStatus(['a', 'b'], s, NOW).ready, 1);
    assert.equal(setStatus(['a', 'b'], s, NOW + COOLDOWN_MS).ready, 2);
    s = withLevel(s, 'a', 10, 1000);
    s = resetSet(s, ['a']);
    assert.deepEqual(setStatus(['a', 'b'], s, NOW), { total: 2, diamond: 0, ready: 2, tried: 0 });
  });
});

describe('a Skillbuilder journey', () => {
  it('solves a puzzle from its book line, is scored by speed, climbs to diamond and then stops coming up', async () => {
    const { StudyEngine } = await import('../../src/domain/study/engine');
    const { XXQJ1, finishReplay, solveByBook } = await import('../lib/helpers');
    const { puzzleTimedLevel } = await import('../../src/domain/progress/learning');
    const sgf = XXQJ1();
    let s = markSeen(emptyLearningState(), 'p', NOW);
    for (const ms of [60000, 30000, 10000]) {
      const e = new StudyEngine(sgf, 'unguided', { flipColors: 'off' });
      finishReplay(e);
      solveByBook(e);
      assert.equal(e.snap.status, 'solved');
      s = recordTimedResult(s, 'p', solveResult({ moves: e.playerMoves, ms, mistakes: e.mistakes }, NOW));
    }
    assert.equal(puzzleTimedLevel(s, 'p'), 'diamond', 'the fastest run decides');
    assert.equal(pickNext(['p'], s, NOW + COOLDOWN_MS * 2, Math.random), null, 'a diamond is not shown again');
    assert.equal(pickNext(['p'], resetSet(s, ['p']), NOW + COOLDOWN_MS * 2, Math.random), 'p', 'until reset');
  });
});
