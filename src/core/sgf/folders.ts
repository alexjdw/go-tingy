/**
 * Collections are folders of puzzles: a collection has a name, and its puzzles can sit in sub-folders
 * (`Problem.folder`, a path like "Part 1/Peep"). Pure functions for naming, laying out and browsing them.
 */
import type { Problem } from './problem';

/** The parts of a path, split on / and \, without empty, "." or ".." parts. */
export const pathParts = (p: string): string[] => p.split(/[\\/]/).filter((s) => s && s !== '.' && s !== '..');

export interface PlacedFile {
  /** file name without its folders */
  name: string;
  /** folders below the collection, joined with "/" */
  folder?: string;
}

/**
 * Lay out the paths found in a picked folder or an archive. When every path sits inside one top-level folder, that
 * folder is the suggested collection name and is dropped from the paths. Otherwise `label` (the archive name) is the
 * suggestion. A lone file with no folders is not part of any collection.
 */
export function layoutPaths(paths: string[], label?: string): { collection?: string; items: PlacedFile[] } {
  const parts = paths.map(pathParts);
  const dirs = parts.map((p) => p.slice(0, -1));
  const names = parts.map((p) => p[p.length - 1] ?? '');
  const anyDirs = dirs.some((d) => d.length > 0);
  if (paths.length < 2 && !anyDirs) return { items: names.map((name) => ({ name })) };
  const root = dirs.every((d) => d.length > 0 && d[0] === dirs[0][0]) ? dirs[0][0] : undefined;
  const inner = root ? dirs.map((d) => d.slice(1)) : dirs;
  return {
    collection: root ?? label,
    items: names.map((name, i) => ({ name, folder: inner[i].length ? inner[i].join('/') : undefined })),
  };
}

/** The line under a puzzle tile: its collection, and the last folder it sits in. */
export const captionOf = (p: Problem): string | undefined =>
  p.collection ? [p.collection, p.folder?.split('/').pop()].filter(Boolean).join(' › ') : undefined;

/**
 * The collections in a library, with how many puzzles each holds (in order of first appearance). `created` names the
 * collections the player made: they are listed even while empty, after the others.
 */
export function collectionsOf(problems: Problem[], created: string[] = []): [string, number][] {
  const m = new Map<string, number>();
  for (const p of problems) if (p.collection) m.set(p.collection, (m.get(p.collection) ?? 0) + 1);
  for (const name of created) if (!m.has(name)) m.set(name, 0);
  return [...m.entries()];
}

/** The player's own collection names with one more; unchanged for an empty name or one already there. */
export function addName(created: string[], name: string): string[] {
  const n = name.trim();
  return !n || created.includes(n) ? created : [...created, n];
}

/** The player's own collection names after a rename (two names that become one are listed once). */
export function renameName(created: string[], from: string, to: string): string[] {
  const name = to.trim();
  if (!name || name === from || !created.includes(from)) return created;
  return [...new Set(created.map((c) => (c === from ? name : c)))];
}

/** Put these puzzles in a collection (and folder), or in none. */
export function movePuzzles(problems: Problem[], ids: string[], to: Placement): Problem[] {
  const moving = new Set(ids);
  return problems.map((p) => (moving.has(p.id) ? { ...p, collection: to.collection, folder: to.folder } : p));
}

/** Is the puzzle in `folder` (a path) of its collection, or in a folder below it? An empty path is the whole collection. */
export const inFolder = (p: Problem, folder: string | null): boolean =>
  !folder || p.folder === folder || (p.folder ?? '').startsWith(folder + '/');

/**
 * The folders one level below `folder` (null: the top of the collection) in a collection, with how many puzzles
 * each holds, including everything inside it. Puzzles directly in `folder` are not listed.
 */
export function childFolders(problems: Problem[], collection: string, folder: string | null): [string, number][] {
  const prefix = folder ? folder + '/' : '';
  const m = new Map<string, number>();
  for (const p of problems) {
    if (p.collection !== collection || !p.folder || !p.folder.startsWith(prefix)) continue;
    const next = p.folder.slice(prefix.length).split('/')[0];
    if (next) m.set(next, (m.get(next) ?? 0) + 1);
  }
  return [...m.entries()];
}

/** Rename a collection; if `to` is the name of another collection, the two are merged. Empty names change nothing. */
export function renameCollection(problems: Problem[], from: string, to: string): Problem[] {
  const name = to.trim();
  if (!name || name === from) return problems;
  return problems.map((p) => (p.collection === from ? { ...p, collection: name } : p));
}

/** The puzzles of the hidden collections (`want` true), or all the others. */
export function byHidden(problems: Problem[], hidden: readonly string[], want: boolean): Problem[] {
  const set = new Set(hidden);
  return problems.filter((p) => (!!p.collection && set.has(p.collection)) === want);
}

/** Hide or unhide a collection, by name. */
export function setHidden(hidden: readonly string[], collection: string, on: boolean): string[] {
  const rest = hidden.filter((c) => c !== collection);
  return on ? [...rest, collection] : rest;
}

/**
 * The hidden list after a rename. The new name is hidden if the old one was, unless it merged into a collection that
 * exists: then that collection stays as it was. `problems` is the library before the rename.
 */
export function renameHidden(
  hidden: readonly string[],
  problems: Problem[],
  from: string,
  to: string,
  created: readonly string[] = [],
): string[] {
  const name = to.trim();
  if (!name || name === from || !hidden.includes(from)) return [...hidden];
  const merged = created.includes(name) || problems.some((p) => p.collection === name);
  return merged ? setHidden(hidden, from, false) : setHidden(setHidden(hidden, from, false), name, true);
}

/** Forget hidden names whose collection is gone, so a later collection of the same name is not hidden from the start. */
export function pruneHidden(hidden: readonly string[], problems: Problem[], created: readonly string[] = []): string[] {
  const names = new Set([...problems.map((p) => p.collection), ...created]);
  return hidden.filter((c) => names.has(c));
}

/** Where an imported puzzle goes. */
export interface Placement {
  collection?: string;
  folder?: string;
}

/**
 * Name the places of imported puzzles. `collection` is what each came with (the file, folder or archive it was in)
 * and `folder` the folders below that. With a `name`, every puzzle goes into that collection; when the puzzles
 * came from several files or archives, each of those becomes a folder of its own. With `null` (or an empty name)
 * the puzzles belong to no collection.
 */
export function placeAll(items: { collection?: string; folder?: string }[], name: string | null): Placement[] {
  const label = name?.trim();
  if (!label) return items.map(() => ({}));
  const sources = new Set(items.map((i) => i.collection).filter(Boolean));
  return items.map((i) => {
    const parts = [sources.size > 1 ? i.collection : undefined, i.folder].filter(Boolean);
    return { collection: label, folder: parts.length ? parts.join('/') : undefined };
  });
}

/** A name to offer when the player is asked what to call the imported collection. */
export function suggestName(items: { collection?: string }[]): string {
  const count = new Map<string, number>();
  for (const i of items) if (i.collection) count.set(i.collection, (count.get(i.collection) ?? 0) + 1);
  const best = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : 'New collection';
}

/** What pasted text is called: it came from no file, so it names no folder. */
export const PASTED = 'Pasted puzzle';

/**
 * A folder to offer when the import goes into a collection that is already open: the picked folder, archive or file of
 * several puzzles it all came from. Empty when there is no such name, or several (then `placeAll` gives each its own folder).
 */
export function suggestFolder(items: { collection?: string }[]): string {
  const name = items[0]?.collection;
  return name && name !== PASTED && items.every((i) => i.collection === name) ? name : '';
}
