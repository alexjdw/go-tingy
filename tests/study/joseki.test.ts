import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { StudyEngine } from '../../src/domain/study/engine';
import { hasSecondSide } from '../../src/domain/study/lines';
import { pt } from '../lib/helpers';

// A joseki: B pd, W qf, B qc, W rc.  (one line, then a branch for White's second move)
const JOSEKI = '(;GM[1]SZ[19];B[pd];W[qf];B[qc](;W[rc])(;W[pc]))';
const ONE_MOVE = '(;GM[1]SZ[19]PL[B]AB[aa][bb]AW[ab];B[ac])';

/** Play a replay out the way the screen does, one stone at a time. */
const finishReplay = (e: StudyEngine) => {
  while (e.phase === 'replay') e.replayStep();
};

describe('joseki mode: playing the second side', () => {
  it('the first side is the puzzle as usual', () => {
    const e = new StudyEngine(JOSEKI, 'unguided', { side: 'first' });
    assert.equal(e.playerColor, 'B');
    assert.equal(e.snap.toPlay, 'B');
    assert.equal(e.phase, 'play');
    assert.equal(e.play(pt('pd')), 'ok');
    assert.equal(e.snap.board.get(pt('qf')), 'W', 'White answers');
  });

  it('the second side starts after move 1, with you as the other color', () => {
    const e = new StudyEngine(JOSEKI, 'unguided', { side: 'second' });
    assert.equal(e.playerColor, 'W');
    assert.equal(e.phase, 'replay');
    assert.equal(e.snap.board.get(pt('pd')), null, 'nothing yet: the move is played during the replay');
    finishReplay(e);
    assert.equal(e.phase, 'play');
    assert.equal(e.snap.board.get(pt('pd')), 'B', 'move 1 was played for you');
    assert.equal(e.snap.toPlay, 'W');
    assert.equal(e.mistakes, 0);
  });

  it('then plays through from White, with Black answering', () => {
    const e = new StudyEngine(JOSEKI, 'unguided', { side: 'second' });
    finishReplay(e);
    assert.equal(e.play(pt('aa')), 'wrong');
    assert.equal(e.play(pt('qf')), 'ok');
    assert.equal(e.snap.board.get(pt('qc')), 'B', 'Black answers');
    assert.equal(e.play(pt('rc')), 'solved');
    assert.equal(e.mistakes, 1);
  });

  it('keeps the same flipped colors when asked to', () => {
    const e = new StudyEngine(JOSEKI, 'unguided', { side: 'second', flipped: true });
    assert.equal(e.flipped, true);
    assert.equal(e.playerColor, 'B', 'flipped: the first color is white, so the second side is black');
    finishReplay(e);
    assert.equal(e.snap.board.get(pt('pd')), 'W');
  });

  it('is not offered for a puzzle with no reply to the first move', () => {
    assert.equal(hasSecondSide(JOSEKI), true);
    assert.equal(hasSecondSide(ONE_MOVE), false);
    assert.equal(hasSecondSide('not sgf'), false);
  });

  it('does not change free exploration', () => {
    const e = new StudyEngine(JOSEKI, 'explore', { side: 'second' });
    assert.equal(e.phase, 'play');
    assert.equal(e.snap.toPlay, 'B');
  });
});
