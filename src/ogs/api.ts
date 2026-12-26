/**
 * The OGS (online-go.com) REST API for puzzles, https://online-go.com/api-docs/. Pure TS: the browser's `fetch` is passed in,
 * so the tests can stand in for the server. Reading puzzles needs no account. Writing needs an OAuth2 access token with
 * the `write` scope (`src/ui/ogsAuth.ts`); a token is only ever sent in the Authorization header, and never put in an
 * error message.
 */
import type { OgsPuzzleData } from './convert';

export const OGS_URL = 'https://online-go.com';
export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export interface OgsPuzzle {
  id: number;
  name: string;
  data: OgsPuzzleData;
  /** the collection it is in, when the server says */
  collection?: { id: number; name: string };
}
export interface OgsCollection {
  id: number;
  name: string;
  puzzles: OgsPuzzle[];
}

/** What a pasted OGS link names. */
export type OgsLink = { kind: 'puzzle' | 'collection'; id: number };

/**
 * A link to a puzzle (`/puzzle/45`) or a collection (`/puzzle-collection/18`, `/puzzle/collection/18`), with or without
 * the site's name, `https://` or a trailing slash or query. Null for anything else.
 */
export function parseOgsLink(text: string): OgsLink | null {
  const t = text.trim();
  const m =
    /^(?:https?:\/\/)?(?:www\.)?online-go\.com\/(puzzle-collection|puzzle\/collection|puzzle)\/(\d+)\/?(?:[?#].*)?$/i.exec(
      t,
    );
  if (!m) return null;
  return { kind: m[1].toLowerCase() === 'puzzle' ? 'puzzle' : 'collection', id: Number(m[2]) };
}

export class OgsError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    /** the error underneath (the network's own, a reply that was not JSON), for the report */
    readonly cause?: unknown,
  ) {
    super(message);
  }
}

const bearer = (token?: string): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {});

async function send(f: FetchFn, path: string, init: RequestInit = {}): Promise<unknown> {
  let res: Response;
  try {
    res = await f(`${OGS_URL}${path}`, init);
  } catch (e) {
    throw new OgsError('Could not reach OGS (are you online?)', undefined, e);
  }
  if (res.status === 404) throw new OgsError('OGS has no such puzzle, or it is private', 404);
  if (res.status === 401 || res.status === 403)
    throw new OgsError('OGS did not accept the sign-in. Sign in to OGS again in Settings', res.status);
  if (res.status === 429) throw new OgsError('OGS asked us to slow down. Try again in a minute', 429);
  if (!res.ok) {
    // the server's own words, if it gives them (never the request, which could hold a token)
    let why = '';
    try {
      const body = (await res.json()) as { detail?: unknown; error?: unknown };
      const w = body.detail ?? body.error;
      if (typeof w === 'string') why = `: ${w.slice(0, 200)}`;
    } catch {
      // no readable body
    }
    throw new OgsError(`OGS could not do that (error ${res.status}${why})`, res.status);
  }
  try {
    return await res.json();
  } catch (e) {
    // an answer that is not JSON (a proxy's error page, a dropped connection half way)
    throw new OgsError('OGS gave an answer this app could not read. Try again later', undefined, e);
  }
}

interface RawPuzzle {
  id?: unknown;
  name?: unknown;
  puzzle?: unknown;
  collection?: { id?: unknown; name?: unknown } | null;
}

function toPuzzle(raw: RawPuzzle): OgsPuzzle | null {
  const data = raw.puzzle as OgsPuzzleData | undefined;
  if (typeof raw.id !== 'number' || !data || typeof data !== 'object' || !data.move_tree) return null;
  const c = raw.collection;
  return {
    id: raw.id,
    name: typeof raw.name === 'string' && raw.name ? raw.name : (data.name ?? `Puzzle ${raw.id}`),
    data,
    collection: c && typeof c.id === 'number' && typeof c.name === 'string' ? { id: c.id, name: c.name } : undefined,
  };
}

export async function fetchPuzzle(f: FetchFn, id: number, token?: string): Promise<OgsPuzzle> {
  const p = toPuzzle((await send(f, `/api/v1/puzzles/${id}`, { headers: bearer(token) })) as RawPuzzle);
  if (!p) throw new OgsError('OGS gave an answer this app could not read. Try again later');
  return p;
}

/**
 * What a puzzle link stands for. OGS opens a puzzle of a collection on its own page and does not show the collection's
 * number, but the puzzle's answer names its collection: so the whole collection is taken, the puzzle itself first among
 * equals (it is kept even when the collection's list leaves it out). A collection that cannot be read (private, or OGS
 * is down) leaves just the puzzle.
 */
export async function fetchPuzzleWithCollection(
  f: FetchFn,
  id: number,
  token?: string,
): Promise<{ puzzles: OgsPuzzle[]; collection?: { id: number; name: string } }> {
  const puzzle = await fetchPuzzle(f, id, token);
  if (!puzzle.collection) return { puzzles: [puzzle] };
  try {
    const whole = await fetchCollection(f, puzzle.collection.id, token);
    const puzzles = whole.puzzles.some((p) => p.id === id) ? whole.puzzles : [puzzle, ...whole.puzzles];
    return { puzzles, collection: { id: whole.id, name: whole.name } };
  } catch {
    return { puzzles: [puzzle] };
  }
}

