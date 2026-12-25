import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { StudyEngine } from '../../src/domain/study/engine';
import { HINT_DELAY_S, takeHint } from '../../src/domain/study/hint';
import { SAMPLES } from '../../src/data/samples';

const [CORNER] = SAMPLES;

describe('taking a hint', () => {
  it('waits half a minute before it can be asked for', () => {
    assert.equal(HINT_DELAY_S, 30);
  });

  it('gives the next good moves, and the first one makes the attempt not clean', () => {
    const e = new StudyEngine(CORNER.sgf, 'unguided');
    const points = takeHint(e, true);
    assert.ok(points.length > 0, 'there is a good move to show');
    assert.deepEqual(points, e.bookMoves());
    assert.equal(e.mistakes, 1);
    assert.equal(e.attempt(1000).correct, false);
  });

  it('costs nothing more the second time', () => {
    const e = new StudyEngine(CORNER.sgf, 'unguided');
    takeHint(e, true);
    takeHint(e, false);
    assert.equal(e.mistakes, 1);
  });
});
