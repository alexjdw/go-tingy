/**
 * The stats a tile shows when you hover over it or long-press it: where the puzzle stands in every mode.
 * Pure: it builds lines of text from the saved state.
 */
import { type LearningState, inCategory, puzzleTimedLevel } from './learning';
import { type Attempt, REVIEW_DAYS, computeSkill } from './skill';

export interface StatRow {
  label: string;
  value: string;
}

export interface StatSection {
  title: string;
  rows: StatRow[];
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const TIMED_NAMES = { none: 'No level yet', green: 'Green', gold: 'Gold', diamond: 'Diamond' } as const;

/** "now", or how long until the puzzle is due again. */
export function dueText(history: Attempt[] | undefined, now = Date.now()): string {
  if (!history?.length) return 'Not started';
  const at = history[history.length - 1].at + REVIEW_DAYS[computeSkill(history).level] * 86_400_000;
  if (at <= now) return 'Due now';
  const minutes = Math.ceil((at - now) / 60_000);
  if (minutes <= 90) return `In ${minutes} min`;
  const days = Math.ceil((at - now) / 86_400_000);
  return days <= 1 ? 'Tomorrow' : `In ${days} days`;
}

export interface StatsInput {
  id: string;
  history: Attempt[] | undefined;
  learning: LearningState;
  joseki: boolean;
  /** a multiple choice question: only spaced repetition applies to it */
  question?: boolean;
  now?: number;
}

/** Spaced repetition, Skillbuilder and joseki, whether or not the puzzle is in them. A question has only the first. */
export function tileStats(i: StatsInput): StatSection[] {
  const skill = computeSkill(i.history);

  const spaced: StatSection = { title: 'Spaced repetition', rows: [] };
  if (!inCategory(i.learning, 'spaced', i.id)) spaced.rows.push({ label: 'Status', value: 'Not added' });
  else spaced.rows.push({ label: 'Status', value: 'In your reviews' });
  if (i.history?.length) {
    spaced.rows.push(
      { label: 'Level', value: cap(skill.level) },
      {
        label: 'Right first time',
        value: `${Math.round(skill.accuracy * 100)}% of ${skill.attempts === 1 ? '1 try' : `${skill.attempts} tries`}`,
      },
      { label: 'Next review', value: dueText(i.history, i.now) },
    );
  } else spaced.rows.push({ label: 'Reviews', value: 'None yet' });

  if (i.question) return [spaced];

  const learning: StatSection = { title: 'Skillbuilder', rows: [] };
  const result = i.learning.scores[i.id];
  if (!result?.seen) learning.rows.push({ label: 'Status', value: 'Not shown yet' });
  else {
    learning.rows.push(
      {
        label: 'Level',
        value: result.best ? TIMED_NAMES[puzzleTimedLevel(i.learning, i.id)] : TIMED_NAMES.none,
      },
      { label: 'Best score', value: result.best ? result.best.score.toFixed(1) : 'None yet' },
      { label: 'Solved', value: String(result.runs ?? 0) },
    );
  }

  const joseki: StatSection = { title: 'Joseki mode', rows: [{ label: 'Both sides', value: i.joseki ? 'On' : 'Off' }] };
  const step = i.learning.newSteps?.[i.id];
  if (!inCategory(i.learning, 'new', i.id) || !step) return [spaced, learning, joseki];
  const fresh: StatSection = {
    title: 'New Learning',
    rows: [
      { label: 'Rank', value: step.rank === 'none' ? 'None yet' : cap(step.rank) },
      {
        label: 'Green dots',
        value: step.hints === null ? 'Every move' : step.hints === 0 ? 'None (time trial)' : String(step.hints),
      },
    ],
  };
  return [spaced, fresh, learning, joseki];
}
