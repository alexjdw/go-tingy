import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { boardDims, parseSgf } from '../../src/core/sgf/parser';
import { layoutTree } from '../../src/domain/study/treeLayout';
import { StudyEngine } from '../../src/domain/study/engine';

/** after Black's move Black and White both pass (new marks), then White answers and Black finishes */
const AFTER_MOVE = '(;GM[1]SZ[9]PL[B];B[dd]TR[cc];W[];B[]TR[ee]C[Look here];W[ff];B[gg]TE[1])';
/** White's reply is followed by the double pass, then it is Black's turn again */
const AFTER_REPLY = '(;GM[1]SZ[9]PL[B];B[dd];W[ff]TR[cc];B[];W[]TR[ee]C[Look here];B[gg]TE[1])';
const P = (x: number, y: number) => ({ x, y });
const kinds = (e: StudyEngine) => e.markup().map((m) => `${m.kind}${m.point.x}${m.point.y}`);

describe('a double pass in the study engine', () => {
  it('after the player’s move: the passes are one step, then the opponent answers', () => {
    const e = new StudyEngine(AFTER_MOVE, 'unguided');
    assert.equal(e.play(P(3, 3), { deferReply: true }), 'ok');
    assert.deepEqual(kinds(e), ['TR22'], 'the move’s own marks first');
    assert.equal(e.playReply(), 'ok');
    assert.deepEqual(kinds(e), ['TR44'], 'the passes cleared the marks and set their own');
    assert.equal(e.comment(), 'Look here');
    assert.equal(e.snap.toPlay, 'W');
    assert.equal(e.snap.board.get(P(3, 3)), 'B', 'no stone was added or taken away');
    assert.ok(e.replyPending && e.afterDoublePass);
    assert.equal(e.playReply(), 'ok');
    assert.equal(e.snap.board.get(P(5, 5)), 'W');
    assert.equal(e.snap.toPlay, 'B');
    assert.ok(!e.replyPending);
    assert.equal(e.play(P(6, 6)), 'solved');
  });

  it('after the reply: it is played by itself and the player moves next with the new marks showing', () => {
    const e = new StudyEngine(AFTER_REPLY, 'unguided');
    assert.equal(e.play(P(3, 3), { deferReply: true }), 'ok');
    assert.equal(e.playReply(), 'ok');
    assert.deepEqual(kinds(e), ['TR22']);
    assert.ok(e.replyPending, 'the double pass follows');
    assert.equal(e.playReply(), 'ok');
    assert.deepEqual(kinds(e), ['TR44']);
    assert.equal(e.snap.toPlay, 'B');
    assert.ok(!e.replyPending);
    assert.equal(e.play(P(6, 6)), 'solved');
  });

  it('plays through at once when the screen does not wait for the reply', () => {
    const e = new StudyEngine(AFTER_REPLY, 'unguided');
    assert.equal(e.play(P(3, 3)), 'ok');
    assert.deepEqual(kinds(e), ['TR44']);
    assert.equal(e.snap.toPlay, 'B');
    assert.equal(e.play(P(6, 6)), 'solved');
  });

  it('undo takes back the player’s move and everything the engine did after it', () => {
    for (const sgf of [AFTER_MOVE, AFTER_REPLY]) {
      const e = new StudyEngine(sgf, 'unguided');
      e.play(P(3, 3));
      while (e.replyPending) e.playReply();
      e.undo();
      assert.equal(e.snap.node, e.root, sgf);
      assert.equal(e.snap.toPlay, 'B');
      assert.equal(e.snap.board.get(P(3, 3)), null);
    }
  });

  it('explore steps over both passes at once, forwards and back', () => {
    const e = new StudyEngine(AFTER_MOVE, 'explore');
    assert.ok(e.forward());
    assert.ok(e.forward());
    assert.deepEqual(kinds(e), ['TR44']);
    assert.equal(e.snap.toPlay, 'W');
    assert.ok(e.back());
    assert.deepEqual(kinds(e), ['TR22']);
    assert.ok(e.forward() && e.forward());
    assert.equal(e.snap.board.get(P(5, 5)), 'W');
    assert.ok(e.back());
    assert.deepEqual(kinds(e), ['TR44'], 'back from the move after goes to the end of the double pass');
    assert.ok(e.back());
    assert.deepEqual(kinds(e), ['TR22']);
  });

  it('is one move on the tree picture', () => {
    const root = parseSgf(AFTER_MOVE);
    const layout = layoutTree(root, boardDims(root));
    // the start, Black's move, the double pass, White's reply, Black's move
    assert.equal(layout.nodes.length, 5);
    const first = root.children[0].children[0];
    const last = first.children[0];
    assert.equal(layout.at.get(first), layout.at.get(last), 'both passes are the same picture');
    assert.ok(layout.at.get(last)!.double);
    assert.equal(layout.at.get(last)!.depth, 2);
    assert.equal(layout.at.get(last.children[0])!.depth, 3, 'what follows is one column on');
    assert.equal(layout.cols, 5, 'a column per step');
  });
});
