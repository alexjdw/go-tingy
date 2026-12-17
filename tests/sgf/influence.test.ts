import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { squaresPath } from '../../src/core/go/graphicsShapes';
import { GFX, boxShape, graphicsPoints, readGraphics, shade } from '../../src/core/sgf/graphics';
import { flipColors, parseSgf, toSgf } from '../../src/core/sgf/parser';

const dims = { cols: 9, rows: 9 };
const at = (x: number, y: number) => ({ x, y });
const one = (x: number, y: number) => boxShape(at(x, y), at(x, y));

describe('influence: squares of two thirds and one third of a cell', () => {
  it('writes a size into the kind and reads it back', () => {
    const props: Record<string, string[]> = {};
    shade(props, boxShape(at(0, 0), at(1, 0)), 'B', dims, 2);
    shade(props, one(3, 3), 'W', dims, 1);
    assert.deepEqual(props[GFX], ['black2:aa:ba', 'white1:dd']);
    const g = readGraphics(props, dims);
    assert.deepEqual(g.black, [], 'not whole-cell territory');
    assert.deepEqual(g.influence, [
      { point: at(0, 0), color: 'B', weight: 2 },
      { point: at(1, 0), color: 'B', weight: 2 },
      { point: at(3, 3), color: 'W', weight: 1 },
    ]);
  });

  it('keeps writing whole territory the old way', () => {
    const props: Record<string, string[]> = {};
    shade(props, one(0, 0), 'B', dims);
    assert.deepEqual(props[GFX], ['black:aa']);
    assert.deepEqual(readGraphics(props, dims).black, [at(0, 0)]);
    assert.deepEqual(readGraphics(props, dims).influence, []);
  });

  it('paints over what was there: another size, another color, or whole territory', () => {
    const props: Record<string, string[]> = {};
    shade(props, one(0, 0), 'B', dims, 2);
    shade(props, one(0, 0), 'B', dims, 1);
    assert.deepEqual(readGraphics(props, dims).influence, [{ point: at(0, 0), color: 'B', weight: 1 }]);
    shade(props, one(0, 0), 'W', dims, 1);
    assert.deepEqual(readGraphics(props, dims).influence, [{ point: at(0, 0), color: 'W', weight: 1 }]);
    shade(props, one(0, 0), 'W', dims);
    assert.deepEqual(readGraphics(props, dims).influence, []);
    assert.deepEqual(readGraphics(props, dims).white, [at(0, 0)]);
    assert.deepEqual(props[GFX], ['white:aa'], 'the replaced values are gone, not piled up');
  });

  it('paints the same square again to take it off, but only if it is exactly the same', () => {
    const props: Record<string, string[]> = {};
    shade(props, boxShape(at(0, 0), at(1, 0)), 'B', dims, 2);
    shade(props, one(0, 0), 'B', dims, 2);
    assert.deepEqual(readGraphics(props, dims).influence, [{ point: at(1, 0), color: 'B', weight: 2 }]);
    // a box where only one of the points matches is a repaint of both, not an erase
    shade(props, boxShape(at(1, 0), at(2, 0)), 'B', dims, 2);
    assert.equal(readGraphics(props, dims).influence.length, 2);
    shade(props, boxShape(at(1, 0), at(2, 0)), 'B', dims, 2);
    assert.deepEqual(readGraphics(props, dims).influence, []);
    assert.equal(props[GFX], undefined);
  });

  it('keeps the size of the points that are left when a shape is cut into', () => {
    const props: Record<string, string[]> = {};
    shade(props, boxShape(at(0, 0), at(2, 0)), 'B', dims, 1);
    shade(props, one(1, 0), 'W', dims, 2);
    const g = readGraphics(props, dims);
    assert.deepEqual(
      g.influence.map((i) => `${i.color}${i.weight}@${i.point.x}`),
      ['B1@0', 'B1@2', 'W2@1'],
    );
  });

  it('erasing removes influence too', () => {
    const props: Record<string, string[]> = { [GFX]: ['arrow:aa:cc'] };
    shade(props, boxShape(at(0, 0), at(2, 2)), 'B', dims, 2);
    shade(props, boxShape(at(0, 0), at(8, 8)), null, dims);
    assert.deepEqual(props[GFX], ['arrow:aa:cc']);
  });

  it('leaves sizes this version does not know alone', () => {
    const props: Record<string, string[]> = { [GFX]: ['black3:aa', 'white0:bb'] };
    assert.deepEqual(readGraphics(props, dims).influence, []);
    assert.deepEqual(readGraphics(props, dims).black, []);
    shade(props, one(5, 5), 'B', dims, 2);
    assert.deepEqual(props[GFX], ['black3:aa', 'white0:bb', 'black2:ff']);
  });

  it('swaps the colors when a puzzle is flipped, and keeps the sizes', () => {
    const root = parseSgf('(;SZ[9]GFX[black2:aa][white1:bb:cc][black:dd][arrow:aa:cc])');
    flipColors(root);
    assert.deepEqual(root.props[GFX], ['white2:aa', 'black1:bb:cc', 'white:dd', 'arrow:aa:cc']);
    assert.match(toSgf(root), /GFX\[white2:aa\]/);
  });

  it('counts influence among the points a cropped view must show', () => {
    const root = parseSgf('(;SZ[9]GFX[black2:ee][white1:aa:ba])');
    const points = graphicsPoints(root, dims).map((p) => `${p.x},${p.y}`);
    assert.deepEqual(points.sort(), ['0,0', '1,0', '4,4']);
  });
});

describe('influence squares', () => {
  const px = (v: number) => 100 + v * 30;
  const corners = (d: string) => d.split('Q').length - 1;

  it('draws a separate rounded square for each point, centered on it', () => {
    const d = squaresPath([at(0, 0), at(1, 0)], 20, px, px);
    assert.equal(d.split('z').length - 1, 2, 'two squares, never joined');
    assert.equal(corners(d), 8);
    // the first one spans 90..110 around the point at 100, its corners rounded by 22% of the side
    assert.ok(d.startsWith('M94.4 90L105.6 90Q110 90 110 94.4'), d);
  });

  it('is empty without points', () => {
    assert.equal(squaresPath([], 10, px, px), '');
  });

  it('a two thirds square is twice the side of a one third square', () => {
    const side = (d: string) => {
      const xs = [...d.matchAll(/[ML](-?[\d.]+) /g)].map((m) => Number(m[1]));
      return Math.max(...xs) - Math.min(...xs);
    };
    const cell = 30;
    const two = side(squaresPath([at(0, 0)], (cell * 2) / 3, px, px));
    const third = side(squaresPath([at(0, 0)], cell / 3, px, px));
    assert.ok(Math.abs(two - 2 * third) < 0.5, `${two} vs ${third}`);
  });
});
