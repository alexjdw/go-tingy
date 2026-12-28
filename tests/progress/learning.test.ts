import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Attempt } from '../../src/domain/progress/skill';
import {
  type TimedResult,
  emptyLearningState,
  inCategory,
  isDueNow,
  timedLevel,
  timedScore,
  puzzleTimedLevel,
  recordTimedResult,
  setCategory,
  setCategoryMany,
  skillMark,
} from '../../src/domain/progress/learning';

const result = (over: Partial<TimedResult> = {}): TimedResult => ({
  score: 7,
  level: 'green',
  moves: 7,
  mistakes: 0,
  ms: 60000,
  lines: 1,
  at: 1,
  ...over,
});

describe('spaced repetition list', () => {
  it('adds and removes puzzles, idempotently and without mutating the old state', () => {
    const s0 = emptyLearningState();
    const s1 = setCategory(s0, 'spaced', 'a', true);
    assert.equal(inCategory(s1, 'spaced', 'a'), true);
    assert.equal(inCategory(s0, 'spaced', 'a'), false, 'original untouched');
    assert.equal(setCategory(s1, 'spaced', 'a', true), s1, 'adding twice is a no-op');
    assert.equal(inCategory(setCategory(s1, 'spaced', 'a', false), 'spaced', 'a'), false);
    assert.equal(setCategory(s0, 'spaced', 'a', false), s0, 'removing something absent is a no-op');
  });

  it('adds or removes many puzzles at once, leaving the others alone', () => {
    const s0 = setCategory(emptyLearningState(), 'spaced', 'a', true);
    const s1 = setCategoryMany(s0, 'spaced', ['a', 'b', 'c'], true);
    assert.deepEqual(Object.keys(s1.spaced).sort(), ['a', 'b', 'c']);
    const s2 = setCategoryMany(s1, 'spaced', ['b', 'c'], false);
    assert.deepEqual(Object.keys(s2.spaced), ['a']);
    assert.equal(setCategoryMany(s2, 'spaced', ['a'], true), s2, 'nothing to change is a no-op');
    assert.equal(setCategoryMany(s0, 'spaced', [], true), s0);
  });

  it('removing keeps the puzzle’s Skillbuilder results', () => {
    let s = recordTimedResult(setCategory(emptyLearningState(), 'spaced', 'a', true), 'a', result());
    s = setCategory(s, 'spaced', 'a', false);
    assert.equal(s.scores.a.runs, 1);
  });

  const now = 10_000_000_000;
  const attempt = (correct: boolean, at = now): Attempt => ({ correct, ms: 1000, parMs: 1000, at });

  it('only spaced-repetition puzzles ever come due', () => {
    let s = emptyLearningState();
    assert.equal(isDueNow(s, 'a', undefined, now), false, 'never added: not due, even with no history');
    assert.equal(isDueNow(s, 'a', [attempt(false)], now), false, 'history alone does not make it due');
    s = setCategory(s, 'spaced', 'a', true);
    assert.equal(isDueNow(s, 'a', undefined, now), true, 'added and never practiced: due');
    const failing = [attempt(false), attempt(false)];
    assert.equal(isDueNow(s, 'a', failing, now + 89 * 60_000), false, 'failing: not due within 1.5 hours');
    assert.equal(isDueNow(s, 'a', failing, now + 90 * 60_000), true, 'failing: due again after 1.5 hours');
    const gold = Array.from({ length: 5 }, () => attempt(true));
    assert.equal(isDueNow(s, 'a', gold, now), false, 'mastered and just practiced: not due');
    assert.equal(isDueNow(s, 'a', gold, now + 22 * 86_400_000), true, 'due again after the gold interval');
    s = setCategory(s, 'spaced', 'a', false);
    assert.equal(isDueNow(s, 'a', undefined, now), false, 'removed: no longer due');
  });
});

