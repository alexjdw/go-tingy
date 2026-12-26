import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { StudyEngine } from '../../src/domain/study/engine';
import { type StatusInput, studyStatus } from '../../src/domain/study/statusLine';
import { SAMPLES } from '../../src/data/samples';

const base = (engine: StudyEngine, mode: StatusInput['mode'] = 'unguided'): StatusInput => ({
  engine,
  mode,
  sidePending: false,
  paper: false,
  rating: null,
  showingAnswer: false,
  looking: false,
  asking: false,
});

describe('study status line', () => {
  it('says which color the player plays, then how it went', () => {
    const e = new StudyEngine(SAMPLES[0].sgf, 'unguided');
    assert.match(studyStatus(base(e)), /^You play (Black|White)$/);
    e.play({ x: 5, y: 5 }); // a wrong move
    e.play({ x: 0, y: 2 }); // the capture
    assert.equal(studyStatus(base(e)), 'Solved with 1 mistake');
  });

  it('says only Done when the player was not being tested', () => {
    const e = new StudyEngine(SAMPLES[1].sgf, 'guided');
    e.play({ x: 0, y: 3 });
    assert.equal(studyStatus(base(e, 'guided')), 'Done!');
  });

  it('names whose turn it is when exploring', () => {
    const e = new StudyEngine(SAMPLES[0].sgf, 'explore');
    assert.match(studyStatus(base(e, 'explore')), /^(Black|White) to play$/);
  });

  it('asks for the other side of a joseki, and for the paper rating', () => {
    const e = new StudyEngine(SAMPLES[0].sgf, 'unguided');
    assert.equal(
      studyStatus({ ...base(e), sidePending: true }),
      'First side solved! Now play it again from the other side.',
    );
    assert.equal(studyStatus({ ...base(e), sidePending: true, paper: true }), 'First side rated. Now the other side.');
    assert.equal(studyStatus({ ...base(e), paper: true, looking: true, asking: true }), 'Done thinking?');
    assert.match(studyStatus({ ...base(e), paper: true, looking: true }), /Solve it in your head as (Black|White)/);
    assert.match(studyStatus({ ...base(e), paper: true, rating: 'easy' }), /^You rated it: /);
  });
});
