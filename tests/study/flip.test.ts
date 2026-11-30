import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { StudyEngine, chooseFlip } from '../../src/study/engine';
import { SAMPLES } from '../../src/data/samples';
import { flipColors, parseSgf, swapWords } from '../../src/sgf/parser';

describe('color flipping', () => {
  it('swaps colour words in a comment, keeping the capitalization', () => {
    assert.equal(swapWords('Black to play. White dies.'), 'White to play. Black dies.');
    assert.equal(swapWords('black or WHITE or Black'), 'white or BLACK or White');
    assert.equal(swapWords("Black's group and White's"), "White's group and Black's");
    assert.equal(swapWords('Blackout, whitespace, Blacksmith'), 'Blackout, whitespace, Blacksmith', 'only whole words');
  });

  it('swaps a capital B or W that stands alone, and nothing that is part of a word or a number', () => {
    assert.equal(swapWords('B plays at a, then W cuts.'), 'W plays at a, then B cuts.');
    assert.equal(swapWords('(B) lives; W: dead; B, W.'), '(W) lives; B: dead; W, B.');
    assert.equal(swapWords('B1 and W2 and Bad and Wow and aB'), 'B1 and W2 and Bad and Wow and aB');
    assert.equal(swapWords('b and w stay'), 'b and w stay', 'lower case letters are left alone');
  });

  it('flips the words of a comment together with the stones', () => {
    const f = parseSgf('(;GM[1]PL[B]AB[aa]C[B to play: Black captures]AW[bb];B[cc]C[W answers, White lives])');
    flipColors(f);
    assert.equal(f.props.C[0], 'W to play: White captures');
    assert.equal(f.children[0].props.C[0], 'B answers, Black lives');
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
