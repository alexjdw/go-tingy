import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addedAt, nextAddedOrder, sortByAdded } from '../../src/data/added';

const ids = (xs: { id: string }[]) => xs.map((p) => p.id);
const items = [
  { id: 'sample-capture-1' },
  { id: 'c-1700000000500-0-ab12' },
  { id: 'c-1700000000100' },
  { id: 'c-1700000000500-1-cd34' },
];

describe('date added', () => {
  it('reads the time from the id of a puzzle the player made or imported', () => {
    assert.equal(addedAt({ id: 'c-1700000000100' }), 1700000000100);
    assert.equal(addedAt({ id: 'c-1700000000500-0-ab12' }), 1700000000500);
    assert.equal(addedAt({ id: 'sample-capture-1' }), 0);
    assert.equal(addedAt({ id: 'c-1-a' }), 0);
  });

  it('sorts newest or oldest first; equal times keep their order; library order is untouched', () => {
    assert.deepEqual(ids(sortByAdded(items, 'library')), ids(items));
    assert.deepEqual(ids(sortByAdded(items, 'newest')), [
      'c-1700000000500-0-ab12',
      'c-1700000000500-1-cd34',
      'c-1700000000100',
      'sample-capture-1',
    ]);
    assert.deepEqual(ids(sortByAdded(items, 'oldest')), [
      'sample-capture-1',
      'c-1700000000100',
      'c-1700000000500-0-ab12',
      'c-1700000000500-1-cd34',
    ]);
  });

  it('cycles through the orders', () => {
    assert.deepEqual(
      [nextAddedOrder('library'), nextAddedOrder('newest'), nextAddedOrder('oldest')],
      ['newest', 'oldest', 'library'],
    );
  });
});
