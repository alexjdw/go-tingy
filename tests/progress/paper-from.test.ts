import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type Level, reachedPaperLevel } from '../../src/domain/progress/skill';
import { DEFAULT_SETTINGS } from '../../src/domain/settings/types';

describe('paper mode from skill', () => {
  it('has no limit by default', () => {
    assert.equal(DEFAULT_SETTINGS.paperFrom, 'any');
    for (const l of ['new', 'red', 'gold'] as Level[]) assert.ok(reachedPaperLevel(l, 'any'));
    assert.ok(reachedPaperLevel(undefined, undefined));
  });
  it('needs the level, or a stronger one', () => {
    assert.ok(!reachedPaperLevel('yellow', 'green'));
    assert.ok(reachedPaperLevel('green', 'green'));
    assert.ok(reachedPaperLevel('gold', 'silver'));
    assert.ok(!reachedPaperLevel('silver', 'gold'));
  });
  it('counts a puzzle without history as new', () => {
    assert.ok(!reachedPaperLevel(undefined, 'green'));
  });
});
