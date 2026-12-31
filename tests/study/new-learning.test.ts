import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type LearningState,
  emptyLearningState,
  inCategory,
  parseLearningState,
  setCategory,
} from '../../src/domain/progress/learning';
import {
  NEW_COOLDOWN_MS,
  addToNew,
  failNew,
  goalMs,
  learningNow,
  markNewSeen,
  newLimit,
  newStep,
  pickNew,
  readyIds,
  solveNew,
} from '../../src/domain/study/newLearning';

const ids = Array.from({ length: 30 }, (_, i) => `p${i}`);
const solve = (s: LearningState, hints: number | null, used: number, ms = 1000) =>
  solveNew(s, 'p0', hints, { used, ms, parMs: 10000 }, 5);

describe('New Learning', () => {
  it('holds 10 puzzles by default, never more than 25', () => {
    assert.equal(newLimit(undefined), 10);
    assert.equal(newLimit(99), 25);
    const s = addToNew(emptyLearningState(), ids, ids, 10);
    assert.equal(learningNow(s, ids).length, 10);
    assert.equal(inCategory(addToNew(s, ['p20'], ids, 10), 'new', 'p20'), false);
  });

  it('a diamond makes room, and starts over when added again', () => {
    let s = addToNew(emptyLearningState(), ['p0'], ids, 1);
    for (let i = 0; i < 3; i++) s = solve(s, 0, 0);
    assert.equal(newStep(s, 'p0').rank, 'diamond');
    assert.equal(inCategory(addToNew(s, ['p1'], ids, 1), 'new', 'p1'), true);
    const again = addToNew(setCategory(s, 'new', 'p0', false), ['p0'], ids, 1);
    assert.equal(newStep(again, 'p0').rank, 'none');
  });

  it('takes a dot away for each clean solve and gives one back for a failure', () => {
    let s = emptyLearningState();
    s = failNew(s, 'p0', 1);
    assert.equal(newStep(s, 'p0').hints, null, 'all dots stay all dots');
    s = solve(s, null, 3);
    assert.equal(newStep(s, 'p0').hints, 2);
    s = solve(s, 2, 1); // took over early
    assert.equal(newStep(s, 'p0').hints, 0);
    s = failNew(s, 'p0', 2);
    assert.equal(newStep(s, 'p0').hints, 1);
  });

  it('gives silver, gold, diamond for beating ever shorter times', () => {
    let s = emptyLearningState();
    assert.deepEqual(
      (['none', 'silver', 'gold'] as const).map((r) => goalMs(r, 10000)),
      [10000, 7500, 5000],
    );
    s = solve(s, 0, 0, 10000);
    assert.equal(newStep(s, 'p0').rank, 'silver');
    s = solve(s, 0, 0, 7501);
    assert.equal(newStep(s, 'p0').rank, 'silver', 'too slow changes nothing');
    s = solve(s, 0, 0, 7500);
    s = solve(s, 0, 0, 5000);
    assert.equal(newStep(s, 'p0').rank, 'diamond');
  });

  it('shows a puzzle once in four hours, in random order', () => {
    let s = addToNew(emptyLearningState(), ['p0', 'p1'], ids, 10);
    assert.equal(
      pickNew(s, ids, 0, () => 0.99),
      'p1',
    );
    s = markNewSeen(s, 'p1', 1000);
    assert.deepEqual(readyIds(s, ids, 1000), ['p0']);
    assert.deepEqual(readyIds(s, ids, 1000 + NEW_COOLDOWN_MS), ['p0', 'p1']);
  });

  it('is kept by the stored state', () => {
    const s = markNewSeen(addToNew(emptyLearningState(), ['p0'], ids, 10), 'p0', 7);
    assert.deepEqual(parseLearningState(JSON.parse(JSON.stringify(s))), s);
  });
});
