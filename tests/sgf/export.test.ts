import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { exportFileName, exportManyText, exportText } from '../../src/core/sgf/exportFile';
import { parseSgf } from '../../src/core/sgf/parser';

describe('exporting a puzzle', () => {
  it('makes a safe file name from the title', () => {
    assert.equal(exportFileName('Corner capture'), 'Corner capture.sgf');
    assert.equal(exportFileName('Part 1/Peep: a "trick"?'), 'Part 1 Peep a trick.sgf');
    assert.equal(exportFileName('  ..hidden..  '), 'hidden.sgf');
    assert.equal(exportFileName('黑先活'), '黑先活.sgf');
    assert.equal(exportFileName('///'), 'puzzle.sgf');
    assert.equal(exportFileName(''), 'puzzle.sgf');
    assert.ok(exportFileName('x'.repeat(300)).length <= 84);
  });

  it('writes the same puzzle, named after its title, ending in a line break', () => {
    const text = exportText({ title: 'Branches', sgf: '(;GM[1]SZ[9]PL[B]AB[cc](;B[dd]TE[1]C[a\\]b])(;B[ee]BM[1]))' });
    assert.ok(text.endsWith('\n'));
    const root = parseSgf(text);
    assert.deepEqual(root.props.GN, ['Branches']);
    assert.deepEqual(root.props.AB, ['cc']);
    assert.equal(root.children.length, 2);
    assert.deepEqual(root.children[0].props.TE, ['1']);
    assert.deepEqual(root.children[0].props.C, ['a]b'], 'an escaped bracket in a comment survives');
  });

  it('keeps a game name the puzzle already has, and survives text that is not valid SGF', () => {
    assert.deepEqual(parseSgf(exportText({ title: 'Mine', sgf: '(;GM[1]GN[Original];B[aa])' })).props.GN, ['Original']);
    assert.equal(exportText({ title: 'Odd', sgf: 'not sgf' }), 'not sgf\n');
  });
});

describe('exporting several puzzles', () => {
  it('writes one game tree per puzzle', () => {
    const text = exportManyText([
      { title: 'A', sgf: '(;GM[1]SZ[9];B[aa])' },
      { title: 'B', sgf: '(;GM[1]SZ[9];B[bb])' },
    ]);
    assert.equal(text.match(/\(;/g)?.length, 2);
    assert.match(text, /GN\[A\]/);
    assert.match(text, /GN\[B\]/);
  });
});
