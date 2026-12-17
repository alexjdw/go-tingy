import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sourceOf } from '../../src/core/sgf/source';

describe('where a puzzle came from', () => {
  it('reads the source or the copyright notice, and nothing else', () => {
    assert.equal(sourceOf('(;GM[1]SO[https://online-go.com/puzzle/45];B[aa])'), 'https://online-go.com/puzzle/45');
    assert.equal(sourceOf('(;GM[1]CP[(c) Some Site];B[aa])'), '(c) Some Site');
    assert.equal(sourceOf('(;GM[1];B[aa])'), null);
    assert.equal(sourceOf('not sgf'), null);
  });
});
