import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type Quiz,
  choiceResult,
  cleanQuiz,
  fitsFormat,
  isRightAnswer,
  parseQuiz,
  quizErrors,
} from '../../src/core/quiz/quiz';

const quiz: Quiz = {
  prompt: 'Which of these shows a deep invasion?',
  choices: [
    { id: 'a', position: '(;GM[1]SZ[9]AB[cc])', correct: true },
    { id: 'b', text: 'This one too', position: '(;GM[1]SZ[9]AW[cc])', correct: true },
    { id: 'c', text: 'None' },
  ],
};
const picked = (...ids: string[]) => new Set(ids);

describe('select all that apply', () => {
  it('is right only when exactly the correct choices are picked', () => {
    assert.ok(isRightAnswer(quiz, picked('a', 'b')));
    assert.ok(!isRightAnswer(quiz, picked('a')));
    assert.ok(!isRightAnswer(quiz, picked('a', 'b', 'c')));
    assert.ok(!isRightAnswer(quiz, picked()));
  });

  it('says how each choice turned out', () => {
    assert.deepEqual(
      quiz.choices.map((c) => choiceResult(c, picked('a', 'c'))),
      ['right', 'missed', 'wrong'],
    );
    assert.equal(choiceResult({ id: 'd' }, picked()), 'left');
  });
});

describe('checking a question', () => {
  it('accepts text, a position or both in a choice', () => {
    assert.deepEqual(quizErrors(quiz), []);
  });

  it('says what is missing', () => {
    assert.deepEqual(quizErrors({ prompt: ' ', choices: [{ id: 'a', text: ' ' }] }), [
      'Write the question.',
      'Add at least 2 choices.',
      'Choice 1 needs text, a position or both.',
      'Mark at least one choice as correct.',
    ]);
    const bad = { ...quiz, choices: [...quiz.choices, { id: 'd', position: 'not sgf' }] };
    assert.deepEqual(quizErrors(bad), ["Choice 4 has a position that can't be read."]);
  });

  it('saves trimmed texts and leaves empty fields out', () => {
    assert.deepEqual(
      cleanQuiz({ prompt: ' Why? ', explanation: ' ', choices: [{ id: 'a', text: ' yes ', position: '' }] }),
      { prompt: 'Why?', choices: [{ id: 'a', text: 'yes' }] },
    );
  });

  it('reads a stored question, and refuses one of the wrong shape', () => {
    assert.deepEqual(parseQuiz(JSON.parse(JSON.stringify(quiz))), quiz);
    for (const raw of [undefined, 'x', { prompt: 'p' }, { prompt: 'p', choices: [{ text: 'no id' }] }])
      assert.equal(parseQuiz(raw), null);
  });
});

describe('what may be shown', () => {
  const entry = { id: 'c-1', title: 'Q', sgf: '', quiz };

  it('shows ordinary puzzles and questions that fit the format', () => {
    assert.ok(fitsFormat({}));
    assert.ok(fitsFormat(entry));
    assert.ok(fitsFormat({ ...entry, sgf: '(;GM[1]SZ[9]AB[cc])' }));
  });

  it('hides every question that does not', () => {
    const [a, b] = quiz.choices;
    const bad: object[] = [
      { quiz: null },
      { quiz: 'x' },
      { quiz: { prompt: 5 } },
      { quiz: { ...quiz, prompt: ' ' } },
      { quiz: { ...quiz, choices: [a] } },
      { quiz: { ...quiz, choices: [a, a] } },
      { quiz: { ...quiz, choices: [a, { id: 'e' }] } },
      { quiz: { ...quiz, choices: [a, { ...b, correct: 'yes' }] } },
      { quiz: { ...quiz, choices: [a, { id: 'e', position: '<svg onload=alert(1)>' }] } },
      { quiz: { ...quiz, choices: [a, { id: 'e', position: '(;SZ[9];B[cc])' }] } },
      { quiz: { prompt: 'p', choices: [{ id: 'a', text: 'x' }, b].map((c) => ({ ...c, correct: undefined })) } },
      { sgf: 'junk' },
      { sgf: undefined },
      { title: 7 },
    ];
    for (const over of bad) assert.ok(!fitsFormat({ ...entry, ...over }), JSON.stringify(over));
  });
});
