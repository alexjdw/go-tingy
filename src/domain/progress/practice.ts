/**
 * What the study modes offer for a puzzle, decided from its progress: pure helpers behind the tile buttons.
 */
import { type Attempt, type Level, computeSkill } from './skill';

/** A puzzle is "easy" for pruning when its skill level is gold or silver. */
export const isEasy = (level: Level) => level === 'gold' || level === 'silver';

/** Ids with a score of 0: never attempted, or every recent attempt failed. */
export const zeroScore = (ids: readonly string[], progress: Record<string, Attempt[]>) =>
  ids.filter((id) => computeSkill(progress[id]).score === 0);

const LEVEL_RANK: Record<Level, number> = { gold: 5, silver: 4, green: 3, yellow: 2, red: 1, new: 0 };

/**
 * Ids ordered from easiest to hardest, so the puzzles most worth pruning come first: by skill level (gold, then
 * silver, ...), then by score, then by how many attempts back that up. Puzzles never attempted come last.
 */
export function easiestFirst(ids: readonly string[], progress: Record<string, Attempt[]>): string[] {
  const skill = (id: string) => computeSkill(progress[id]);
  return [...ids].sort((a, b) => {
    const x = skill(a);
    const y = skill(b);
    return LEVEL_RANK[y.level] - LEVEL_RANK[x.level] || y.score - x.score || y.attempts - x.attempts;
  });
}