/** Most puzzles taken from one collection at once. */
export const MAX_COLLECTION = 500;

/** A collection with all its puzzles (one request for the details, one for the puzzles). */
export async function fetchCollection(f: FetchFn, id: number, token?: string): Promise<OgsCollection> {
  const headers = bearer(token);
  const info = (await send(f, `/api/v1/puzzles/collections/${id}`, { headers })) as { name?: unknown };
  const list = await send(f, `/api/v1/puzzles/collections/${id}/puzzles/`, { headers });
  if (!Array.isArray(list)) throw new OgsError('OGS gave an answer this app could not read. Try again later');
  const name = typeof info.name === 'string' && info.name ? info.name : `OGS collection ${id}`;
  const puzzles = list
    .slice(0, MAX_COLLECTION)
    .map((r) => toPuzzle({ ...(r as RawPuzzle), collection: { id, name } }))
    .filter((p): p is OgsPuzzle => p !== null);
  return { id, name, puzzles };
}

const json = (token: string, body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...bearer(token) },
  body: JSON.stringify(body),
});

/** The body OGS takes to make or change a puzzle: the puzzle's own fields and its board size and type beside them. */
const body = (data: OgsPuzzleData) => ({
  name: data.name,
  puzzle: data,
  width: data.width,
  height: data.height,
  type: data.puzzle_type,
  collection: data.puzzle_collection === undefined ? undefined : Number(data.puzzle_collection),
});

/**
 * What OGS answers to a write is not always the full puzzle; the id is what matters, and the rest is what we just sent. A write
 * that went through must not look like a failure (the puzzle would be sent twice on a retry).
 */
function afterWrite(answer: unknown, sent: OgsPuzzleData, knownId?: number): OgsPuzzle {
  const raw = (answer ?? {}) as RawPuzzle;
  const full = toPuzzle(raw);
  if (full) return full;
  const id = typeof raw.id === 'number' ? raw.id : knownId;
  if (id === undefined) throw new OgsError('OGS gave an answer this app could not read. Try again later');
  const name = typeof raw.name === 'string' && raw.name ? raw.name : (sent.name ?? `Puzzle ${id}`);
  return { id, name, data: sent };
}

/** Make a puzzle on OGS (into `data.puzzle_collection` if it names one). Needs a token with the write scope. */
export async function createPuzzle(f: FetchFn, token: string, data: OgsPuzzleData): Promise<OgsPuzzle> {
  return afterWrite(await send(f, '/api/v1/puzzles/', json(token, body(data))), data);
}

/** Change a puzzle that is the signed-in player's own. */
export async function updatePuzzle(f: FetchFn, token: string, id: number, data: OgsPuzzleData): Promise<OgsPuzzle> {
  const init = { ...json(token, body(data)), method: 'PUT' };
  return afterWrite(await send(f, `/api/v1/puzzles/${id}/`, init), data, id);
}

/** The player's own collections, to choose where a puzzle goes. OGS filters by the owner's number, not the name. */
export async function myCollections(f: FetchFn, token: string): Promise<{ id: number; name: string }[]> {
  const me = (await send(f, '/api/v1/me/', { headers: bearer(token) })) as { id?: unknown };
  if (typeof me.id !== 'number') throw new OgsError('OGS gave an answer this app could not read. Try again later');
  const page = (await send(f, `/api/v1/puzzles/collections/?owner=${me.id}&page_size=100`, {
    headers: bearer(token),
  })) as { results?: { id?: unknown; name?: unknown }[] };
  return (page.results ?? []).flatMap((c) =>
    typeof c.id === 'number' && typeof c.name === 'string' ? [{ id: c.id, name: c.name }] : [],
  );
}

/** Who the token belongs to (their username), or throws if it is no good. */
export async function whoAmI(f: FetchFn, token: string): Promise<string> {
  const me = (await send(f, '/api/v1/me/', { headers: bearer(token) })) as { username?: unknown };
  if (typeof me.username !== 'string')
    throw new OgsError('OGS gave an answer this app could not read. Try again later');
  return me.username;
}

/** Make a collection of the player's own. Private ones are seen only by them. */
export async function createCollection(
  f: FetchFn,
  token: string,
  name: string,
  isPrivate: boolean,
): Promise<{ id: number; name: string }> {
  const c = (await send(
    f,
    '/api/v1/puzzles/collections/',
    json(token, { name, private: isPrivate, price: '0.00' }),
  )) as {
    id?: unknown;
    name?: unknown;
  };
  if (typeof c.id !== 'number') throw new OgsError('OGS gave an answer this app could not read. Try again later');
  return { id: c.id, name: typeof c.name === 'string' ? c.name : name };
}

/** Make one of the player's own collections public (anyone with the link can open it) or private again. */
export async function setCollectionPrivate(f: FetchFn, token: string, id: number, isPrivate: boolean): Promise<void> {
  await send(f, `/api/v1/puzzles/collections/${id}/`, { ...json(token, { private: isPrivate }), method: 'PATCH' });
}

/** The player's collection of this name (capitals do not matter), if they have one: a puzzle goes there instead of a copy being made. */
export const findCollection = (list: { id: number; name: string }[] | null | undefined, name: string) =>
  list?.find((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase());
