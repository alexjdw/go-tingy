import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { canonicalSgf, sgfHash, sha256, withHash } from '../../src/core/sgf/hash';

describe('sha256', () => {
  it('matches the real SHA-256, for short, long, padding-edge and non-ASCII text', () => {
    for (const s of ['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'a'.repeat(1000), '碁 ✓ 😀 (;B[aa])'])
      assert.equal(sha256(s), createHash('sha256').update(s, 'utf8').digest('hex'), `${s.length} chars`);
  });
});

describe('puzzle hash', () => {
  const A = '(;GM[1]SZ[9]PL[B]AB[bb]AW[cc](;B[dd]TE[1])(;B[ee]BM[1]))';
  it('is the same for other spacing, property order and game name', () => {
    const b = '(;GN[Another name]AW[cc] AB[bb]\n PL[B]SZ[9]GM[1]\n (;TE[1]B[dd]) (;BM[1]B[ee]))';
    assert.equal(sgfHash(b), sgfHash(A));
  });
  it('differs when the puzzle does: a move, a stone, a mark, or the order of the branches', () => {
    const other = [
      '(;GM[1]SZ[9]PL[B]AB[bb]AW[cc](;B[dd]TE[1])(;B[ef]BM[1]))',
      '(;GM[1]SZ[9]PL[B]AB[bb]AW[cd](;B[dd]TE[1])(;B[ee]BM[1]))',
      '(;GM[1]SZ[9]PL[B]AB[bb]AW[cc]TR[bb](;B[dd]TE[1])(;B[ee]BM[1]))',
      '(;GM[1]SZ[9]PL[B]AB[bb]AW[cc](;B[ee]BM[1])(;B[dd]TE[1]))',
    ];
    for (const o of other) assert.notEqual(sgfHash(o), sgfHash(A), o);
  });
  it('falls back to ignoring spacing for text that is not an SGF, and withHash replaces a stale hash', () => {
    assert.equal(canonicalSgf('not  an\nsgf'), 'notansgf');
    const p = withHash({ sgf: A, sgfHash: 'old' });
    assert.equal(p.sgfHash, sgfHash(A));
    assert.equal(withHash(p), p, 'nothing changes when it is right already');
    assert.equal(sgfHash(A).length, 64);
  });
});
