import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { REPLY_DELAY_MS, StudyEngine } from '../../src/study/engine';
import { TimedRun } from '../../src/study/timed';
import { LEARNER, XXQJ1, clock, pt } from '../lib/helpers';

// the book line of XXQJ1: the learner (White) plays LEARNER, Black answers with REPLIES between the moves
const REPLIES = ['ki', 'hl', 'jh', 'kk', 'ij'];

describe('the opponent reply after a short pause', () => {
  it('waits 200 ms between the player stone and the reply', () => {
    assert.equal(REPLY_DELAY_MS, 200);
  });

  it('a deferred reply is not on the board until playReply()', () => {
    const e = new StudyEngine(XXQJ1(), 'unguided');
    assert.equal(e.play(pt(LEARNER[0]), { deferReply: true }), 'ok');
    assert.equal(e.replyPending, true);
    assert.equal(e.snap.board.get(pt(LEARNER[0])), 'W', 'the player stone is there');
    assert.equal(e.snap.board.get(pt(REPLIES[0])), null, 'the reply is not');
    assert.equal(e.play(pt(LEARNER[1]), { deferReply: true }), 'illegal', 'no move while the reply is waiting');

    assert.equal(e.playReply(), 'ok');
    assert.equal(e.replyPending, false);
    assert.equal(e.snap.board.get(pt(REPLIES[0])), 'B');
    assert.equal(e.snap.toPlay, 'W', 'back to the learner');
    assert.equal(e.playReply(), 'none', 'nothing left to play');
  });

  it('ends in the same position as playing without a pause', () => {
    const fast = new StudyEngine(XXQJ1(), 'unguided');
    const slow = new StudyEngine(XXQJ1(), 'unguided');
    LEARNER.forEach((m, i) => {
      const r = fast.play(pt(m));
      const d = slow.play(pt(m), { deferReply: true });
      // the last move has no reply: it is solved at once
      if (i === LEARNER.length - 1) {
        assert.equal(d, 'solved');
        assert.equal(slow.replyPending, false);
      } else {
        assert.equal(d, 'ok');
        assert.equal(slow.playReply(), 'ok');
      }
      assert.equal(r, d === 'ok' ? 'ok' : 'solved');
      assert.deepEqual(slow.snap.board, fast.snap.board);
      assert.equal(slow.snap.status, fast.snap.status);
    });
    assert.equal(slow.snap.status, 'solved');
    assert.equal(slow.mistakes, 0);
  });

  it('a reply that ends the line solves it when it is played', () => {
    // B[cc] is answered by W[dd], after which the line is over only if the reply has no children
    const e = new StudyEngine('(;SZ[19]PL[B];B[cc];W[dd]TE[1])', 'unguided');
    assert.equal(e.play(pt('cc'), { deferReply: true }), 'ok');
    assert.equal(e.snap.status, 'playing');
    assert.equal(e.playReply(), 'solved');
    assert.equal(e.snap.status, 'solved');
  });

  it('undo and restart drop a reply that has not been played', () => {
    const e = new StudyEngine(XXQJ1(), 'unguided');
    e.play(pt(LEARNER[0]), { deferReply: true });
    e.undo();
    assert.equal(e.replyPending, false);
    assert.equal(e.snap.board.get(pt(LEARNER[0])), null);
    assert.equal(e.playReply(), 'none');

    e.play(pt(LEARNER[0]), { deferReply: true });
    e.reset();
    assert.equal(e.replyPending, false);
    assert.equal(e.snap.board.get(pt(LEARNER[0])), null);
  });

  it('a wrong move is still wrong at once', () => {
    const e = new StudyEngine(XXQJ1(), 'unguided');
    assert.equal(e.play(pt('aa'), { deferReply: true }), 'wrong');
    assert.equal(e.replyPending, false);
    assert.equal(e.mistakes, 1);
  });
});

describe('timed run with a deferred reply', () => {
  it('counts each move once and solves the line when the last reply is played', () => {
    const c = clock();
    const run = new TimedRun(XXQJ1(), { now: c.now });
    run.start();
    LEARNER.forEach((m, i) => {
      c.tick(1000);
      const r = run.play(pt(m), true);
      if (i < LEARNER.length - 1) {
        assert.equal(r, 'ok');
        assert.equal(run.engine.replyPending, true);
        assert.equal(run.playReply(), 'ok');
      }
    });
    assert.equal(run.phase, 'done');
    assert.equal(run.moves, LEARNER.length);
    assert.equal(run.mistakes, 0);
  });
});
