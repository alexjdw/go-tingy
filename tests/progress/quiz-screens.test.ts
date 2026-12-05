import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pictureSgf } from '../../src/go/thumbnail';
import { backlogCandidates } from '../../src/progress/backlog';
import { emptyLearningState, setCategory } from '../../src/progress/learning';
import { tileStats } from '../../src/progress/stats';
import type { Choice } from '../../src/quiz/quiz';
import { cachedLearnerDepth } from '../../src/study/lines';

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
      learnerMoves: 0,
      joseki: false,
      question: true,
      day: '2026-12-04',
    });
    assert.deepEqual(
      sections.map((s) => s.title),
      ['Spaced repetition'],
    );
  });

  it('can be chosen for a backlog from spaced repetition, with or without a main position', () => {
    const state = setCategory(emptyLearningState(), 'spaced', 'q', true);
    const items = [{ id: 'q', learnerMoves: cachedLearnerDepth('') }];
    assert.equal(items[0].learnerMoves, 0);
    assert.deepEqual(
      backlogCandidates(items, state, {}).map((c) => c.id),
      ['q'],
    );
  });
});
