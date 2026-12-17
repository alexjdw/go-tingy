import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { StudyEngine, chooseFlip } from '../../src/domain/study/engine';
import { SAMPLES } from '../../src/data/samples';
import { flipColors, parseSgf, swapWords } from '../../src/core/sgf/parser';

describe('color flipping', () => {
  it('swaps colour words in a comment, keeping the capitalization', () => {
    assert.equal(swapWords('Black to play. White dies.'), 'White to play. Black dies.');
    assert.equal(swapWords('black or WHITE or Black'), 'white or BLACK or White');
    assert.equal(swapWords("Black's group and White's"), "White's group and Black's");
    assert.equal(swapWords('Blackout, whitespace, Blacksmith'), 'Blackout, whitespace, Blacksmith', 'only whole words');
  });

  it('leaves single letters alone, so choice labels (A, B, C) keep their names', () => {
    assert.equal(swapWords('Is A, B or C right? B is.'), 'Is A, B or C right? B is.');
    assert.equal(swapWords('(B) lives; W: dead'), '(B) lives; W: dead');
  });

  it('flips the words of a comment together with the stones', () => {
    const f = parseSgf('(;GM[1]PL[B]AB[aa]C[Black to play: is A or B right?]AW[bb];B[cc]C[B is right, White lives])');
    flipColors(f);
    assert.equal(f.props.C[0], 'White to play: is A or B right?');
    assert.equal(f.children[0].props.C[0], 'B is right, Black lives');
  });

  it('flipColors swaps colors in the SGF, including words in comments', () => {
    // colour flipping (incl. comment words)
    const f = parseSgf(SAMPLES[0].sgf);
    flipColors(f);
    assert.deepEqual(f.props.PL, ['W']);
    assert.deepEqual(f.props.AW, ['aa', 'bb']);
    assert.match(f.props.C[0], /White to play/);
    const fe = new StudyEngine(SAMPLES[0].sgf, 'unguided', { flipColors: 'on' });
    assert.equal(fe.playerColor, 'W');
    assert.equal(fe.play({ x: 0, y: 2 }), 'solved');
    assert.equal(
      new StudyEngine(SAMPLES[0].sgf, 'explore', { flipColors: 'on' }).playerColor,
      'B',
      'no flip in explore',
    );
  });

  it('the flip is chosen once: a reset keeps it, and explore shows the same colors', () => {
    // the flip is chosen once: a reset keeps it, and a given flip applies in every mode, explore included
    let roll = 0.1;
    const rolled = new StudyEngine(SAMPLES[0].sgf, 'unguided', { flipColors: 'random', rng: () => roll });
    assert.equal(rolled.flipped, true);
    roll = 0.9;
    rolled.reset();
    assert.equal(rolled.flipped, true, 'a new random draw does not undo the flip');
    const calm = new StudyEngine(SAMPLES[0].sgf, 'unguided', { flipColors: 'random', rng: () => 0.9 });
    roll = 0.1;
    calm.reset();
    assert.equal(calm.flipped, false);
    const seen = new StudyEngine(SAMPLES[0].sgf, 'explore', { flipColors: 'random', flipped: true });
    assert.equal(seen.flipped, true);
    assert.equal(seen.snap.board.get({ x: 0, y: 0 }), 'W', 'explore shows the same flipped colors as solving');
    assert.equal(chooseFlip('on'), true);
    assert.equal(chooseFlip('off'), false);
    assert.equal(
      chooseFlip('random', () => 0.2),
      true,
    );
    assert.equal(
      chooseFlip('random', () => 0.7),
      false,
    );
  });
});
