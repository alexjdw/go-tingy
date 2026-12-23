import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Board } from '../../src/core/go/board';
import { addMove, insertWarning } from '../../src/core/sgf/insert';
import { type SgfNode, nodeMove, parseSgf, toSgf } from '../../src/core/sgf/parser';

const dims = { cols: 9, rows: 9 };

/** The position after `node`: every move on the way to it played. */
function positionAfter(node: SgfNode): Board {
  const path: SgfNode[] = [];
  for (let n: SgfNode | null = node; n; n = n.parent) path.unshift(n);
  let board = new Board(dims.cols, dims.rows);
  for (const n of path) {
    const m = nodeMove(n, dims);
    if (m) board = board.play(m.point, m.color)?.board ?? board;
  }
  return board;
}

describe('insert mode', () => {
  it('puts the new move between the node and the moves after it', () => {
    const root = parseSgf('(;GM[1]SZ[9];B[dd];W[ee];B[ff])');
    const first = root.children[0];
    const { node, created } = addMove(first, 'W', 'cc', true);
    assert.ok(created);
    assert.equal(toSgf(root), '(;GM[1]SZ[9];B[dd];W[cc];W[ee];B[ff])');
    assert.equal(first.children.length, 1);
    assert.equal(node.children[0].parent, node, 'the old continuation hangs under the new move');
    assert.equal(node.parent, first);
  });

  it('moves every branch after the node, with what is under them', () => {
    const root = parseSgf('(;GM[1]SZ[9];B[dd](;W[ee];B[ff])(;W[gg]))');
    const { node } = addMove(root.children[0], 'W', 'cc', true);
    assert.equal(toSgf(root), '(;GM[1]SZ[9];B[dd];W[cc](;W[ee];B[ff])(;W[gg]))');
    assert.deepEqual(
      node.children.map((c) => c.parent === node),
      [true, true],
    );
  });

  it('adds a branch beside the others when insert is off', () => {
    const root = parseSgf('(;GM[1]SZ[9];B[dd];W[ee])');
    addMove(root.children[0], 'W', 'cc', false);
    assert.equal(toSgf(root), '(;GM[1]SZ[9];B[dd](;W[ee])(;W[cc]))');
  });

  it('finds a move that is already a next move instead of making it twice, also when inserting', () => {
    const root = parseSgf('(;GM[1]SZ[9];B[dd];W[ee])');
    const before = toSgf(root);
    const { node, created } = addMove(root.children[0], 'W', 'ee', true);
    assert.ok(!created);
    assert.equal(node, root.children[0].children[0]);
    assert.equal(toSgf(root), before);
  });

  it('inserts at the root and at the end of a line', () => {
    const root = parseSgf('(;GM[1]SZ[9];B[dd])');
    addMove(root, 'B', 'aa', true);
    assert.equal(toSgf(root), '(;GM[1]SZ[9];B[aa];B[dd])');
    const end = root.children[0].children[0];
    addMove(end, 'W', 'bb', true);
    assert.equal(toSgf(root), '(;GM[1]SZ[9];B[aa];B[dd];W[bb])');
  });

  it('warns only when the move after the inserted one has the same color', () => {
    const line = '(;GM[1]SZ[9];B[dd];W[ee];B[ff])';
    const black = addMove(parseSgf(line).children[0], 'B', 'cc', true); // B[cc] is followed by W[ee]
    assert.equal(insertWarning(black.node, positionAfter(black.node), dims), '');
    const white = addMove(parseSgf(line).children[0], 'W', 'cc', true); // W[cc] is followed by W[ee]
    assert.match(insertWarning(white.node, positionAfter(white.node), dims), /White too/);
    const root = parseSgf(line);
    const tail = addMove(root.children[0].children[0].children[0], 'W', 'gg', true); // the end of the line
    assert.equal(insertWarning(tail.node, positionAfter(tail.node), dims), '');
  });

  it('counts the moves that can no longer be played because the point is taken', () => {
    const root = parseSgf('(;GM[1]SZ[9];B[dd];W[ee](;B[ff])(;B[gg]))');
    const { node } = addMove(root.children[0], 'W', 'ff', true); // W takes ff, which B[ff] was going to play
    const text = insertWarning(node, positionAfter(node), dims);
    assert.match(text, /1 later move can no longer be played/);
  });
});
