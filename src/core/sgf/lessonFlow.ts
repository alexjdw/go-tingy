/**
 * The list of sections while a teacher edits them one after another (Create Lessons, then the Editor for each section).
 * Immutable: every function returns a new flow, so a parent screen can hold it between screens. A section chopped
 * again is replaced by its pieces at the same place, so the result is always flat. Pure TS, no React.
 */
import type { Section } from './lesson';

export interface FlowItem extends Section {
  /** stable between edits, for list keys */
  id: string;
  include: boolean;
}

export interface LessonFlow {
  items: FlowItem[];
  /** the section being edited; `items.length` when every included one has been passed */
  index: number;
  nextId: number;
}

const make = (sections: Section[], from: number): FlowItem[] =>
  sections.map((s, i) => ({ id: `s${from + i}`, title: s.title, sgf: s.sgf, include: true }));

/** Included sections at or after `from` (or at or before it, going `back`). */
function findIncluded(items: FlowItem[], from: number, step: 1 | -1): number {
  for (let i = from; i >= 0 && i < items.length; i += step) if (items[i].include) return i;
  return step === 1 ? items.length : -1;
}

/** A flow over the sections, at the first included one. */
export function startFlow(sections: Section[]): LessonFlow {
  const items = make(sections, 0);
  return { items, index: findIncluded(items, 0, 1), nextId: items.length };
}

export const isDone = (f: LessonFlow): boolean => f.index >= f.items.length;

/** The section being edited, or null when done. */
export const currentItem = (f: LessonFlow): FlowItem | null => f.items[f.index] ?? null;

/** "Section 2 of 6": the place of the current section among the included ones. */
export function position(f: LessonFlow): { number: number; total: number } {
  const total = f.items.filter((i) => i.include).length;
  const number = f.items.slice(0, Math.min(f.index, f.items.length)).filter((i) => i.include).length + 1;
  return { number: Math.min(number, total), total };
}

const withItems = (f: LessonFlow, items: FlowItem[], index = f.index): LessonFlow => ({ ...f, items, index });

/** Change one section (title, include, sgf). */
export function updateItem(f: LessonFlow, index: number, patch: Partial<Pick<FlowItem, 'title' | 'sgf' | 'include'>>) {
  if (!f.items[index]) return f;
  return withItems(
    f,
    f.items.map((it, i) => (i === index ? { ...it, ...patch } : it)),
  );
}

/** Save the current section's edited puzzle and go to the next included one. */
export function saveAndNext(f: LessonFlow, sgf: string, title?: string): LessonFlow {
  const it = currentItem(f);
  if (!it) return f;
  const saved = updateItem(f, f.index, { sgf, title: title?.trim() ? title.trim() : it.title });
  return { ...saved, index: findIncluded(saved.items, f.index + 1, 1) };
}

/** Leave the current section as it is and go to the next included one. */
export function skip(f: LessonFlow): LessonFlow {
  if (isDone(f)) return f;
  return { ...f, index: findIncluded(f.items, f.index + 1, 1) };
}

/** Go to the previous included section (stays where it is at the first one). */
export function back(f: LessonFlow): LessonFlow {
  const prev = findIncluded(f.items, Math.min(f.index, f.items.length) - 1, -1);
  return prev < 0 ? f : { ...f, index: prev };
}

export const canGoBack = (f: LessonFlow): boolean =>
  findIncluded(f.items, Math.min(f.index, f.items.length) - 1, -1) >= 0;

/**
 * The section at `index` chopped into `pieces`: they take its place in the list, included, and the flow stays on the
 * first of them so that each piece is edited in turn. No pieces (nothing to play) leave the flow as it was.
 */
export function replaceSection(f: LessonFlow, index: number, pieces: Section[]): LessonFlow {
  if (!f.items[index] || pieces.length === 0) return f;
  const items = [...f.items.slice(0, index), ...make(pieces, f.nextId), ...f.items.slice(index + 1)];
  return { items, index, nextId: f.nextId + pieces.length };
}

/** Move a section one place up (-1) or down (+1). The flow keeps pointing at the same section. */
export function moveItem(f: LessonFlow, index: number, by: -1 | 1): LessonFlow {
  const to = index + by;
  if (!f.items[index] || to < 0 || to >= f.items.length) return f;
  const items = [...f.items];
  [items[index], items[to]] = [items[to], items[index]];
  const at = f.index === index ? to : f.index === to ? index : f.index;
  return withItems(f, items, at);
}

/** The result: the included sections, flat and in order, as plain sections. */
export function flatten(f: LessonFlow): Section[] {
  return f.items.filter((i) => i.include).map(({ title, sgf }) => ({ title, sgf }));
}

/** Start editing from the first included section (after the list was reordered or toggled). */
export function restart(f: LessonFlow): LessonFlow {
  return { ...f, index: findIncluded(f.items, 0, 1) };
}
