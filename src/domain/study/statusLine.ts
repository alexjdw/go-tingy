/** The line under the board in Study: what the player is asked to do, or how it went. Pure. */
import { type SelfRating, SELF_LABEL } from '../progress/skill';
import type { Mode, StudyEngine } from './engine';

export interface StatusInput {
  engine: StudyEngine;
  mode: Mode;
  /** the first side of a joseki is done and the other is still to play */
  sidePending: boolean;
  /** paper mode: a still diagram, solved in the head */
  paper: boolean;
  /** paper mode: how the player rated it, once they did */
  rating: SelfRating | null;
  /** paper mode: the diagram is turned over to the numbered solution */
  showingAnswer: boolean;
  /** paper mode, the part where the diagram is only looked at */
  looking: boolean;
  /** paper mode: "Done thinking?" is asked */
  asking: boolean;
}

export function studyStatus({ engine, mode, sidePending, paper, rating, showingAnswer, looking, asking }: StatusInput) {
  const s = engine.snap;
  const toMove = s.toPlay === 'B' ? 'Black' : 'White';
  const me = engine.playerColor === 'B' ? 'Black' : 'White';
  if (engine.phase === 'replay') return 'Watch the moves…';
  if (engine.phase === 'mark') return `Mark every move that could be correct (${engine.marks.length} marked)`;
  if (engine.diagramStage)
    return `Correct! Now mark the eyes: pick a mark, then tap a point inside the eye (${engine.diagramCount.placed} of ${engine.diagramCount.total} marks down)`;
  if (sidePending)
    return paper
      ? 'First side rated. Now the other side.'
      : 'First side solved! Now play it again from the other side.';
  if (paper && rating) return `You rated it: ${SELF_LABEL[rating]}`;
  if (showingAnswer) return 'The solution, numbered in order. Double tap to turn it back.';
  if (looking)
    return asking
      ? 'Done thinking?'
      : `Solve it in your head as ${me}, then tap Done (double tap the diagram to see the answer)`;
  if (s.status === 'solved') {
    if (mode !== 'unguided') return 'Done!';
    return engine.mistakes === 0
      ? 'Solved — no mistakes!'
      : `Solved with ${engine.mistakes} mistake${engine.mistakes > 1 ? 's' : ''}`;
  }
  if (mode === 'explore') return `${toMove} to play`;
  if (mode === 'unguided' && engine.choicePoints().length) return `${me} to play — pick a lettered point`;
  return `You play ${me}`;
}

/** The small line under the puzzle's name: where you are, the time, and how the puzzle is shown. */
export function studySubtitle(i: {
  mode: Mode;
  session?: { position: number; total: number };
  /** which side of a joseki is being played, when there are two */
  side?: 'first' | 'second';
  elapsedMs: number;
  flipped: boolean;
  paper: boolean;
}) {
  return (
    (i.session ? `Review ${i.session.position} of ${i.session.total}` : i.mode === 'guided' ? 'Guided' : '') +
    (i.side ? ` · joseki, side ${i.side === 'first' ? 1 : 2} of 2` : '') +
    (i.mode !== 'explore' ? ` · ${(i.elapsedMs / 1000).toFixed(0)}s` : '') +
    (i.flipped ? ' · colors flipped' : '') +
    (i.paper ? ' · paper' : '')
  );
}
