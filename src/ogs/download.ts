/**
 * Take a puzzle or a whole collection from OGS by its link and turn it into library puzzles, leaving out the ones the library
 * already has (same content, see `core/sgf/hash.ts`). Runs in the background (`src/ui/useOgsTask.ts`), so it reports its progress
 * and can be stopped. Pure TS: the fetch is passed in.
 */
import { addToBatch, summarize, toProblems } from '../core/sgf/importer';
import type { Problem } from '../core/sgf/problem';
import {
  type FetchFn,
  type OgsLink,
  OGS_URL,
  OgsError,
  type OgsPuzzle,
  fetchCollection,
  fetchPuzzleWithCollection,
} from './api';
import { ogsToSgf } from './convert';

export interface DownloadResult {
  problems: Problem[];
  /** puzzles left out because the library has them already */
  duplicates: number;
  /** puzzles left out because they could not be read */
  invalid: number;
  /** things worth telling the player, like a mark OGS cannot show */
  notes: string[];
  /** the OGS collection the puzzles are from, when there is one */
  collection?: string;
  stopped?: boolean;
}

export interface DownloadOptions {
  f: FetchFn;
  token?: string;
  link: OgsLink;
  /** the content keys (`duplicateKey`) of the puzzles in the library */
  existing: Set<string>;
  /** put the puzzles in this collection; left out, they go in the OGS one (a puzzle with none stays out of every collection) */
  into?: string;
  onProgress?: (done: number, total: number) => void;
  cancelled?: () => boolean;
}

/** The number of requests a link takes: a puzzle (then its collection's details and list) or a collection (details, list). */
const requestsFor = (link: OgsLink) => (link.kind === 'puzzle' ? 3 : 2);

export async function downloadFromOgs(o: DownloadOptions): Promise<DownloadResult> {
  const total = requestsFor(o.link);
  let done = 0;
  o.onProgress?.(0, total);
  const counted: FetchFn = async (input, init) => {
    if (o.cancelled?.()) throw new OgsError('Stopped');
    const res = await o.f(input, init);
    o.onProgress?.(Math.min(++done, total), total);
    return res;
  };
  const empty: DownloadResult = { problems: [], duplicates: 0, invalid: 0, notes: [] };
  let puzzles: OgsPuzzle[];
  try {
    puzzles =
      o.link.kind === 'puzzle'
        ? (await fetchPuzzleWithCollection(counted, o.link.id, o.token)).puzzles
        : (await fetchCollection(counted, o.link.id, o.token)).puzzles;
  } catch (e) {
    if (o.cancelled?.()) return { ...empty, stopped: true };
    throw e;
  }
  // a stop in the middle can leave a part (the puzzle without its collection): never import that
  if (o.cancelled?.()) return { ...empty, stopped: true };
  o.onProgress?.(total, total);
  const notes = new Set<string>();
  const batch = [];
  let invalid = 0;
  for (const p of puzzles) {
    try {
      const r = ogsToSgf(p.data, p.name, `${OGS_URL}/puzzle/${p.id}`);
      r.warnings.forEach((w) => notes.add(w));
      batch.push({ name: r.title, text: r.sgf, collection: p.collection?.name });
    } catch (e) {
      invalid += 1;
      notes.add(`${p.name}: ${(e as Error).message}`);
    }
  }
  const entries = addToBatch([], o.existing, batch);
  const { duplicates, invalid: unreadable } = summarize(entries);
  return {
    problems: toProblems(entries, Date.now(), o.into),
    duplicates,
    invalid: invalid + unreadable,
    notes: [...notes],
    collection: puzzles.find((p) => p.collection)?.collection?.name,
  };
}
