import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { exportManyText, exportText } from '../../src/core/sgf/exportFile';
import { sgfHash } from '../../src/core/sgf/hash';
import { parseSgf } from '../../src/core/sgf/parser';
import { readStudyMode, withStudyMode } from '../../src/core/sgf/studyMode';

const PLAIN = '(;GM[1]SZ[9]PL[B]AB[cc];B[dd]TE[1])';

describe('study mode in the SGF (GFMODE)', () => {
  it('reads joseki and explore, and calls anything else a regular puzzle', () => {
    assert.equal(readStudyMode('(;SZ[9]GFMODE[joseki];B[dd])'), 'joseki');
    assert.equal(readStudyMode('(;SZ[9]GFMODE[Explore];B[dd])'), 'explore');
    assert.equal(readStudyMode('(;SZ[9]GFMODE[nonsense];B[dd])'), 'puzzle');
    assert.equal(readStudyMode(PLAIN), 'puzzle');
    assert.equal(readStudyMode('not sgf'), 'puzzle');
  });

  it('is written and taken off again', () => {
    const joseki = withStudyMode(PLAIN, 'joseki');
    assert.equal(parseSgf(joseki).props.GFMODE?.[0], 'joseki');
    assert.equal(withStudyMode(joseki, 'puzzle'), PLAIN);
  });

  it('goes into the file the player exports: joseki from their switch, explore from the file, else none', () => {
    const mode = (text: string) => parseSgf(text).props.GFMODE?.[0];
    assert.equal(mode(exportText({ title: 'A', sgf: PLAIN }, true)), 'joseki');
    assert.equal(mode(exportText({ title: 'A', sgf: PLAIN })), undefined);
    assert.equal(mode(exportText({ title: 'A', sgf: withStudyMode(PLAIN, 'explore') })), 'explore');
    // the player switched joseki mode off here: an old joseki note does not stay
    assert.equal(mode(exportText({ title: 'A', sgf: withStudyMode(PLAIN, 'joseki') })), undefined);
  });

  it('is set per puzzle in a collection file', () => {
    const text = exportManyText(
      [
        { id: 'a', title: 'A', sgf: PLAIN },
        { id: 'b', title: 'B', sgf: PLAIN },
      ],
      ['b'],
    );
    assert.equal(text.match(/GFMODE\[joseki\]/g)?.length, 1);
  });

  it('does not make a puzzle look different from its copy (the duplicate check)', () => {
    assert.equal(sgfHash(PLAIN), sgfHash(withStudyMode(PLAIN, 'joseki')));
  });
});
