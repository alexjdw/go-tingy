/** Changes to a question and its categories while it is being edited. Every change returns a new value. Pure TS. */
import type { Problem } from '../data/samples';
import { type QuizCategory, addCategory, findCategory, setMembership } from './categories';
import { type Choice, type Quiz, cleanQuiz } from './quiz';

export const newChoiceId = () => `ch-${Math.random().toString(36).slice(2, 8)}`;

/** Move a choice one place up (-1) or down (1). */
export function moveChoice(choices: Choice[], id: string, step: -1 | 1): Choice[] {
  const from = choices.findIndex((c) => c.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= choices.length) return choices;
  const next = [...choices];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** A new choice below one with a position, starting from that position, to be changed into another answer. */
export function duplicatePosition(choices: Choice[], id: string, newId = newChoiceId()): Choice[] {
  const at = choices.findIndex((c) => c.id === id);
  const position = choices[at]?.position;
  if (!position) return choices;
  return [...choices.slice(0, at + 1), { id: newId, position }, ...choices.slice(at + 1)];
}

const TITLE_LENGTH = 60;

/** The name of a question saved without one: the start of what it asks. */
export function titleFrom(prompt: string): string {
  const line = prompt.trim().replace(/\s+/g, ' ');
  if (!line) return 'Untitled';
  const chars = Array.from(line);
  return chars.length > TITLE_LENGTH
    ? `${chars
        .slice(0, TITLE_LENGTH - 1)
        .join('')
        .trimEnd()}…`
    : line;
}

/** The question as it is saved. What else the puzzle had (its collection, for one) is kept. */
export function buildQuestion(
  initial: Problem | undefined,
  id: string,
  draft: { title: string; main: string; quiz: Quiz },
): Problem {
  const quiz = cleanQuiz(draft.quiz);
  return { ...initial, id, title: draft.title.trim() || titleFrom(quiz.prompt), sgf: draft.main, quiz };
}

/** Put the puzzle in the category with this name, making it if there is none. An empty name changes nothing. */
export function joinCategory(
  list: QuizCategory[],
  name: string,
  puzzleId: string,
  now = Date.now(),
  id?: string,
): QuizCategory[] {
  const next = addCategory(list, name, now, id);
  const category = findCategory(next, name);
  if (!category || category.items.includes(puzzleId)) return next;
  const mine = next.filter((c) => c.items.includes(puzzleId)).map((c) => c.id);
  return setMembership(next, puzzleId, [...mine, category.id], now);
}

/** Put the puzzle into a category, or take it out. */
export function toggleMembership(
  list: QuizCategory[],
  categoryId: string,
  puzzleId: string,
  now = Date.now(),
): QuizCategory[] {
  const mine = list.filter((c) => c.items.includes(puzzleId)).map((c) => c.id);
  const next = mine.includes(categoryId) ? mine.filter((x) => x !== categoryId) : [...mine, categoryId];
  return setMembership(list, puzzleId, next, now);
}

const sameItems = (a: QuizCategory, b: QuizCategory) =>
  a.name === b.name && a.items.length === b.items.length && a.items.every((x, i) => x === b.items[i]);

/**
 * What to save of the categories after editing: undefined when the author left them as they were. A category that was
 * changed and changed back is given as it was, so it does not count as newer than another device's copy, and a new one
 * that ended up empty is dropped.
 */
export function changedCategories(before: QuizCategory[], draft: QuizCategory[]): QuizCategory[] | undefined {
  const had = new Map(before.map((c) => [c.id, c]));
  let changed = false;
  const out = draft.flatMap((c) => {
    const old = had.get(c.id);
    if (old && sameItems(old, c)) return [old];
    if (!old && !c.items.length) return [];
    changed = true;
    return [c];
  });
  return changed ? out : undefined;
}