describe('timed score and levels', () => {
  it('is correct moves per minute', () => {
    assert.equal(timedScore({ moves: 6, ms: 60000, mistakes: 0 }), 6);
    assert.equal(timedScore({ moves: 6, ms: 30000, mistakes: 0 }), 12);
    assert.equal(timedScore({ moves: 3, ms: 90000, mistakes: 0 }), 2);
  });

  it('halves for every mistake', () => {
    assert.equal(timedScore({ moves: 12, ms: 60000, mistakes: 1 }), 6);
    assert.equal(timedScore({ moves: 12, ms: 60000, mistakes: 2 }), 3);
    assert.equal(timedScore({ moves: 12, ms: 60000, mistakes: 3 }), 1.5);
  });

  it('is 0 without time or moves', () => {
    assert.equal(timedScore({ moves: 5, ms: 0, mistakes: 0 }), 0);
    assert.equal(timedScore({ moves: 0, ms: 5000, mistakes: 0 }), 0);
  });

  it('levels are strictly above 5, 10 and 15', () => {
    const at = (n: number) => timedLevel(n);
    assert.deepEqual([at(0), at(4.99), at(5)], ['none', 'none', 'none']);
    assert.deepEqual([at(5.0001), at(7), at(10)], ['green', 'green', 'green']);
    assert.deepEqual([at(10.0001), at(12), at(15)], ['gold', 'gold', 'gold']);
    assert.deepEqual([at(15.0001), at(40)], ['diamond', 'diamond']);
  });

  it('a mistake can drop a run a whole level', () => {
    assert.equal(timedLevel(timedScore({ moves: 12, ms: 60000, mistakes: 0 })), 'gold');
    assert.equal(timedLevel(timedScore({ moves: 12, ms: 60000, mistakes: 1 })), 'green');
    assert.equal(timedLevel(timedScore({ moves: 12, ms: 60000, mistakes: 2 })), 'none');
  });

  it('keeps the best run for the level, and the latest run separately', () => {
    let s = emptyLearningState();
    assert.equal(puzzleTimedLevel(s, 'a'), 'none');
    s = recordTimedResult(s, 'a', result({ score: 12, level: 'gold' }));
    s = recordTimedResult(s, 'a', result({ score: 7, level: 'green', at: 2 }));
    assert.equal(s.scores.a.best?.score, 12, 'a worse run does not lower the best');
    assert.equal(s.scores.a.last?.score, 7);
    assert.equal(s.scores.a.runs, 2);
    assert.equal(puzzleTimedLevel(s, 'a'), 'gold');
    s = recordTimedResult(s, 'a', result({ score: 16, level: 'diamond', at: 3 }));
    assert.equal(puzzleTimedLevel(s, 'a'), 'diamond');
  });
});

describe('the badge: red, green, sparkle, diamond', () => {
  it('has none until the puzzle is solved in Skillbuilder, then red, green, a gold star and a diamond', () => {
    let s = emptyLearningState();
    assert.equal(skillMark(s, 'p'), null);
    s = recordTimedResult(s, 'p', result({ score: 2, level: 'none' }));
    assert.equal(skillMark(s, 'p'), 'red');
    s = recordTimedResult(s, 'p', result({ score: 7, level: 'green' }));
    assert.equal(skillMark(s, 'p'), 'green');
    s = recordTimedResult(s, 'p', result({ score: 11, level: 'gold' }));
    assert.equal(skillMark(s, 'p'), 'sparkle');
    s = recordTimedResult(s, 'p', result({ score: 16, level: 'diamond' }));
    assert.equal(skillMark(s, 'p'), 'diamond');
  });

  it('never goes down: a worse run keeps the best level', () => {
    let s = recordTimedResult(emptyLearningState(), 'p', result({ score: 16, level: 'diamond' }));
    s = recordTimedResult(s, 'p', result({ score: 2, level: 'none' }));
    assert.equal(skillMark(s, 'p'), 'diamond');
  });
});
