import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { emptyLearningState, recordTimedResult, setCategory } from '../../src/domain/progress/learning';
import { markSeen } from '../../src/domain/study/skillbuilder';
import { dueText, tileStats } from '../../src/domain/progress/stats';
import type { Attempt } from '../../src/domain/progress/skill';

const DAY = 86_400_000;
const at = (correct: boolean, when: number): Attempt => ({ correct, ms: 1000, parMs: 1000, at: when });
const rows = (s: ReturnType<typeof tileStats>, title: string) =>
  Object.fromEntries(s.find((x) => x.title === title)!.rows.map((r) => [r.label, r.value]));

describe('tile stats', () => {
  const base = { id: 'p', history: undefined, joseki: false, now: 10 * DAY };

  it('cover every mode, even for a puzzle that is in none of them', () => {
    const s = tileStats({ ...base, learning: emptyLearningState() });
    assert.deepEqual(
      s.map((x) => x.title),
      ['Spaced repetition', 'Skillbuilder', 'Joseki mode'],
    );
    assert.equal(rows(s, 'Spaced repetition').Status, 'Not added');
    assert.equal(rows(s, 'Skillbuilder').Status, 'Not shown yet');
    assert.equal(rows(s, 'Joseki mode')['Both sides'], 'Off');
  });

  it('show the review history for spaced repetition', () => {
    let m = setCategory(emptyLearningState(), 'spaced', 'p', true);
    const history = [at(true, 9 * DAY), at(true, 9.5 * DAY), at(false, 9.9 * DAY)];
    const r = rows(tileStats({ ...base, history, learning: m }), 'Spaced repetition');
    assert.equal(r.Status, 'In your reviews');
    assert.match(r['Right first time'], /67% of 3 tries/);
    assert.ok(r.Level && r['Next review']);
    m = emptyLearningState();
    assert.equal(rows(tileStats({ ...base, learning: m }), 'Spaced repetition').Reviews, 'None yet');
  });

  it('show the level, best score and solves in Skillbuilder once the puzzle has been shown there', () => {
    let m = markSeen(emptyLearningState(), 'p', 5);
    let r = rows(tileStats({ ...base, learning: m }), 'Skillbuilder');
    assert.deepEqual([r.Level, r['Best score'], r.Solved], ['No level yet', 'None yet', '0']);
    m = recordTimedResult(m, 'p', { score: 12.34, level: 'gold', moves: 9, mistakes: 0, ms: 1, lines: 1, at: 0 });
    r = rows(tileStats({ ...base, learning: m }), 'Skillbuilder');
    assert.deepEqual([r.Level, r['Best score'], r.Solved], ['Gold', '12.3', '1']);
  });

  it('show joseki mode', () => {
    const s = tileStats({ ...base, joseki: true, learning: emptyLearningState() });
    assert.equal(rows(s, 'Joseki mode')['Both sides'], 'On');
  });

  it('say when a review is due', () => {
    assert.equal(dueText(undefined), 'Not started');
    assert.equal(dueText([at(false, 0)], 5 * DAY), 'Due now');
    assert.equal(dueText([at(true, 9.5 * DAY)], 10 * DAY), 'Tomorrow');
    assert.equal(dueText([at(false, 5 * DAY)], 5 * DAY + 30 * 60_000), 'In 60 min', 'a missed puzzle waits 1.5 hours');
    assert.equal(dueText([at(true, 0)], 10 * DAY), 'Due now');
  });
});
