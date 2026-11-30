/**
 * Saving a puzzle to a file: the SGF text (with the puzzle's title as the game name, so it survives the trip) and a
 * file name made from the title. Pure.
 */
import type { Problem } from '../data/samples';
import { parseSgf, toSgf } from './parser';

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

/** The puzzle as SGF text for a file: its own SGF, named after the puzzle unless it already has a game name. */
export function exportText(p: Pick<Problem, 'title' | 'sgf'>): string {
  try {
    const root = parseSgf(p.sgf);
    if (!root.props.GN?.length && p.title.trim()) root.props.GN = [p.title.trim()];
    return toSgf(root) + '\n';
  } catch {
    return p.sgf.endsWith('\n') ? p.sgf : p.sgf + '\n';
  }
}

/** Several puzzles as one SGF collection file (one game tree after another). */
export function exportManyText(ps: readonly Pick<Problem, 'title' | 'sgf'>[]): string {
  return ps.map((p) => exportText(p).trimEnd()).join('\n') + '\n';
}
