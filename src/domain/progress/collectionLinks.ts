/**
 * Collections by reference. `Problem.collection` stays a puzzle's home; a link puts a puzzle in one more collection
 * without copying it. One entry per collection that has linked puzzles, keyed by the collection's name. Every change
 * returns a new list (or the same one when nothing changed). Pure TS.
 */

/**
 * What happened to one puzzle in one collection's links, last: linked or unlinked (`off`). `at` is when (epoch ms) and
 * `dev` the device that did it; the later `at` wins in a sync merge, a tie goes to the greater `dev`.
 */
export interface LinkMark {
  at: number;
  dev: string;
  off?: true;
}

/** Who changes links, and when: passed to every function that writes a mark. */
export interface LinkStamp {
  at: number;
  dev: string;
}

/**
 * Unlink marks (tombstones) older than this are dropped in a merge (90 days). A device that was offline for longer and
 * still holds the link may bring it back.
 */
export const TOMBSTONE_MS = 90 * 24 * 60 * 60 * 1000;

export interface CollectionLink {
  /** the collection the puzzles are linked into */
  name: string;
  /** ids of the linked puzzles, in the order they were linked: always the ids whose latest mark is not `off` (and those with no mark: older data) */
  ids: string[];
  /** when this entry last changed, epoch ms; the later copy's order leads in a sync merge */
  updatedAt: number;
  /** the latest event for each puzzle ever linked or unlinked here (missing from older versions of the app) */
  marks?: Record<string, LinkMark>;
}

