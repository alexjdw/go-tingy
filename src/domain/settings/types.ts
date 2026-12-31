import type { StoneStyle, SurfaceId } from '../../core/go/look';
import type { PaperFrom } from '../progress/skill';

/** The color schemes the player can choose (see `src/ui/palettes.ts`). */
export type ThemeId = 'dojo' | 'paper' | 'focus' | 'path';

export type Tri = 'on' | 'off' | 'random';

export interface Settings {
  /** Unguided only: replay to a branching point and have the user mark all good moves first. */
  markChoices: Tri;
  /** Swap black and white. */
  flipColors: Tri;
  /** Solving only: show the puzzle as a still diagram, solve it in your head, then rate how it went. */
  paper: Tri;
  /** Paper mode is used only for puzzles whose spaced repetition skill has reached this level. */
  paperFrom?: PaperFrom;
  /** The app's colors (see src/ui/palettes.ts). */
  theme: ThemeId;
  /** The board's surface; "theme" takes the one that goes with the theme. */
  board: SurfaceId | 'theme';
  stones: StoneStyle;
  /** Names of the collections Browse leaves out unless "Hidden collections" is chosen. */
  hiddenCollections: string[];
  /** Teacher features (Create Lessons and the rest) are shown only when this is on. */
  teacherMode: boolean;
  /** Leave the built-in sample puzzles out of every list and mode. */
  hideSamples?: boolean;
  /** Cosmetic extras (fireworks, emoji on buttons); off shows the plain look. On unless set to false
   * (left out of the defaults so that the sync text of older versions stays the same). */
  fun?: boolean;
  /** Fireworks when a puzzle is solved (needs Fun extras too). Off unless set to true. */
  fireworks?: boolean;
  /** Offer to report an error (the cleaned text and a GitHub issue to open). On unless set to false (left out of the
   * defaults so that the sync text of older versions stays the same). */
  reportErrors?: boolean;
  /** The most non-diamond puzzles New Learning holds (10 unless set, at most 25; left out of the defaults like the above). */
  newLimit?: number;
}

export const DEFAULT_SETTINGS: Settings = {
  markChoices: 'off',
  flipColors: 'random',
  paper: 'off',
  paperFrom: 'any',
  theme: 'dojo',
  board: 'theme',
  stones: 'shell',
  hiddenCollections: [],
  teacherMode: false,
  hideSamples: false,
};
