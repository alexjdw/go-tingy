import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fingerprint } from '../../src/core/sgf/fingerprint';
import { parseSgf } from '../../src/core/sgf/parser';

describe('telling whether something edited has changed', () => {
  it('ignores the order of keys, and empty or missing text', () => {
    assert.equal(fingerprint({ a: 1, b: { c: 'x', d: '' } }), fingerprint({ b: { c: 'x', e: undefined }, a: 1 }));
    assert.notEqual(fingerprint({ list: [1, 2] }), fingerprint({ list: [2, 1] }));
  });

  it('reads a game tree, parent links and all, and sees a change deep in it', () => {
    const tree = parseSgf('(;GM[1]SZ[9];B[ee](;W[cc])(;W[gg]C[no]))');
    const before = fingerprint(tree);
    const leaf = tree.children[0].children[1];
    leaf.props.TE = ['1'];
    assert.notEqual(fingerprint(tree), before);
    delete leaf.props.TE;
    assert.equal(fingerprint(tree), before);
  });
});
