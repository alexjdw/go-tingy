/**
 * Share a collection through OGS: make (or find) the player's OGS collection of the same name, make it public so that anyone
 * with its link can import it (Import SGF > OGS link), and send the puzzles. Sharing again changes only the puzzles that
 * changed since (`ogsHash`), so a second run, or one that stopped half way, costs little of the request budget (see
 * `limiter.ts`: no hourly cap, one write every 5 seconds).
 * Pure TS: the fetch is passed in.
 */
import { sha256 } from '../core/sgf/hash';
import { sourceOf } from '../core/sgf/source';
import {
  type FetchFn,
  OGS_URL,
  OgsError,
  createCollection,
  createPuzzle,
  findCollection,
  myCollections,
  setCollectionPrivate,
  updatePuzzle,
} from './api';
import { sgfToOgs } from './convert';

export interface SharePuzzle {
  id: string;
  title: string;
  sgf: string;
  ogsId?: number;
  ogsHash?: string;
  /** the player's own creation (`Problem.mine`) */
  mine?: boolean;
}

/** a puzzle that is on OGS now */
export interface Shared {
  id: string;
  ogsId: number;
  hash: string;
}

export interface ShareResult {
  /** the OGS collection, once there is one */
  collectionId?: number;
  /** puzzles sent in this run (also when the run stopped early) */
  sent: Shared[];
  /** puzzles still to send */
  left: number;
  /** why it stopped before the end */
  stopped?: 'cancelled' | 'error';
  error?: string;
  /** the error itself, for the report of a failed run */
  failure?: unknown;
}

/** What identifies a puzzle's content on OGS: its title and SGF. */
export const shareKey = (p: { title: string; sgf: string }) => sha256(`${p.title}\n${p.sgf}`);

/**
 * Only the player's own creations are ever sent: a puzzle made here, or one the player marked as theirs. A puzzle sent by an
 * earlier version counts too, if its SGF names no source. Everything downloaded, from OGS or any other site, edited or not,
 * stays out.
 */
export const isOwn = (p: SharePuzzle) => p.mine === true || (p.ogsId !== undefined && sourceOf(p.sgf) === null);

/** the puzzles that may be sent */
export const ownOf = (puzzles: SharePuzzle[]) => puzzles.filter(isOwn);

/** The puzzles that are not on OGS yet, or changed since they were sent. */
export const pendingOf = (puzzles: SharePuzzle[]) =>
  ownOf(puzzles).filter((p) => p.ogsId === undefined || p.ogsHash !== shareKey(p));

export const collectionLink = (id: number) => `${OGS_URL}/puzzle-collection/${id}`;

export interface ShareOptions {
  f: FetchFn;
  token: string;
  /** the collection's name here; the OGS collection has the same one */
  name: string;
  puzzles: SharePuzzle[];
  onProgress?: (done: number, total: number) => void;
  cancelled?: () => boolean;
}

export async function shareCollection(o: ShareOptions): Promise<ShareResult> {
  const todo = pendingOf(o.puzzles);
  const result: ShareResult = { sent: [], left: todo.length };
  // nothing of the player's own here (a collection that was only downloaded): leave OGS alone, make no collection there
  if (!ownOf(o.puzzles).length) return result;
  try {
    const twin = findCollection(await myCollections(o.f, o.token), o.name);
    if (twin) {
      result.collectionId = twin.id;
      await setCollectionPrivate(o.f, o.token, twin.id, false);
    } else {
      result.collectionId = (await createCollection(o.f, o.token, o.name, false)).id;
    }
    o.onProgress?.(0, todo.length);
    for (const p of todo) {
      if (o.cancelled?.()) {
        result.stopped = 'cancelled';
        break;
      }
      const { data } = sgfToOgs(p.sgf, { title: p.title, collection: result.collectionId });
      let sent;
      try {
        sent =
          p.ogsId !== undefined
            ? await updatePuzzle(o.f, o.token, p.ogsId, data)
            : await createPuzzle(o.f, o.token, data);
      } catch (e) {
        // not the player's own puzzle (it came from someone else on OGS), or gone from OGS: make their own copy
        if (p.ogsId !== undefined && e instanceof OgsError && (e.status === 403 || e.status === 404))
          sent = await createPuzzle(o.f, o.token, data);
        else throw e;
      }
      result.sent.push({ id: p.id, ogsId: sent.id, hash: shareKey(p) });
      result.left -= 1;
      o.onProgress?.(result.sent.length, todo.length);
    }
  } catch (e) {
    result.stopped = 'error';
    result.error = e instanceof OgsError ? e.message : 'Something went wrong talking to OGS';
    result.failure = e;
  }
  return result;
}
