import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  GFX,
  boxPoints,
  boxShape,
  countEmpty,
  graphicsPoints,
  linePoints,
  readGraphics,
  removeArrowsAt,
  removeEyeArea,
  shade,
  shapePoints,
  toggleArrow,
  toggleCount,
  toggleEyeArea,
} from '../../src/core/sgf/graphics';
import { flipColors, parseSgf, toSgf } from '../../src/core/sgf/parser';
import { prepareSgf } from '../../src/core/sgf/normalize';
import { StudyEngine } from '../../src/domain/study/engine';

const dims = { cols: 9, rows: 9 };
const at = (x: number, y: number) => ({ x, y });

describe('counting boxes', () => {
  it('writes a box with its label, reads it back and takes it off', () => {
    const props: Record<string, string[]> = {};
    toggleCount(props, at(3, 3), at(0, 0), ' Black: eyes ', dims);
    assert.deepEqual(props[GFX], ['count:dd:aa:Black: eyes']);
    assert.deepEqual(readGraphics(props, dims).counts, [{ from: at(3, 3), to: at(0, 0), label: 'Black: eyes' }]);
    toggleCount(props, at(3, 3), at(0, 0), 'Black: eyes', dims);
    assert.equal(props[GFX], undefined);
  });

  it('gives the same box a new label instead of a second box', () => {
    const props: Record<string, string[]> = {};
    toggleCount(props, at(0, 0), at(2, 2), 'a', dims);
    toggleCount(props, at(0, 0), at(2, 2), 'b', dims);
    assert.deepEqual(props[GFX], ['count:aa:cc:b']);
    toggleCount(props, at(0, 0), at(2, 2), '', dims);
    assert.deepEqual(props[GFX], ['count:aa:cc:']);
  });

  it('counts the points with no stone, whichever corners are given', () => {
    const box = { from: at(3, 3), to: at(0, 1), label: '' };
    assert.equal(boxPoints(box).length, 12);
    const stones = new Set(['1,2', '0,3']);
    assert.equal(
      countEmpty(box, (p) => stones.has(`${p.x},${p.y}`)),
      10,
    );
  });

  it('is kept in the view, and ignores a box off the board', () => {
    const root = parseSgf('(;SZ[9]GFX[count:ee:gg:x][count:zz:aa:y])');
    assert.deepEqual(graphicsPoints(root, dims), [at(4, 4), at(6, 6)]);
  });
});

describe('board graphics in the SGF', () => {
  it('draws an arrow, and takes it off again', () => {
    const props: Record<string, string[]> = {};
    toggleArrow(props, at(0, 0), at(2, 2));
    assert.deepEqual(props[GFX], ['arrow:aa:cc']);
    assert.deepEqual(readGraphics(props, dims).arrows, [{ from: at(0, 0), to: at(2, 2) }]);
    toggleArrow(props, at(0, 0), at(2, 2));
    assert.equal(props[GFX], undefined);
    toggleArrow(props, at(1, 1), at(1, 1));
    assert.equal(props[GFX], undefined);
  });

  it('removes the arrows touching a point', () => {
    const props = { [GFX]: ['arrow:aa:cc', 'arrow:dd:aa', 'arrow:ee:ff', 'black:aa'] };
    removeArrowsAt(props, at(0, 0), dims);
    assert.deepEqual(props[GFX], ['arrow:ee:ff', 'black:aa']);
  });

  it('shades, repaints and unshades a box, keeping arrows and unknown values', () => {
    const props: Record<string, string[]> = { [GFX]: ['arrow:aa:cc', 'future:thing'] };
    shade(props, boxShape(at(1, 1), at(0, 0)), 'B', dims);
    assert.equal(readGraphics(props, dims).black.length, 4);
    shade(props, boxShape(at(0, 0), at(0, 0)), 'W', dims);
    assert.deepEqual(readGraphics(props, dims).white, [at(0, 0)]);
    assert.equal(readGraphics(props, dims).black.length, 3);
    shade(props, boxShape(at(0, 0), at(0, 0)), 'W', dims);
    assert.deepEqual(readGraphics(props, dims).white, []);
    shade(props, boxShape(at(0, 0), at(8, 8)), null, dims);
    assert.deepEqual(props[GFX], ['arrow:aa:cc', 'future:thing']);
  });

  it('draws straight lines, slanted ones too', () => {
    assert.deepEqual(linePoints(at(0, 0), at(3, 0)), [at(0, 0), at(1, 0), at(2, 0), at(3, 0)]);
    assert.deepEqual(linePoints(at(2, 2), at(0, 0)), [at(2, 2), at(1, 1), at(0, 0)]);
    assert.equal(linePoints(at(0, 0), at(4, 2)).length, 5);
  });

  it('fills a closed shape, but not an open line', () => {
    // a right triangle: 5 + 4 + 3 + 2 + 1 points
    const corners = [at(0, 0), at(4, 0), at(0, 4)];
    assert.equal(shapePoints({ corners, closed: true }).length, 15);
    assert.equal(shapePoints({ corners, closed: false }).length, 9);
  });

  it('leaves the notch of a concave shape empty', () => {
    // an L
    const corners = [at(0, 0), at(1, 0), at(1, 3), at(4, 3), at(4, 4), at(0, 4)];
    const covered = shapePoints({ corners, closed: true }).map((p) => `${p.x},${p.y}`);
    assert.ok(covered.includes('1,4') && covered.includes('0,2'));
    assert.ok(!covered.includes('3,1') && !covered.includes('2,2'));
    assert.equal(covered.length, 16);
  });

  it('writes a shape as its corners, and breaks it up only when something cuts into it', () => {
    const props: Record<string, string[]> = {};
    shade(props, { corners: [at(0, 0), at(2, 0), at(0, 2)], closed: true }, 'B', dims);
    assert.deepEqual(props[GFX], ['black:aa:ca:ac:aa']);
    shade(props, { corners: [at(5, 5), at(7, 7)], closed: false }, 'W', dims);
    assert.deepEqual(props[GFX], ['black:aa:ca:ac:aa', 'white:ff:hh']);
    assert.equal(readGraphics(props, dims).white.length, 3);
    shade(props, boxShape(at(0, 0), at(0, 0)), null, dims);
    assert.equal(readGraphics(props, dims).black.length, 5);
    assert.ok(props[GFX].includes('white:ff:hh'));
  });

  it('ignores what is off the board or malformed', () => {
    const g = readGraphics(
      { [GFX]: ['arrow:aa:zz', 'arrow:aa', 'black:zz', 'black:aa:zz', 'white:aa:dd', '<svg>'] },
      dims,
    );
    assert.deepEqual(g.arrows, []);
    assert.deepEqual(g.black, []);
    assert.equal(g.white.length, 4); // the slanted line aa-dd
  });

  it('survives writing and reading the file, and swaps shades when the colors flip', () => {
    const root = parseSgf('(;SZ[9]GFX[arrow:aa:cc][black:dd];B[ee]GFX[white:ff])');
    const again = parseSgf(toSgf(root));
    assert.deepEqual(again.props[GFX], ['arrow:aa:cc', 'black:dd']);
    flipColors(again);
    assert.deepEqual(again.props[GFX], ['arrow:aa:cc', 'white:dd']);
    assert.deepEqual(again.children[0].props[GFX], ['black:ff']);
    assert.equal(graphicsPoints(again, dims).length, 4);
  });

  it('keeps graphics of an old-style setup node when it is merged into the first node', () => {
    const { sgf } = prepareSgf('(;SZ[9]GFX[black:aa];AB[bb]GFX[white:cc];B[dd])');
    assert.deepEqual(parseSgf(sgf).props[GFX], ['black:aa', 'white:cc']);
  });

  it('shows the graphics of the current position while studying', () => {
    const e = new StudyEngine('(;SZ[9]AB[bb]AW[cc]GFX[arrow:aa:cc];B[dd]GFX[black:ee])', 'explore');
    assert.equal(e.graphics().arrows.length, 1);
    e.play(at(3, 3));
    assert.deepEqual(e.graphics(), { arrows: [], counts: [], eyes: [], black: [at(4, 4)], white: [], influence: [] });
  });
});

