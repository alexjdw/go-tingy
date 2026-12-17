import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { easiestFirst, isEasy, zeroScore } from '../../src/domain/progress/practice';
import type { Attempt } from '../../src/domain/progress/skill';

describe('pruning', () => {
  it('finds the puzzles with a score of 0: never attempted, or only failed', () => {
    const tried = (correct: boolean): Attempt => ({ correct, ms: 1000, parMs: 1000, at: 1 });
    const progress = {
      missed: [tried(false), tried(false)],
      solved: [tried(true)],
      later: [tried(false), tried(true)],
    };
    assert.deepEqual(zeroScore(['new', 'missed', 'solved', 'later'], progress), ['new', 'missed']);
  });
});

describe('pruning: which puzzles look too easy', () => {
  const at = Date.now();
  const clean = (n: number): Attempt[] =>
    Array.from({ length: n }, () => ({ correct: true, ms: 1000, parMs: 10000, at }));
  const bad: Attempt[] = [
    { correct: false, ms: 1000, parMs: 10000, at },
    { correct: false, ms: 1000, parMs: 10000, at },
  ];

  it('lists the best-known puzzles first: by skill level, then never-tried puzzles last', () => {
    const progress = { hard: bad, mid: clean(2), easy: clean(8) };
    assert.deepEqual(easiestFirst(['hard', 'mid', 'easy', 'new'], progress), ['easy', 'mid', 'hard', 'new']);
  });

  it('keeps ties in their original order', () => {
    assert.deepEqual(easiestFirst(['a', 'b', 'c'], {}), ['a', 'b', 'c']);
  });

  it('calls only gold and silver easy', () => {
    assert.deepEqual((['new', 'red', 'yellow', 'green', 'silver', 'gold'] as const).filter(isEasy), ['silver', 'gold']);
  });
});
