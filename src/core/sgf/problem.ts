import type { Quiz } from '../quiz/quiz';

/** A puzzle (or a multiple choice question) in the library. */
export interface Problem {
  id: string;
  title: string;
  sgf: string;
  /** SHA-256 of the SGF in a canonical form (`src/sgf/hash.ts`): equal puzzles share it. Not the id; set when saved. */
  sgfHash?: string;
  /** The collection (a named folder of puzzles) this puzzle is in, chosen when it was imported. */
  collection?: string;
  /** Folders below the collection, "Part 1/Peep". */
  folder?: string;
  builtin?: boolean;
  /** the player marked it as not correct: it is left out of every mode until it is fixed (Settings > Review broken) */
  broken?: boolean;
  /** the puzzle's id on OGS (online-go.com) once it was imported from there or sent there, so a second send changes it */
  ogsId?: number;
  /** a key for the title and SGF as last sent to OGS (see `shareKey`): sharing a collection again sends only what changed */
  ogsHash?: string;
  /**
   * Set when the puzzle was downloaded (its SGF names a source, see `sourceOf`): its `puzzleKey` as it came. While the puzzle still has
   * that key it is someone else's work and is never sent to OGS (see `src/ogs/share.ts`); editing it makes it the player's own version.
   */
  sourceKey?: string;
  /** present on a multiple choice question (see `src/quiz`) */
  quiz?: Quiz;
}
