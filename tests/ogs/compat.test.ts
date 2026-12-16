/**
 * Frozen data from earlier versions of the OGS format. These are the puzzles exactly as that version wrote them to OGS; they
 * must keep importing to the same SGF. If a change makes one of these fail, do not edit the expectation: make a new format
 * version and keep the old reader (see okf/puzzles/ogs.md, "Compatibility rule").
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type OgsPuzzleData, ogsToSgf } from '../../src/ogs/convert';

/** written by the first puzzles, before the tag was renamed: block tag `gf1`, extra marks carried in the description */
const GF1: OgsPuzzleData = {
  name: 'Compat',
  puzzle_description: 'Kill.\n\n⟦gf1 {"r":{"AR":["cc:dd"],"GC":["note"]}}⟧',
  initial_player: 'black',
  width: 9,
  height: 9,
  initial_state: { black: 'ccdc', white: 'cddd' },
  move_tree: {
    x: -1,
    y: -1,
    marks: [{ x: 2, y: 1, marks: { triangle: true } }],
    branches: [
      {
        x: 1,
        y: 3,
        text: 'Right',
        correct_answer: true,
        marks: [{ x: 1, y: 4, marks: { circle: true } }],
        branches: [{ x: 1, y: 4, wrong_answer: true }],
      },
    ],
  },
  puzzle_type: 'life_and_death',
  puzzle_rank: '0',
  mode: 'puzzle',
  puzzle_player_move_mode: 'free',
  puzzle_opponent_move_mode: 'automatic',
} as OgsPuzzleData;

/** the same puzzle written with the current tag (`goflash1`, format version 1) */
const GOFLASH1: OgsPuzzleData = {
  ...GF1,
  puzzle_description: GF1.puzzle_description!.replace('⟦gf1 ', '⟦goflash1 '),
};
const EXPECTED =
  '(;GM[1]FF[4]SZ[9]PL[B]GN[Compat]AB[cc][dc]AW[cd][dd]C[Kill.]TR[cb]AR[cc:dd]GC[note];B[bd]TE[1]C[Right]CR[be];W[be]BM[1])';

describe('earlier OGS formats still import', () => {
  it('goflash1: the same puzzle with the current tag gives the same SGF', () => {
    assert.ok(GOFLASH1.puzzle_description!.includes('⟦goflash1 {"r"'));
    assert.deepEqual(ogsToSgf(GOFLASH1, 'Compat'), ogsToSgf(GF1, 'Compat'));
    assert.equal(ogsToSgf(GOFLASH1, 'Compat').sgf, EXPECTED);
  });

  it('gf1 (the tag before the rename): the block is read back into the SGF and removed from the comment', () => {
    const { sgf, warnings } = ogsToSgf(GF1, 'Compat');
    assert.equal(
      sgf,
      '(;GM[1]FF[4]SZ[9]PL[B]GN[Compat]AB[cc][dc]AW[cd][dd]C[Kill.]TR[cb]AR[cc:dd]GC[note];B[bd]TE[1]C[Right]CR[be];W[be]BM[1])',
    );
    assert.deepEqual(warnings, []);
  });
});
