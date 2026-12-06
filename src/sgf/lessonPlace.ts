/** The collection step of Create Lessons: what the teacher picked becomes the list `placeLesson` takes. Pure TS. */
export interface PlaceChoice {
  /** existing or new collections, in the order picked: the first is each puzzle's home */
  names: string[];
  /** "All puzzles": no collection */
  root: boolean;
  /** do not save to the library at all */
  none: boolean;
}

export const EMPTY_CHOICE: PlaceChoice = { names: [], root: false, none: false };

const clean = (n: string) => n.trim().replace(/\s+/g, ' ');

/** Pick or unpick a collection name (a new name is typed in; blanks are ignored). Picking one clears "none". */
export function toggleName(c: PlaceChoice, name: string): PlaceChoice {
  const n = clean(name);
  if (!n) return c;
  const names = c.names.includes(n) ? c.names.filter((x) => x !== n) : [...c.names, n];
  return { ...c, names, none: false };
}

export const toggleRoot = (c: PlaceChoice): PlaceChoice => ({ ...c, root: !c.root, none: false });

/** "None" excludes every other choice. */
export const toggleNone = (c: PlaceChoice): PlaceChoice =>
  c.none ? EMPTY_CHOICE : { names: [], root: false, none: true };

/** Something is picked, so the step can go on. */
export const isChosen = (c: PlaceChoice): boolean => c.none || c.root || c.names.length > 0;

/**
 * The argument of `placeLesson`: none gives no collections (nothing is saved); named collections come first (the first
 * is the home); the root alone gives `[null]`, and next to names it adds nothing (a puzzle with a home is in "All puzzles").
 */
export function collectionsFor(c: PlaceChoice): (string | null)[] {
  if (c.none) return [];
  if (c.names.length) return [...c.names];
  return c.root ? [null] : [];
}

/** The name a lesson's SGF file gets: the first collection picked, else the lesson's own name. */
export const exportName = (c: PlaceChoice, fallback: string): string => c.names[0] ?? (clean(fallback) || 'Lesson');
