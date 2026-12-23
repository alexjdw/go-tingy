import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addDoublePass, doublePassEnd, doublePassStart, inDoublePass } from '../../src/core/sgf/doublePass';
import { boardDims, parseSgf, toSgf } from '../../src/core/sgf/parser';
import { validateSgf } from '../../src/core/sgf/validate';

const SGF = '(;GM[1]SZ[9]PL[B]AB[aa];B[dd]TR[cc];W[];B[]C[new marks];W[ff])';

describe('double pass', () => {
  it('is two ordinary pass nodes, found as one step', () => {
    const root = parseSgf(SGF);
    const dims = boardDims(root);
    const first = root.children[0].children[0];
    const last = first.children[0];
    assert.equal(doublePassEnd(first, dims), last);
    assert.equal(doublePassStart(last, dims), first);
    assert.ok(inDoublePass(first, dims) && inDoublePass(last, dims));
    assert.ok(!inDoublePass(root.children[0], dims), 'the move before is not part of it');
    assert.equal(doublePassEnd(root.children[0], dims), null);
  });

  it('needs two passes of different colors, one after the other', () => {
    const dims = { cols: 9, rows: 9 };
    const same = parseSgf('(;SZ[9];B[dd];W[];W[])').children[0].children[0];
    assert.equal(doublePassEnd(same, dims), null);
    const lone = parseSgf('(;SZ[9];B[dd];W[];B[ee])').children[0].children[0];
    assert.equal(doublePassEnd(lone, dims), null);
  });

  it('is valid SGF with no warning about passes (a node never has both colors)', () => {
    const v = validateSgf(SGF);
    assert.deepEqual(v.errors, []);
    assert.ok(!v.warnings.includes('Contains passes'));
    assert.ok(validateSgf('(;GM[1]SZ[9];B[dd];W[])').warnings.includes('Contains passes'), 'a lone pass still warns');
  });

  it('is added by the Editor as two nodes, the same side to move afterwards, and reused', () => {
    const root = parseSgf('(;GM[1]SZ[9];B[dd])');
    const dims = boardDims(root);
    const at = root.children[0];
    const end = addDoublePass(at, 'W');
    assert.equal(toSgf(root), '(;GM[1]SZ[9];B[dd];W[];B[])');
    assert.equal(doublePassStart(end, dims), end.parent);
    assert.equal(addDoublePass(at, 'W'), end, 'asking again finds the same nodes');
    assert.equal(at.children.length, 1);
  });
});