interface Homed {
  id: string;
  collection?: string;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The mark that wins: later `at`, then the greater `dev`, then (same stamp) unlinked. Total, so a merge is the same both ways. */
function wins(x: LinkMark, y: LinkMark): boolean {
  if (x.at !== y.at) return x.at > y.at;
  if (x.dev !== y.dev) return x.dev > y.dev;
  return !!x.off || !y.off;
}

/** Every puzzle's latest event: the marks, and an "on" at time 0 for an id listed without one (older data). */
function events(l: CollectionLink): Map<string, LinkMark> {
  const m = new Map<string, LinkMark>();
  for (const id of l.ids) m.set(id, { at: 0, dev: '' });
  for (const [id, k] of Object.entries(l.marks ?? {})) m.set(id, k);
  return m;
}

/** An entry from its parts, ids in the given order, kept consistent with the marks; no `marks` key when it has none. */
function build(name: string, order: readonly string[], ev: Map<string, LinkMark>, updatedAt: number): CollectionLink {
  const ids: string[] = [];
  const marks: Record<string, LinkMark> = {};
  for (const [id, k] of ev) if (k.at !== 0 || k.dev !== '' || k.off) marks[id] = k;
  for (const id of order) if (ev.has(id) && !ev.get(id)!.off && !ids.includes(id)) ids.push(id);
  for (const [id, k] of ev) if (!k.off && !ids.includes(id)) ids.push(id);
  return Object.keys(marks).length ? { name, ids, updatedAt, marks } : { name, ids, updatedAt };
}

/** One entry out of two copies: per puzzle the winning event, ids in the later copy's order first. */
function combine(a: CollectionLink, b: CollectionLink): CollectionLink {
  const ea = events(a);
  const eb = events(b);
  const ev = new Map<string, LinkMark>(ea);
  for (const [id, k] of eb) {
    const had = ev.get(id);
    if (!had || !wins(had, k)) ev.set(id, k);
  }
  const aLeads = a.updatedAt !== b.updatedAt ? a.updatedAt > b.updatedAt : a.ids.join('\n') >= b.ids.join('\n');
  const [lead, other] = aLeads ? [a, b] : [b, a];
  return build(a.name, [...lead.ids, ...other.ids], ev, Math.max(a.updatedAt, b.updatedAt));
}

function parseMarks(raw: unknown): Record<string, LinkMark> {
  const out: Record<string, LinkMark> = {};
  if (!isObj(raw)) return out;
  for (const [id, k] of Object.entries(raw)) {
    if (!isObj(k) || typeof k.at !== 'number' || !Number.isFinite(k.at) || typeof k.dev !== 'string') continue;
    out[id] = k.off === true ? { at: k.at, dev: k.dev, off: true } : { at: k.at, dev: k.dev };
  }
  return out;
}

/**
 * Links from storage or another device. Damaged entries are skipped, names are joined, an id is listed once, marks are
 * checked, and `ids` is made to agree with them. Older data (no marks) reads as before. Entries with no ids and no
 * marks go; an entry with only unlink marks stays (it is what carries the unlink to the other device).
 */
export function parseCollectionLinks(raw: unknown): CollectionLink[] {
  if (!Array.isArray(raw)) return [];
  const byName = new Map<string, CollectionLink>();
  for (const c of raw) {
    if (!isObj(c) || typeof c.name !== 'string' || !c.name || !Array.isArray(c.ids)) continue;
    const ids = [...new Set(c.ids.filter((x): x is string => typeof x === 'string'))];
    const updatedAt = typeof c.updatedAt === 'number' ? c.updatedAt : 0;
    const marks = parseMarks(c.marks);
    const entry = build(c.name, ids, events({ name: c.name, ids, updatedAt, marks }), updatedAt);
    const had = byName.get(c.name);
    byName.set(c.name, had ? combine(had, entry) : entry);
  }
  return [...byName.values()].filter((c) => c.ids.length || c.marks);
}

/** The puzzles in a collection: those whose home it is plus those linked into it, once each, in library order. */
export function membersOf<T extends Homed>(
  problems: readonly T[],
  links: readonly CollectionLink[],
  name: string,
): T[] {
  const linked = new Set(links.filter((l) => l.name === name).flatMap((l) => l.ids));
  return problems.filter((p) => p.collection === name || linked.has(p.id));
}

/** The puzzles that are only in this collection: it is their home and no other collection links them. */
export function orphansOf<T extends Homed>(
  problems: readonly T[],
  links: readonly CollectionLink[],
  name: string,
): T[] {
  const elsewhere = new Set(links.filter((l) => l.name !== name).flatMap((l) => l.ids));
  return problems.filter((p) => p.collection === name && !elsewhere.has(p.id));
}

/**
 * The mark for a write: the stamp, but never earlier than the puzzle's last mark here (a clock that ran behind must
 * not make a new change lose to an old one).
 */
function stampFor(prev: LinkMark | undefined, s: LinkStamp, off: boolean): LinkMark {
  const at = prev && prev.at >= s.at ? prev.at + 1 : s.at;
  return off ? { at, dev: s.dev, off: true } : { at, dev: s.dev };
}

/** Link puzzles into a collection. Ids already linked there change nothing (the same list comes back). */
export function addLinks(
  links: CollectionLink[],
  name: string,
  ids: readonly string[],
  s: LinkStamp,
): CollectionLink[] {
  if (!name) return links;
  const have = links.find((l) => l.name === name);
  const fresh = [...new Set(ids)].filter((id) => !have?.ids.includes(id));
  if (!fresh.length) return links;
  const marks = { ...have?.marks };
  for (const id of fresh) marks[id] = stampFor(marks[id], s, false);
  const next: CollectionLink = { name, ids: [...(have?.ids ?? []), ...fresh], updatedAt: s.at, marks };
  return have ? links.map((l) => (l === have ? next : l)) : [...links, next];
}

/**
 * Unlink puzzles from one collection (they stay in the library and in their other collections). The entry keeps an
 * unlink mark for each, even when it ends up with no ids, so the other device unlinks them too.
 */
export function removeLinks(
  links: CollectionLink[],
  name: string,
  ids: readonly string[],
  s: LinkStamp,
): CollectionLink[] {
  const have = links.find((l) => l.name === name);
  const gone = have ? [...new Set(ids)].filter((id) => have.ids.includes(id)) : [];
  if (!have || !gone.length) return links;
  const marks = { ...have.marks };
  for (const id of gone) marks[id] = stampFor(marks[id], s, true);
  const next = { ...have, ids: have.ids.filter((id) => !gone.includes(id)), updatedAt: s.at, marks };
  return links.map((l) => (l === have ? next : l));
}

/**
 * Take deleted puzzles out of every collection's links, and their marks (the deleted markers sync the deletion).
 * Entries left with no ids and no marks go. `updatedAt` is left alone, as in `removePuzzles` for categories. Returns
 * the same list when nothing was in it.
 */
export function removePuzzleLinks(links: CollectionLink[], ids: Iterable<string>): CollectionLink[] {
  const drop = new Set(ids);
  let changed = false;
  const next: CollectionLink[] = [];
  for (const l of links) {
    const kept = l.ids.filter((x) => !drop.has(x));
    const markIds = Object.keys(l.marks ?? {});
    const keptMarks = markIds.filter((x) => !drop.has(x));
    if (kept.length === l.ids.length && keptMarks.length === markIds.length) {
      next.push(l);
      continue;
    }
    changed = true;
    const marks = Object.fromEntries(keptMarks.map((x) => [x, l.marks![x]]));
    const { marks: _old, ...rest } = l;
    if (kept.length || keptMarks.length)
      next.push(keptMarks.length ? { ...rest, ids: kept, marks } : { ...rest, ids: kept });
  }
  return changed ? next : links;
}

/**
 * A collection was renamed: its links come along (marks too; if `to` already has links the two are merged, the later
 * mark of a puzzle winning). `from` keeps unlink marks for what it held, so another device's old `from` entry is
 * emptied on the next sync instead of coming back.
 */
export function renameLinks(links: CollectionLink[], from: string, to: string, s: LinkStamp): CollectionLink[] {
  const src = links.find((l) => l.name === from);
  if (!src || from === to || !to) return links;
  const dest = links.find((l) => l.name === to);
  const on: Record<string, LinkMark> = { ...src.marks };
  const off: Record<string, LinkMark> = { ...src.marks };
  for (const id of src.ids) {
    on[id] = stampFor(on[id], s, false);
    off[id] = stampFor(off[id], s, true);
  }
  const moved: CollectionLink = { name: to, ids: src.ids, updatedAt: s.at, marks: on };
  const left: CollectionLink = { name: from, ids: [], updatedAt: s.at, marks: off };
  if (!dest) return links.map((l) => (l === src ? moved : l)).concat(left);
  return links.flatMap((l) => (l === src ? [left] : l === dest ? [combine(dest, moved)] : [l]));
}

/** A collection was deleted: its links go, as unlink marks, so that the deletion reaches the other device. */
export function dropCollectionLinks(links: CollectionLink[], name: string, s: LinkStamp): CollectionLink[] {
  const have = links.find((l) => l.name === name);
  if (!have || (!have.ids.length && !have.marks)) return links;
  const marks = { ...have.marks };
  for (const id of have.ids) marks[id] = stampFor(marks[id], s, true);
  return links.map((l) => (l === have ? { name, ids: [], updatedAt: s.at, marks } : l));
}

/**
 * Two devices' links, per collection and per puzzle: the later event (link or unlink) wins, a tie going to the greater
 * device id, so both devices end with the same list whichever copy they hold. Ids come in the later copy's order first.
 * Unlink marks older than `TOMBSTONE_MS` before `now` are dropped. Deleted puzzles drop out, and entries left with no
 * ids and no marks go. Links made before marks existed count as made at time 0.
 */
export function mergeCollectionLinks(
  a: readonly CollectionLink[] = [],
  b: readonly CollectionLink[] = [],
  deleted: Record<string, number> = {},
  now: number = Date.now(),
): CollectionLink[] {
  const byName = new Map<string, CollectionLink>();
  for (const l of [...a, ...b]) {
    const had = byName.get(l.name);
    byName.set(l.name, had ? combine(had, l) : l);
  }
  const cutoff = now - TOMBSTONE_MS;
  const pruned: CollectionLink[] = [];
  for (const l of byName.values()) {
    const ev = events(l);
    for (const [id, k] of ev) if (k.off && k.at < cutoff) ev.delete(id);
    const e = build(l.name, l.ids, ev, l.updatedAt);
    if (e.ids.length || e.marks) pruned.push(e);
  }
  return removePuzzleLinks(pruned, Object.keys(deleted));
}

export interface DeletePlan {
  /** puzzles to delete from the library */
  removeIds: string[];
  /** puzzles that stay but lose this collection as their home */
  clearHomeIds: string[];
  /** the links afterwards: this collection's are gone, and so are those of removed puzzles */
  links: CollectionLink[];
}

/**
 * Deleting a collection. A puzzle linked into another collection is never deleted (its home is cleared); the orphans
 * (home here, linked nowhere else) are deleted when `deleteOrphans`, otherwise they stay with no collection. Puzzles
 * linked into this collection from elsewhere only lose that link.
 */
export function deleteCollectionPlan<T extends Homed>(
  problems: readonly T[],
  links: CollectionLink[],
  name: string,
  deleteOrphans: boolean,
  s: LinkStamp,
): DeletePlan {
  const orphans = new Set(orphansOf(problems, links, name).map((p) => p.id));
  const homed = problems.filter((p) => p.collection === name).map((p) => p.id);
  const removeIds = deleteOrphans ? homed.filter((id) => orphans.has(id)) : [];
  const gone = new Set(removeIds);
  return {
    removeIds,
    clearHomeIds: homed.filter((id) => !gone.has(id)),
    links: removePuzzleLinks(dropCollectionLinks(links, name, s), removeIds),
  };
}
