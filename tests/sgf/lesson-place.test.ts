import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  EMPTY_CHOICE,
  collectionsFor,
  exportName,
  isChosen,
  toggleName,
  toggleNone,
  toggleRoot,
} from '../../src/core/sgf/lessonPlace';

describe('lesson collection choice', () => {
  it('nothing picked cannot go on', () => {
    assert.ok(!isChosen(EMPTY_CHOICE));
    assert.deepEqual(collectionsFor(EMPTY_CHOICE), []);
  });

  it('several collections: the first picked is the home', () => {
    let c = toggleName(EMPTY_CHOICE, 'Pearl');
    c = toggleName(c, '  Past   Lessons ');
    assert.deepEqual(collectionsFor(c), ['Pearl', 'Past Lessons']);
    c = toggleName(c, 'Pearl');
    assert.deepEqual(collectionsFor(c), ['Past Lessons']);
    assert.equal(toggleName(c, '   '), c);
  });

  it('the root alone is [null]; next to a name it adds nothing', () => {
    let c = toggleRoot(EMPTY_CHOICE);
    assert.deepEqual(collectionsFor(c), [null]);
    c = toggleName(c, 'Pearl');
    assert.deepEqual(collectionsFor(c), ['Pearl']);
  });

  it('none excludes everything else, and picking something clears it', () => {
    let c = toggleName(EMPTY_CHOICE, 'Pearl');
    c = toggleNone(c);
    assert.deepEqual(c, { names: [], root: false, none: true });
    assert.ok(isChosen(c));
    assert.deepEqual(collectionsFor(c), []);
    c = toggleRoot(c);
    assert.ok(!c.none);
    assert.deepEqual(collectionsFor(toggleNone(toggleNone(c))), []);
  });

  it('the file is named after the first collection, else the lesson', () => {
    assert.equal(exportName(toggleName(EMPTY_CHOICE, 'Pearl'), 'x'), 'Pearl');
    assert.equal(exportName(EMPTY_CHOICE, 'My lesson'), 'My lesson');
    assert.equal(exportName(EMPTY_CHOICE, '  '), 'Lesson');
  });
});
