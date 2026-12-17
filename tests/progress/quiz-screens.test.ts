import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pictureSgf } from '../../src/core/go/thumbnail';
import { emptyLearningState } from '../../src/domain/progress/learning';
import { tileStats } from '../../src/domain/progress/stats';
import type { Choice } from '../../src/core/quiz/quiz';

const question = (sgf: string, ...choices: Choice[]) => ({ sgf, quiz: { prompt: 'Why?', choices } });

describe('questions among the puzzles', () => {
  it('are pictured by their main position, else the first choice that has one', () => {
    const a = { id: 'a', text: 'words' };
    const b = { id: 'b', position: '(;SZ[9]AB[cc])' };
    assert.equal(pictureSgf(question('(;SZ[9])', a, b)), '(;SZ[9])');
    assert.equal(pictureSgf(question('', a, b)), b.position);
    assert.equal(pictureSgf(question('', a)), null);
    assert.equal(pictureSgf({ sgf: '(;SZ[19])' }), '(;SZ[19])');
  });

  it('show only their spaced repetition stats', () => {
    const sections = tileStats({
      id: 'q',
      history: undefined,
      learning: emptyLearningState(),
      joseki: false,
      question: true,
    });
    assert.deepEqual(
      sections.map((s) => s.title),
      ['Spaced repetition'],
    );
  });
});