describe('eye areas', () => {
  it('links the points of an eye to its eye mark, adds to them, and takes points out again', () => {
    const props: Record<string, string[]> = {};
    toggleEyeArea(props, at(1, 1), [at(1, 1), at(2, 1)], dims);
    assert.deepEqual(props[GFX], ['eye:bb:bb:cb']);
    toggleEyeArea(props, at(1, 1), [at(1, 2)], dims);
    assert.deepEqual(props[GFX], ['eye:bb:bb:cb:bc'], 'one value per eye');
    toggleEyeArea(props, at(1, 1), [at(2, 1), at(1, 2)], dims);
    assert.deepEqual(props[GFX], ['eye:bb:bb'], 'points all in the eye already come out');
    toggleEyeArea(props, at(1, 1), [at(1, 1)], dims);
    assert.equal(props[GFX], undefined, 'an eye with no points is gone');
  });

  it('reads them with their anchor, keeps other graphics, and ignores damaged values', () => {
    const props: Record<string, string[]> = {
      GFX: ['arrow:aa:cc', 'eye:bb:bb:cb', 'eye:zz', 'eye:bb:99', 'black:dd'],
    };
    const g = readGraphics(props, dims);
    assert.deepEqual(g.eyes, [{ anchor: at(1, 1), points: [at(1, 1), at(2, 1)] }]);
    assert.equal(g.arrows.length, 1);
    assert.deepEqual(g.black, [at(3, 3)]);
    toggleEyeArea(props, at(5, 5), [at(5, 5)], dims);
    assert.equal(props.GFX.length, 6, 'a second eye is its own value');
    removeEyeArea(props, at(1, 1), dims);
    assert.ok(!props.GFX.includes('eye:bb:bb:cb'));
    assert.ok(props.GFX.includes('arrow:aa:cc') && props.GFX.includes('eye:ff:ff'));
  });

  it('survives flipping colors and counts for the view', () => {
    const root = parseSgf('(;SZ[9];AB[cc]GFX[eye:cc:cc:dc][black:aa])'.replace(';AB', 'AB').replace('(', '(;'));
    flipColors(root);
    const out = toSgf(root);
    assert.match(out, /eye:cc:cc:dc/);
    assert.match(out, /white:aa/);
    const pts = graphicsPoints(parseSgf('(;SZ[9]GFX[eye:cc:cc:dc])'), dims);
    assert.equal(pts.length, 3);
  });
});
