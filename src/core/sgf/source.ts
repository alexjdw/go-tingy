/**
 * Where a puzzle came from, as far as its SGF says: the source (`SO`) or copyright (`CP`) property of the first node.
 * Puzzles downloaded from OGS carry the address of the OGS puzzle. Pure.
 */
import { parseSgf } from './parser';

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
