import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { boardDims, parseSgf } from '../../src/core/sgf/parser';
import { validateSgf } from '../../src/core/sgf/validate';
import { solutionDiagram } from '../../src/domain/study/diagram';
import { StudyEngine } from '../../src/domain/study/engine';
import { enumerateLines, hasSecondSide, learnerDepth } from '../../src/domain/study/lines';
import { ogsToSgf, sgfToOgs } from '../../src/ogs/convert';

// A is right and solves the puzzle at once; four more moves show how the game might continue
const line = (end: string) =>
  `(;GM[1]SZ[9]PL[B]LB[cc:A][gg:B](;B[cc]TE[1]${end}C[Correct!];W[dd];B[ee];W[ff];B[fg])(;B[gg];W[cc]BM[1]))`;
const SGF = line('GFEND[1]');
const at = (x: number, y: number) => ({ x, y });

describe('a move that ends the line before the tree does (GFEND)', () => {
  it('solves the puzzle there, with no reply and no further hint', () => {
    for (const mode of ['unguided', 'guided'] as const) {
      const e = new StudyEngine(SGF, mode);
      assert.equal(e.play(at(2, 2), { deferReply: true }), 'solved');
      assert.equal(e.replyPending, false);
      assert.equal(e.snap.status, 'solved');
      assert.equal(e.snap.board.get(at(3, 3)), null);
      assert.deepEqual(e.bookMoves(), []);
    }
    assert.equal(new StudyEngine(SGF, 'unguided').play(at(6, 6)), 'wrong');
  });

  it('is one line of one move for Skillbuilder and the speed score', () => {
    const root = parseSgf(SGF);
    assert.deepEqual(enumerateLines(root, boardDims(root), 'B').leaves, ['B:cc']);
    assert.equal(learnerDepth(SGF), 1);
    assert.equal(new StudyEngine(SGF, 'unguided').parMs(), 11000);
    assert.equal(hasSecondSide(SGF), false);
  });

  it('can be walked to its end in explore mode, and the paper answer numbers it all', () => {
    const e = new StudyEngine(SGF, 'explore');
    let n = 0;
    while (e.forward()) n++;
    assert.equal(n, 5);
    assert.equal(e.snap.board.get(at(5, 6)), 'B');
    const root = parseSgf(SGF);
    assert.equal(solutionDiagram(root, boardDims(root)).numbers.length, 5);
  });

  it('is the opt-in: TE alone in the middle of a line still plays on', () => {
    const e = new StudyEngine(line(''), 'unguided');
    assert.equal(e.play(at(2, 2)), 'ok');
    assert.equal(e.snap.board.get(at(3, 3)), 'W');
    assert.equal(learnerDepth(line('')), 3);
  });

  it('is valid, and survives OGS', () => {
    const v = validateSgf(SGF);
    assert.deepEqual([v.errors, v.warnings], [[], []]);
    assert.match(ogsToSgf(sgfToOgs(SGF, { title: 'x' }).data).sgf, /GFEND\[1\]/);
  });
});
