import { type Point } from '../../core/sgf/parser';
import { type StudyEngine } from './engine';

/** Seconds a player has to wait before a hint can be asked for. */
export const HINT_DELAY_S = 30;

/**
 * Take a hint: the next good moves from here (the ones guided mode shows). The first hint of an attempt (`first`)
 * costs one mistake, so a solve that needed it is not a clean one.
 */
export function takeHint(engine: StudyEngine, first: boolean): Point[] {
  if (first) engine.mistakes++;
  return engine.bookMoves();
}
