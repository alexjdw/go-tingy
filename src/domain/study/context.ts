import type { Attempt, Level } from '../progress/skill';
import type { NewRank } from '../progress/learning';
import type { Problem } from '../../core/sgf/problem';
import type { Mode } from './engine';

/**
 * How a puzzle is being studied, which decides what the study screen offers. Each kind carries only what it uses, so a
 * combination nobody meant (a session that also switches modes, a Skillbuilder run with joseki) cannot be written.
 */
export type StudyContext =
  /** Browse: free play. Switch between hints, solving and exploring; joseki, split (desktop), mark as broken. */
  | {
      kind: 'browse';
      /** the puzzle's spaced repetition level, for "Paper mode from skill" */
      skill?: Level;
      onModeChange: (mode: Mode) => void;
      /** the color flip chosen when the puzzle first opened, kept while the mode changes, and a way to report a new choice */
      flipLock?: boolean;
      onFlipLock: (flipped: boolean) => void;
      /** joseki mode: solve it from the first side, then again from the second; not offered in free exploration */
      joseki: boolean;
      onJosekiChange: (on: boolean) => void;
      /** desktop app only: split off the position at the current move as a puzzle of its own */
      onSplit?: (p: Problem) => void;
      /** the puzzle doesn't look correct: take it out of every mode (a button when given) */
      onBroken?: () => void;
    }
  /** A spaced-repetition session: shows where you are, offers Skip and Next, records the attempt. No restart (it would wipe the mistakes). */
  | {
      kind: 'session';
      position: number;
      total: number;
      isLast: boolean;
      onResult: (a: Attempt) => Promise<void> | void;
      onNext: () => void;
      onSkip: () => void;
      joseki: boolean;
      onJosekiChange: (on: boolean) => void;
      onBroken?: () => void;
    }
  /** A timed practice: solving reports the speed and the screen goes on. No paper mode, joseki or restart, which would dodge the score. */
  | { kind: 'skillbuilder'; onSolved: (r: { ms: number; mistakes: number; moves: number }) => void }
  /**
   * New Learning: green dots that are taken away one move at a time, then time trials (`src/domain/study/newLearning.ts`).
   * No paper mode, joseki, restart or undo.
   */
  | {
      kind: 'newLearning';
      /** the moves that get a dot in this attempt; null is all of them, 0 is a time trial */
      hints: number | null;
      /** the rank the puzzle has, which sets the time to beat in a time trial */
      rank: NewRank;
      /** the first mistake or hint of the attempt */
      onFail: () => void;
      /** solved, with or without mistakes; `used` is how many moves were made with dots showing */
      onSolved: (r: { used: number; ms: number; parMs: number; mistakes: number }) => void;
      isLast: boolean;
      onNext: () => void;
      onSkip: () => void;
      onBroken?: () => void;
    }
  /** The time ran out: the answer is shown for reading, and nothing is recorded. */
  | { kind: 'answer' };
