import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type QuizCategory,
  addCategory,
  categoriesOf,
  categoryPuzzles,
  mergeCategories,
  moveItem,
  parseCategories,
  removePuzzles,
  setMembership,
} from '../../src/core/quiz/categories';

const cat = (id: string, items: string[], updatedAt = 1): QuizCategory => ({ id, name: id, items, updatedAt });

describe('quiz categories', () => {
  it('are added once per name, whatever its case', () => {
    const list = addCategory([], ' Attachments ', 5, 'x');
    assert.deepEqual(list, [{ id: 'x', name: 'Attachments', items: [], updatedAt: 5 }]);
    assert.equal(addCategory(list, 'attachments'), list);
    assert.equal(addCategory(list, '  '), list);
  });

  it('can each hold the same puzzle, which goes last where it is new', () => {
    const list = setMembership([cat('a', ['p', 'q']), cat('b', ['r']), cat('c', ['p'])], 'p', ['a', 'b'], 9);
    assert.deepEqual(
      list.map((c) => [c.items, c.updatedAt]),
      [
        [['p', 'q'], 1],
        [['r', 'p'], 9],
        [[], 9],
      ],
    );
    assert.deepEqual(
      categoriesOf(list, 'p').map((c) => c.id),
      ['a', 'b'],
    );
  });

  it('move a puzzle easier or harder, stepping over ids with no puzzle', () => {
    const list = [cat('a', ['p', 'gone', 'q'])];
    const alive = (id: string) => id !== 'gone';
    assert.deepEqual(moveItem(list, 'a', 'q', -1, alive)[0].items, ['q', 'p', 'gone']);
    assert.deepEqual(moveItem(list, 'a', 'p', 1, alive)[0].items, ['gone', 'q', 'p']);
    assert.equal(moveItem(list, 'a', 'p', -1, alive)[0], list[0]);
  });

  it('lose deleted puzzles without counting as changed', () => {
    const list = [cat('a', ['p', 'q']), cat('b', ['p']), cat('c', ['r'])];
    const next = removePuzzles(list, ['p']);
    assert.deepEqual(
      next.map((c) => c.items),
      [['q'], [], ['r']],
    );
    assert.deepEqual(
      next.map((c) => c.updatedAt),
      [1, 1, 1],
    );
    assert.equal(removePuzzles(list, ['nobody']), list);
  });

  it('list their puzzles easiest first, skipping ids with none', () => {
    const found = categoryPuzzles(cat('a', ['q', 'gone', 'p']), [{ id: 'p' }, { id: 'q' }]);
    assert.deepEqual(
      found.map((p) => p.id),
      ['q', 'p'],
    );
  });

  it('are read from storage without the damaged entries', () => {
    const raw = [{ id: 'a', name: 'A', items: ['p', 'p', 3] }, { name: 'no id' }, null];
    assert.deepEqual(parseCategories(raw), [{ id: 'a', name: 'A', items: ['p'], updatedAt: 0 }]);
    assert.deepEqual(parseCategories('x'), []);
  });
});

describe('merging categories of two devices', () => {
  it('keeps all of them, and of one the copy changed later', () => {
    const merged = mergeCategories([cat('a', ['p'], 8), cat('b', [])], [cat('a', ['q'], 3), cat('c', [])]);
    assert.deepEqual(
      merged.map((c) => c.id),
      ['a', 'b', 'c'],
    );
    assert.deepEqual(merged[0].items, ['p']);
  });

  it('joins categories made under one name on two devices, and stays joined', () => {
    const here = { id: 'qc-1', name: 'Shapes', items: ['p', 'q'], updatedAt: 3 };
    const there = { id: 'qc-2', name: 'shapes ', items: ['r', 'q'], updatedAt: 8 };
    const merged = mergeCategories([here], [there]);
    assert.deepEqual(merged, [{ id: 'qc-1', name: 'shapes ', items: ['r', 'q', 'p'], updatedAt: 8 }]);
    // each device merging its old copy with the joined one ends up with the same
    for (const old of [here, there]) assert.deepEqual(mergeCategories([old], merged)[0], merged[0]);
    assert.deepEqual(mergeCategories([here], [there], { 'qc-2': 9 }), [here]);
  });

  it('keeps the puzzles of both copies of the same moment, so that devices agree', () => {
    const merged = mergeCategories([cat('a', ['p', 'q'], 5)], [cat('a', ['r', 'p'], 5)]);
    assert.deepEqual(merged[0].items, ['r', 'p', 'q']);
    assert.deepEqual(mergeCategories(merged, [cat('a', ['p', 'q'], 5)])[0].items.sort(), ['p', 'q', 'r']);
  });

  it('takes deleted puzzles out of the winning copy', () => {
    const merged = mergeCategories([cat('a', ['p', 'q'], 8)], [cat('a', ['p'], 3)], { p: 5 });
    assert.deepEqual(merged[0].items, ['q']);
  });
});
