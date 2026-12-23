/**
 * Saving a puzzle to a file: the SGF text (with the puzzle's title as the game name, so it survives the trip) and a
 * file name made from the title. Pure.
 */
import type { Problem } from './problem';
import { parseSgf, toSgf } from './parser';
import { setStudyMode, studyModeOf } from './studyMode';

/** A file name from a title: no characters a file system refuses, no dots or spaces at the ends, ending in `.sgf`. */
export function exportFileName(title: string): string {
  const base = title
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .trim()
    .slice(0, 80)
    .trim();
  return `${base || 'puzzle'}.sgf`;
}

/**
 * The puzzle as SGF text for a file: its own SGF, named after the puzzle unless it already has a game name, and with the mode it
 * opens in (`GFMODE`, see `studyMode.ts`): joseki when the player has joseki mode on for it (`joseki`), explore when its SGF
 * says so, else none.
 */
export function exportText(p: Pick<Problem, 'title' | 'sgf'>, joseki = false): string {
  try {
    const root = parseSgf(p.sgf);
    setStudyMode(root, joseki ? 'joseki' : studyModeOf(root) === 'explore' ? 'explore' : 'puzzle');
    if (!root.props.GN?.length && p.title.trim()) root.props.GN = [p.title.trim()];
    return toSgf(root) + '\n';
  } catch {
    return p.sgf.endsWith('\n') ? p.sgf : p.sgf + '\n';
  }
}

/** Several puzzles as one SGF collection file (one game tree after another). */
export function exportManyText(
  ps: readonly (Pick<Problem, 'title' | 'sgf'> & { id?: string })[],
  joseki: readonly string[] = [],
): string {
  return ps.map((p) => exportText(p, p.id !== undefined && joseki.includes(p.id)).trimEnd()).join('\n') + '\n';
}
