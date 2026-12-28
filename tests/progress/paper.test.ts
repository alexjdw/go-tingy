import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type Attempt, attemptScore, computeSkill, worseRating } from '../../src/domain/progress/skill';
import { SessionQueue } from '../../src/domain/study/session';
import { DEFAULT_SETTINGS } from '../../src/domain/settings/types';
import { rollTri } from '../../src/domain/study/engine';

const paperAttempt = (self: Attempt['self']): Attempt => ({
  correct: self !== 'toohard',
  ms: 90_000,
  parMs: 10_000,
  at: 0,
  self,
});

describe('paper mode: spaced repetition', () => {
  it('scores an attempt by the self-rating, whatever the time', () => {
    assert.equal(attemptScore(paperAttempt('easy')), 1);
    assert.ok(attemptScore(paperAttempt('medium')) > attemptScore(paperAttempt('tough')));
    assert.equal(attemptScore(paperAttempt('toohard')), 0);
  });

  it('easy ratings build a gold puzzle, too tough ones a red one', () => {
    assert.equal(computeSkill(Array(6).fill(paperAttempt('easy'))).level, 'gold');
    assert.equal(computeSkill(Array(3).fill(paperAttempt('toohard'))).level, 'red');
  });

  it('a too tough answer counts as missed in the session', () => {
    const q = new SessionQueue(['a']);
    q.complete(paperAttempt('toohard').correct);
    assert.equal(q.stats().missed, 1);
    const ok = new SessionQueue(['a']);
    ok.complete(paperAttempt('tough').correct);
    assert.equal(ok.stats().missed, 0);
  });

  it('keeps the worse of two ratings (the two sides of a joseki)', () => {
    assert.equal(worseRating('easy', 'tough'), 'tough');
    assert.equal(worseRating('toohard', 'easy'), 'toohard');
    assert.equal(worseRating(undefined, 'medium'), 'medium');
    assert.equal(worseRating(undefined, undefined), undefined);
  });
});

describe('paper mode setting', () => {
  it('is off by default and follows the on / random / off setting', () => {
    assert.equal(DEFAULT_SETTINGS.paper, 'off');
    assert.equal(rollTri('on'), true);
    assert.equal(rollTri('off'), false);
    assert.equal(
      rollTri('random', () => 0.2),
      true,
    );
    assert.equal(
      rollTri('random', () => 0.8),
      false,
    );
  });
});
