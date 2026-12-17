/**
 * Quiz categories ("Attachments"): optional, ordered lists of puzzle ids, easiest first. A category only refers to
 * puzzles (questions or tsumego), so one puzzle can be in many categories and keeps one progress. Separate from
 * collections, which are folders. Every change returns a new list. Pure TS.
 */

export interface QuizCategory {
  id: string;
  name: string;
  /** puzzle ids in order of difficulty, easiest first */
  items: string[];
  /** when its name, members or order were last chosen, epoch ms; the newer copy wins a sync */
  updatedAt: number;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const findCategory = (list: readonly QuizCategory[], name: string) => list.find((c) => sameName(c.name, name));

/** Add an empty category. An empty name, or one already taken (whatever its case), changes nothing. */
export function addCategory(
  list: QuizCategory[],
  name: string,
  now = Date.now(),
  id = `qc-${now}-${Math.random().toString(36).slice(2, 6)}`,
): QuizCategory[] {
  if (!name.trim() || findCategory(list, name)) return list;
  return [...list, { id, name: name.trim(), items: [], updatedAt: now }];
}

export const categoriesOf = (list: readonly QuizCategory[], puzzleId: string) =>
  list.filter((c) => c.items.includes(puzzleId));

/**
 * Put a puzzle in exactly these categories. Where it is new it goes last (hardest); where it already is, it keeps its
 * place.
 */
export function setMembership(
  list: QuizCategory[],
  puzzleId: string,
  categoryIds: readonly string[],
  now = Date.now(),
): QuizCategory[] {
  return list.map((c) => {
    const wanted = categoryIds.includes(c.id);
    if (wanted === c.items.includes(puzzleId)) return c;
    const items = wanted ? [...c.items, puzzleId] : c.items.filter((x) => x !== puzzleId);
    return { ...c, items, updatedAt: now };
  });
}

/**
 * Move a puzzle one place easier (-1) or harder (1) in a category. `alive` says which ids still have a puzzle: the
 * others are stepped over, so that every move is one the author can see.
 */
export function moveItem(
  list: QuizCategory[],
  categoryId: string,
  puzzleId: string,
  step: -1 | 1,
  alive: (id: string) => boolean = () => true,
  now = Date.now(),
): QuizCategory[] {
  return list.map((c) => {
    const from = c.id === categoryId ? c.items.indexOf(puzzleId) : -1;
    if (from < 0) return c;
    let to = from + step;
    while (to >= 0 && to < c.items.length && !alive(c.items[to])) to += step;
    if (to < 0 || to >= c.items.length) return c;
    const items = c.items.filter((x) => x !== puzzleId);
    items.splice(to, 0, puzzleId);
    return { ...c, items, updatedAt: now };
  });
}

/**
 * Take deleted puzzles out of every category. `updatedAt` is left alone: the deletion reaches other devices through its
 * own marker, and must not make this copy of the category win over an order chosen elsewhere. Returns the same list
 * when nothing was in it.
 */
export function removePuzzles(list: QuizCategory[], ids: Iterable<string>): QuizCategory[] {
  const drop = new Set(ids);
  let changed = false;
  const next = list.map((c) => {
    const items = c.items.filter((x) => !drop.has(x));
    if (items.length === c.items.length) return c;
    changed = true;
    return { ...c, items };
  });
  return changed ? next : list;
}

/** A category's puzzles, easiest first. Ids with no puzzle are skipped. */
export function categoryPuzzles<T extends { id: string }>(category: QuizCategory, puzzles: readonly T[]): T[] {
  const byId = new Map(puzzles.map((p) => [p.id, p]));
  return category.items.flatMap((id) => byId.get(id) ?? []);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Categories from storage or another device. Damaged entries are skipped, and an id is listed once per category. */
export function parseCategories(raw: unknown): QuizCategory[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((c) => {
    if (!isObj(c) || typeof c.id !== 'string' || typeof c.name !== 'string' || !Array.isArray(c.items)) return [];
    const items = [...new Set(c.items.filter((x): x is string => typeof x === 'string'))];
    return [{ id: c.id, name: c.name, items, updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : 0 }];
  });
}

/**
 * One category out of two copies: the one chosen later wins whole. Copies of the same moment that differ (two joined
 * lists, say) give both their puzzles, in `b`'s order first, so that devices cannot keep overwriting each other.
 */
function combine(a: QuizCategory, b: QuizCategory): QuizCategory {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b;
  return { ...b, items: [...new Set([...b.items, ...a.items])] };
}

/**
 * Categories made under one name on two devices are one: the id made first stays, the order of the copy chosen later
 * leads, and what only the other holds follows.
 */
function joinNamesakes(list: QuizCategory[]): QuizCategory[] {
  const out: QuizCategory[] = [];
  for (const c of list) {
    const at = out.findIndex((x) => sameName(x.name, c.name));
    if (at < 0) {
      out.push(c);
      continue;
    }
    const [lead, other] = c.updatedAt >= out[at].updatedAt ? [c, out[at]] : [out[at], c];
    out[at] = {
      ...lead,
      id: c.id < out[at].id ? c.id : out[at].id,
      items: [...new Set([...lead.items, ...other.items])],
    };
  }
  return out;
}

/**
 * Two devices' categories: all of them, by id; of two copies the one chosen later wins whole (a tie keeps both's puzzles).
 * Different categories with the same name are joined. Deleted puzzles and categories are left out.
 */
export function mergeCategories(
  older: readonly QuizCategory[] = [],
  newer: readonly QuizCategory[] = [],
  deleted: Record<string, number> = {},
): QuizCategory[] {
  const byId = new Map<string, QuizCategory>();
  for (const c of [...older, ...newer]) {
    const had = byId.get(c.id);
    byId.set(c.id, had ? combine(had, c) : c);
  }
  return removePuzzles(joinNamesakes([...byId.values()].filter((c) => !deleted[c.id])), Object.keys(deleted));
}
