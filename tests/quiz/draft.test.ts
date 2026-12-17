import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { QuizCategory } from '../../src/core/quiz/categories';
import {
  buildQuestion,
  changedCategories,
  duplicatePosition,
  joinCategory,
  moveChoice,
  titleFrom,
  toggleMembership,
} from '../../src/core/quiz/draft';

const cat = (id: string, items: string[]): QuizCategory => ({ id, name: id, items, updatedAt: 1 });

describe('editing a question', () => {
  const choices = [{ id: 'a', position: '(;SZ[9])', text: 'x', correct: true as const }, { id: 'b' }];

  it('moves choices, and stops at the ends', () => {
    assert.deepEqual(
      moveChoice(choices, 'b', -1).map((c) => c.id),
      ['b', 'a'],
    );
    assert.equal(moveChoice(choices, 'a', -1), choices);
  });

  it('duplicates a position into a new choice below', () => {
    assert.deepEqual(duplicatePosition(choices, 'a', 'n')[1], { id: 'n', position: '(;SZ[9])' });
    assert.equal(duplicatePosition(choices, 'b'), choices);
  });

  it('saves a cleaned question and keeps the rest of the puzzle', () => {
    const was = { id: 'q', title: 'Old', sgf: '(;SZ[9])', collection: 'Words' };
    const p = buildQuestion(was, 'q', { title: ' ', main: '', quiz: { prompt: ' Why? ', choices } });
    assert.deepEqual([p.title, p.sgf, p.collection, p.quiz?.prompt], ['Why?', '', 'Words', 'Why?']);
  });

  it('names a question after the start of what it asks', () => {
    assert.equal(titleFrom('  '), 'Untitled');
    assert.equal(titleFrom('a'.repeat(100)).length, 60);
  });
});

describe('editing categories', () => {
  it('joins a category by name, making it only once', () => {
    const made = joinCategory([], 'Attachments', 'q', 5, 'k');
    assert.deepEqual(made, [{ id: 'k', name: 'Attachments', items: ['q'], updatedAt: 5 }]);
    assert.deepEqual(joinCategory(made, 'attachments', 'q', 9), made);
    assert.deepEqual(joinCategory(made, 'attachments', 'r', 9)[0].items, ['q', 'r']);
  });

  it('says nothing changed after a change is taken back', () => {
    const before = [cat('a', ['p'])];
    const there = toggleMembership(before, 'a', 'q', 5);
    assert.deepEqual(changedCategories(before, there)?.[0].items, ['p', 'q']);
    assert.equal(changedCategories(before, toggleMembership(there, 'a', 'q', 6)), undefined);
  });

  it('drops a new category that was left empty', () => {
    const draft = joinCategory([], 'New', 'q', 5, 'k');
    assert.equal(changedCategories([], toggleMembership(draft, 'k', 'q', 6)), undefined);
  });
});
