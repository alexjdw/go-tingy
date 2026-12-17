import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addToBatch, toProblems } from '../../src/core/sgf/importer';
import { puzzleKey, sourceOf } from '../../src/core/sgf/source';

const OWN = '(;GM[1]SZ[9]PL[B]AB[cc][dc]AW[cd][dd];B[bd]TE[1])';
const OGS = '(;GM[1]SZ[9]PL[B]SO[https://online-go.com/puzzle/45]AB[cc][dc]AW[cd][dd];B[bd]TE[1])';
const COPYRIGHT = '(;GM[1]SZ[9]PL[B]CP[(c) Some Site]AB[ce][de]AW[cf][df];B[be]TE[1])';

describe('where a puzzle came from', () => {
  it('reads the source or the copyright notice, and nothing else', () => {
    assert.equal(sourceOf(OGS), 'https://online-go.com/puzzle/45');
    assert.equal(sourceOf(COPYRIGHT), '(c) Some Site');
    assert.equal(sourceOf(OWN), null);
    assert.equal(sourceOf('not sgf'), null);
  });

  it('is remembered on import as the key the puzzle came with, only for downloaded puzzles', () => {
    const entries = addToBatch(
      [],
      new Set(),
      [OWN, OGS, COPYRIGHT].map((text, i) => ({ name: `p${i}`, text })),
    );
    const [own, ogs, site] = toProblems(entries, 1);
    assert.equal(own.sourceKey, undefined);
    assert.equal(ogs.sourceKey, puzzleKey(ogs));
    assert.equal(site.sourceKey, puzzleKey(site));
  });
});
