/**
 * How a puzzle is meant to be studied, written in its SGF so that the file opens in the right mode after an import: the root
 * property `GFMODE` (a private property, which other SGF programs ignore, like `GFX`). A regular puzzle has none.
 *  - `joseki`: played from both sides (the player's own switch, "Joseki mode", starts on)
 *  - `explore`: opens in free exploration, to walk the tree (a tutorial, say)
 * The player can still change the mode on their device; Export writes the mode the puzzle has then. Pure TS.
 */
import { type SgfNode, parseSgf, toSgf } from './parser';

export type StudyMode = 'puzzle' | 'joseki' | 'explore';

export const STUDY_MODES: readonly StudyMode[] = ['puzzle', 'joseki', 'explore'];

/** The mode a game tree's root asks for; a root that says nothing (or something unknown) is a regular puzzle. */
export function studyModeOf(root: SgfNode): StudyMode {
  const v = root.props.GFMODE?.[0]?.trim().toLowerCase();
  return v === 'joseki' || v === 'explore' ? v : 'puzzle';
}

/** Write a mode into a root (a regular puzzle has no `GFMODE` at all). */
export function setStudyMode(root: SgfNode, mode: StudyMode): void {
  if (mode === 'puzzle') delete root.props.GFMODE;
  else root.props.GFMODE = [mode];
}

/** The mode an SGF text asks for; a regular puzzle when it says nothing or is not SGF. */
export function readStudyMode(sgf: string): StudyMode {
  try {
    return studyModeOf(parseSgf(sgf));
  } catch {
    return 'puzzle';
  }
}

/** The SGF text with this mode written in. Text that is not SGF is left as it is. */
export function withStudyMode(sgf: string, mode: StudyMode): string {
  try {
    const root = parseSgf(sgf);
    setStudyMode(root, mode);
    return toSgf(root);
  } catch {
    return sgf;
  }
}
