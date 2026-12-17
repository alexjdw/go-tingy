import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { copyPosition, emptyPosition, readPosition, writePosition } from '../../src/core/quiz/position';

describe('question positions', () => {
  it('are written without moves and read back the same', () => {
    const sgf = writePosition({
      ...emptyPosition(),
      dims: { cols: 9, rows: 7 },
      open: { top: false, right: true, bottom: true, left: false },
      black: [{ x: 2, y: 2 }],
      white: [{ x: 3, y: 3 }],
      marks: { TR: ['cc'], LB: ['dd:A'], GFX: ['arrow:cc:ee'] },
    });
    assert.ok(!sgf.includes(';B['));
    const p = readPosition(sgf)!;
    assert.deepEqual(p.dims, { cols: 9, rows: 7 });
    assert.equal(p.open.right, true);
    assert.deepEqual([p.black, p.white], [[{ x: 2, y: 2 }], [{ x: 3, y: 3 }]]);
    assert.deepEqual(p.marks, { TR: ['cc'], LB: ['dd:A'], GFX: ['arrow:cc:ee'] });
  });

  it('leave out what no longer fits a smaller board', () => {
    const sgf = writePosition({
      ...emptyPosition(),
      dims: { cols: 5, rows: 5 },
      black: [
        { x: 1, y: 1 },
        { x: 8, y: 1 },
      ],
      marks: { SQ: ['bb', 'ii'], LB: ['ii:A'] },
    });
    const p = readPosition(sgf)!;
    assert.deepEqual(p.black, [{ x: 1, y: 1 }]);
    assert.deepEqual(p.marks, { SQ: ['bb'] });
  });

  it('are copied from a puzzle without its moves and comments', () => {
    const copy = copyPosition('(;GM[1]SZ[9]PL[B]C[Play]AB[cc]AW[gg]TR[cc](;B[ee]TE[1]))')!;
    assert.ok(!copy.includes('ee') && !copy.includes('Play') && !copy.includes('PL'));
    assert.deepEqual(readPosition(copy)!.marks, { TR: ['cc'] });
  });

  it('can be cropped to what the puzzle shows, with the marks moved along and the cut sides open', () => {
    const puzzle = '(;GM[1]SZ[19]AB[qq]AW[rr]TR[qq]LB[rr:A:B]GFX[arrow:qq:rr][black:ss](;B[pp]TE[1]))';
    const p = readPosition(copyPosition(puzzle, true)!)!;
    assert.ok(p.dims.cols < 19 && p.dims.rows < 19);
    assert.deepEqual(p.open, { left: true, top: true, right: false, bottom: false });
    const dx = 19 - p.dims.cols;
    const dy = 19 - p.dims.rows;
    assert.deepEqual(p.black, [{ x: 16 - dx, y: 16 - dy }]);
    const at = (x: number, y: number) => String.fromCharCode(97 + x - dx) + String.fromCharCode(97 + y - dy);
    assert.deepEqual(p.marks, {
      TR: [at(16, 16)],
      LB: [`${at(17, 17)}:A:B`],
      GFX: [`arrow:${at(16, 16)}:${at(17, 17)}`, `black:${at(18, 18)}`],
    });
  });

  it('keep a board whole when it is not cropped, and one the puzzle already shows whole', () => {
    assert.equal(readPosition(copyPosition('(;GM[1]SZ[19]AB[qq])')!)!.dims.cols, 19);
    for (const sgf of ['(;GM[1]SZ[13:9]AB[bb])', '(;GM[1]SZ[9]OE[R]AB[bb])', '(;GM[1]SZ[19])'])
      assert.equal(copyPosition(sgf, true), copyPosition(sgf), sgf);
  });

  it('are null for text that is not SGF', () => {
    assert.equal(readPosition('nonsense'), null);
    assert.equal(copyPosition(''), null);
  });
});
