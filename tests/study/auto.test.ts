import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type LearningState,
  type TimedResult,
  emptyLearningState,
  recordAttemptStart,
  recordTimedResult,
  setCategory,
  skillMark,
} from '../../src/progress/learning';
import { autoStatus, autoText, nextAutoIndex, pickAutoIds } from '../../src/study/auto';
import { seeded } from '../lib/helpers';

const DAY = '2026-11-25';
const timed = (level: TimedResult['level'], score: number): TimedResult => ({
  score,
  level,
  moves: 5,
  mistakes: 0,
  ms: 1000,
  lines: 1,
  at: 1,
});

/** puzzles of 4 learner moves each, one or two at every level */
function world() {
  let s: LearningState = emptyLearningState();
  const ids = ['r1', 'r2', 'y1', 'g1', 'g2', 's1', 'd1'];
  for (const id of ids) s = setCategory(s, 'learning', id, true);
  const guided = (id: string, free: number, cleared = false) => {
    s = { ...s, scores: { ...s.scores, [id]: { ...s.scores[id], guided: { free, cleared } } } };
  };
  guided('y1', 1); // far enough along for yellow
  for (const id of ['g1', 'g2', 's1', 'd1']) guided(id, 0, true);
  s = recordTimedResult(s, 's1', timed('gold', 12));
  s = recordTimedResult(s, 'd1', timed('diamond', 20));
  const items = ids.map((id) => ({ id, learnerMoves: 4 }));
  return { s, items };
}

describe('auto mode', () => {
  it('has the marks the test world assumes', () => {
    const { s } = world();
    assert.deepEqual(
      ['r1', 'y1', 'g1', 's1', 'd1'].map((id) => skillMark(s, id, 4)),
      ['red', 'yellow', 'green', 'sparkle', 'diamond'],
    );
  });

  it('takes the top of the guided order (in progress, then never tried), never diamond, and shuffles them', () => {
    const { s, items } = world();
    // in progress: y1, g1, g2, s1 (library order); never tried: r1, r2; diamond d1 is left out
    for (let seed = 1; seed < 20; seed++) {
      const four = pickAutoIds(items, s, DAY, 4, seeded(seed));
      assert.deepEqual([...four].sort(), ['g1', 'g2', 's1', 'y1']);
      const six = pickAutoIds(items, s, DAY, 100, seeded(seed));
      assert.deepEqual([...six].sort(), ['g1', 'g2', 'r1', 'r2', 's1', 'y1']);
      assert.ok(!six.includes('d1'));
    }
    const five = pickAutoIds(items, s, DAY, 5, seeded(3));
    assert.equal(five.filter((id) => id === 'r1' || id === 'r2').length, 1, 'only one never-tried puzzle fits');
  });

  it('really shuffles the chosen puzzles', () => {
    const { s, items } = world();
    const firsts = new Set(Array.from({ length: 40 }, (_, i) => pickAutoIds(items, s, DAY, 3, seeded(i + 1))[0]));
    assert.ok(firsts.size > 1);
    assert.ok(
      [...firsts].every((id) => ['y1', 'g1', 'g2'].includes(id)),
      'always from the top three',
    );
  });

  it('skips puzzles that have no attempts left today or no line to solve', () => {
    const w = world();
    const s = recordAttemptStart(recordAttemptStart(w.s, 'y1', DAY), 'y1', DAY);
    const items = w.items.map((it) => (it.id === 'r2' ? { ...it, learnerMoves: 0 } : it));
    const ids = pickAutoIds(items, s, DAY, 10, seeded(1));
    assert.ok(!ids.includes('y1'));
    assert.ok(!ids.includes('r2'));
    assert.deepEqual([...ids].sort(), ['g1', 'g2', 'r1', 's1']);
  });

  it('moves on to the next puzzle only once the current one has no attempts left', () => {
    const { s: s0, items } = world();
    const byId = new Map(items.map((it) => [it.id, it]));
    const plan = { ids: ['r1', 'y1', 'g1'] };
    assert.equal(nextAutoIndex(plan, 0, s0, byId, DAY), 0);
    const one = recordAttemptStart(s0, 'r1', DAY);
    assert.equal(nextAutoIndex(plan, 0, one, byId, DAY), 0, 'one attempt left: stay on it');
    const two = recordAttemptStart(one, 'r1', DAY);
    assert.equal(nextAutoIndex(plan, 0, two, byId, DAY), 1, 'both used: next puzzle');
    const all = ['y1', 'g1'].reduce((s, id) => recordAttemptStart(recordAttemptStart(s, id, DAY), id, DAY), two);
    assert.equal(nextAutoIndex(plan, 0, all, byId, DAY), null, 'everything used up: done');
  });

  it('says where the player is in the set and what Next will do', () => {
    const { s: s0, items } = world();
    const byId = new Map(items.map((it) => [it.id, it]));
    const plan = { ids: ['r1', 'y1', 'g1'], index: 0 };
    let st = autoStatus(plan, s0, byId, DAY);
    assert.deepEqual([st.position, st.total, st.left], [1, 3, 2]);
    assert.equal(autoText(st), 'Auto 1 of 3 · 2 to go');
    const one = recordAttemptStart(s0, 'r1', DAY);
    assert.equal(autoStatus(plan, one, byId, DAY).nextLabel, 'Next attempt ›');
    const two = recordAttemptStart(one, 'r1', DAY);
    assert.equal(autoStatus(plan, two, byId, DAY).nextLabel, 'Next puzzle ›');
    st = autoStatus({ ...plan, index: 2 }, recordAttemptStart(recordAttemptStart(s0, 'g1', DAY), 'g1', DAY), byId, DAY);
    assert.deepEqual([st.position, st.left, st.nextLabel], [3, 0, 'Finish']);
  });
});
