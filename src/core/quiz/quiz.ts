/**
 * Multiple choice questions about go positions, "select all that apply": the player picks every choice that is right
 * and submits. A question is a `Problem` with a `quiz`; its `sgf` holds the main position and is empty when the
 * question has no board of its own. Pure TS.
 */
import { parseSgf } from '../sgf/parser';

export interface Choice {
  id: string;
  text?: string;
  /** a setup-only SGF: board size, open edges, stones, marks, arrows and territory */
  position?: string;
  correct?: true;
}

export interface Quiz {
  prompt: string;
  choices: Choice[];
  /** shown with the answer */
  explanation?: string;
}

export const MIN_CHOICES = 2;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const filled = (s: string | undefined) => !!s?.trim();

const optionalString = (v: unknown) => v === undefined || typeof v === 'string';

const isChoice = (v: unknown): v is Choice =>
  isObj(v) &&
  typeof v.id === 'string' &&
  optionalString(v.text) &&
  optionalString(v.position) &&
  (v.correct === undefined || v.correct === true);

/**
 * The question stored on a puzzle (from storage or another device), or null if there is none that can be read. Only the
 * shape is checked; `quizErrors` says whether it makes a good question.
 */
export function parseQuiz(raw: unknown): Quiz | null {
  if (!isObj(raw) || typeof raw.prompt !== 'string' || !optionalString(raw.explanation)) return null;
  if (!Array.isArray(raw.choices) || !raw.choices.every(isChoice)) return null;
  return raw as unknown as Quiz;
}

/** Is this a still position: an SGF that can be read and has no moves? */
function isPosition(sgf: string): boolean {
  try {
    const root = parseSgf(sgf);
    return !root.children.length && !root.props.B && !root.props.W;
  } catch {
    return false;
  }
}

/** What stops a question from being saved, as sentences for the author. Empty when it is fine. */
export function quizErrors(q: Quiz): string[] {
  const out: string[] = [];
  if (!filled(q.prompt)) out.push('Write the question.');
  if (q.choices.length < MIN_CHOICES) out.push(`Add at least ${MIN_CHOICES} choices.`);
  q.choices.forEach((c, i) => {
    if (!filled(c.text) && !filled(c.position)) out.push(`Choice ${i + 1} needs text, a position or both.`);
    else if (filled(c.position) && !isPosition(c.position!))
      out.push(`Choice ${i + 1} has a position that can't be read.`);
  });
  if (!q.choices.some((c) => c.correct)) out.push('Mark at least one choice as correct.');
  return out;
}

/** A question as it is saved: texts trimmed, empty fields left out. */
export function cleanQuiz(q: Quiz): Quiz {
  const explanation = q.explanation?.trim();
  return {
    prompt: q.prompt.trim(),
    choices: q.choices.map((c) => ({
      id: c.id,
      ...(filled(c.text) ? { text: c.text!.trim() } : {}),
      ...(filled(c.position) ? { position: c.position } : {}),
      ...(c.correct ? { correct: true as const } : {}),
    })),
    ...(explanation ? { explanation } : {}),
  };
}

/** How one choice turned out: rightly picked, correct but not picked, wrongly picked, or rightly left alone. */
export type ChoiceResult = 'right' | 'missed' | 'wrong' | 'left';

export function choiceResult(c: Choice, picked: ReadonlySet<string>): ChoiceResult {
  if (picked.has(c.id)) return c.correct ? 'right' : 'wrong';
  return c.correct ? 'missed' : 'left';
}

/** Select all that apply: right only when exactly the correct choices were picked. */
export const isRightAnswer = (q: Quiz, picked: ReadonlySet<string>) =>
  q.choices.every((c) => picked.has(c.id) === !!c.correct);

/** The question of a puzzle, or null when it is an ordinary puzzle (or its question can't be read). */
export const quizOf = (p: { quiz?: unknown }): Quiz | null => parseQuiz(p.quiz);

/** Is this a question rather than a puzzle? Only meaningful for entries that pass `fitsFormat`. */
export const isQuestion = (p: { quiz?: unknown }) => !!p.quiz;

type Entry = { id?: unknown; title?: unknown; sgf?: unknown; quiz?: unknown };

function matches(p: Entry): boolean {
  const quiz = parseQuiz(p.quiz);
  if (!quiz || typeof p.id !== 'string' || typeof p.title !== 'string' || typeof p.sgf !== 'string') return false;
  if (p.sgf && !isPosition(p.sgf)) return false;
  return !quizErrors(quiz).length && new Set(quiz.choices.map((c) => c.id)).size === quiz.choices.length;
}

const checked = new WeakMap<object, boolean>();

/**
 * May this library entry be shown? An entry with a `quiz` (from storage or another device) must be exactly a question
 * as the editor saves one; anything else is never shown or opened. It is only hidden: the stored data is left alone.
 * Entries without a `quiz` are ordinary puzzles and are not checked here.
 */
export function fitsFormat(p: Entry): boolean {
  if (p.quiz === undefined) return true;
  let ok = checked.get(p);
  if (ok === undefined) checked.set(p, (ok = matches(p)));
  return ok;
}

/** Seconds a question counts as par when it is answered in a spaced-repetition session. */
export const QUIZ_PAR_MS = 30_000;
