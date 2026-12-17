/**
 * Where a puzzle came from, as far as its SGF says: the source (`SO`) or copyright (`CP`) property of the first node.
 * Puzzles downloaded from OGS carry the address of the OGS puzzle; files from other sites often name the site or
 * the author. A puzzle without either is taken to be the player's own. Pure.
 */
import { parseSgf } from './parser';
import { sha256 } from './hash';

/** the source or copyright notice of an SGF, or null when it has none (or is not readable) */
export function sourceOf(sgf: string): string | null {
  try {
    const { props } = parseSgf(sgf);
    const notice = (props.SO?.[0] ?? props.CP?.[0] ?? '').trim();
    return notice || null;
  } catch {
    return null;
  }
}

/** What identifies a puzzle's content, its title and SGF as written: it differs as soon as either is edited. */
export const puzzleKey = (p: { title: string; sgf: string }) => sha256(`${p.title}\n${p.sgf}`);
