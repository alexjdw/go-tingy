import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MARGIN, fitWidth, gridGeometry } from '../../src/core/go/viewport';
import { NO_OPEN_EDGES } from '../../src/core/sgf/parser';

const view = (cols: number, rows: number) => ({ x0: 0, y0: 0, x1: cols - 1, y1: rows - 1 });

describe('fitWidth', () => {
  it('keeps the full width when the picture is short enough', () => {
    assert.equal(fitWidth(view(19, 9), 500, 900), 500);
    assert.equal(fitWidth(view(19, 19), 500, 900), 500);
  });

  it('narrows a tall picture so it is no taller than the room it has', () => {
    const v = view(9, 19);
    const w = fitWidth(v, 560, 500);
    assert.ok(w < 560);
    const { height } = gridGeometry(v, { cols: 19, rows: 19 }, NO_OPEN_EDGES, w);
    assert.ok(Math.abs(height - 500) < 0.001, `height ${height}`);
  });

  it('never goes below the minimum, nor above the width it was given', () => {
    assert.equal(fitWidth(view(5, 19), 560, 100), 220);
    assert.equal(fitWidth(view(5, 19), 150, 100), 150);
    assert.ok(MARGIN > 0);
  });
});
