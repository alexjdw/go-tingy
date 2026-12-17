import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { arrowPaths, territoryPath, wispPath } from '../../src/core/go/graphicsShapes';

const at = (v: number) => 100 + v * 10;
const corners = (d: string) => d.split('Q').length - 1;

describe('territory outline', () => {
  const path = (...points: [number, number][]) =>
    territoryPath(
      points.map(([x, y]) => ({ x, y })),
      10,
      at,
      at,
    );

  it('rounds all four corners of a lone square, gently', () => {
    const d = path([0, 0]);
    assert.equal(corners(d), 4);
    assert.ok(d.startsWith('M97.2 95L102.8 95Q105 95 105 97.2'), d);
  });

  it('rounds only the corners that stick out of an area', () => {
    const block = path([0, 0], [1, 0], [0, 1], [1, 1]);
    assert.equal(corners(block), 4);
    assert.equal(block.split('z').length - 1, 4);
    // an L: the five outer corners; the inner one stays sharp
    assert.equal(corners(path([0, 0], [0, 1], [1, 1])), 5);
  });
});

describe('arrow outline', () => {
  const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

  it('bows to the left of the way it goes, with its tip on the target', () => {
    const right = arrowPaths({ x: 0, y: 100 }, { x: 100, y: 100 }, 10);
    const [x0, y0, , cy, bx] = numbers(right.shaft);
    assert.deepEqual([x0, y0], [0, 100]);
    assert.ok(cy < 100 && bx < 100);
    assert.deepEqual(numbers(right.head).slice(0, 2), [100, 100]);
    // the way back bows the other way, so the two do not cover each other
    assert.ok(numbers(arrowPaths({ x: 100, y: 100 }, { x: 0, y: 100 }, 10).shaft)[3] > 100);
  });

  it('stays close to the straight line on a long arrow', () => {
    const [, , , cy] = numbers(arrowPaths({ x: 0, y: 100 }, { x: 180, y: 100 }, 10).shaft);
    assert.ok(100 - cy <= 9);
  });
});

describe('wisp', () => {
  it('curves from the eye mark to the point, and is nothing for the mark itself', () => {
    const d = wispPath({ x: 0, y: 0 }, { x: 40, y: 0 }, 10);
    assert.match(d, /^M0 0Q20 -?\d+(\.\d+)? 40 0$/);
    assert.notEqual(d.split(' ')[2], '0', 'it bows');
    assert.equal(wispPath({ x: 5, y: 5 }, { x: 5, y: 5 }, 10), '');
  });
});
