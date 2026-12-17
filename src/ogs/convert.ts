/**
 * Puzzles as OGS (online-go.com) keeps them, and as SGF. Pure TS (no React, no network).
 *
 * OGS stores a puzzle as JSON: `initial_state` (the setup stones as strings of two-letter coordinates), the player to move,
 * the board size and a `move_tree` of `{x, y, branches}` nodes that carry `correct_answer` / `wrong_answer` flags, a `text`
 * comment and `marks`. That covers the stones, the solution tree, comments and the marks OGS has (cross, letter, triangle,
 * square, circle); it has nothing for arrows, territory or influence, eye diagrams, a cropped view or a place in a folder.
 *
 * What OGS cannot hold is kept in a block at the end of `puzzle_description`, `⟦goflash1 {json}⟧`, that only this app reads: the
 * properties of each node that have no OGS form, by the node's place in the tree (`0.1` is the second branch of the first
 * branch). The block is cut off on the way back in; if it is missing or damaged (someone edited the puzzle on OGS) the
 * puzzle is simply a plain OGS puzzle. Other OGS players see the block, so it is short and says what it is.
 */
import {
  type Dims,
  type SgfNode,
  boardDims,
  comment,
  firstMoveColor,
  formatSize,
  nodeMove,
  parseSgf,
  pointList,
  pointToSgf,
  sgfToPoint,
  toSgf,
} from '../core/sgf/parser';

export interface OgsMark {
  x: number;
  y: number;
  marks: Record<string, string | boolean>;
}

export interface OgsNode {
  x: number;
  y: number;
  text?: string;
  correct_answer?: boolean;
  wrong_answer?: boolean;
  marks?: OgsMark[];
  branches?: OgsNode[];
}

/** The `puzzle` object of an OGS puzzle. */
export interface OgsPuzzleData {
  name?: string;
  puzzle_description?: string;
  initial_player?: 'black' | 'white';
  width: number;
  height: number;
  initial_state?: { black?: string; white?: string };
  move_tree: OgsNode;
  puzzle_type?: string;
  puzzle_rank?: string | number;
  puzzle_collection?: string | number;
  mode?: string;
  puzzle_player_move_mode?: string;
  puzzle_opponent_move_mode?: string;
}

/** OGS mark names and the SGF properties they are. `letter` and `transient_letter` carry text, so they are labels (LB). */
const MARK_PROP: Record<string, string> = {
  cross: 'MA',
  x: 'MA',
  triangle: 'TR',
  square: 'SQ',
  circle: 'CR',
};
const PROP_MARK: Record<string, string> = { MA: 'cross', TR: 'triangle', SQ: 'square', CR: 'circle' };

/** Properties that have an OGS form (or none that matters), so they are not copied into the block. */
const NATIVE = new Set([
  'GM',
  'FF',
  'CA',
  'AP',
  'ST',
  'SZ',
  'GN',
  'PL',
  'AB',
  'AW',
  'B',
  'W',
  'C',
  'TE',
  'BM',
  'LB',
  'SO',
  ...Object.keys(PROP_MARK),
]);

const A = 97;
const letter = (n: number) => String.fromCharCode(A + n);

// ---------- the block ----------
/**
 * The block's tag carries its format version: `⟦goflash1 {json}⟧`. The reader for each version is kept in `READERS`; a breaking
 * change adds a version (and the writer moves to it) instead of changing an old reader, so every puzzle ever sent still
 * imports (okf/puzzles/ogs.md, "Compatibility rule"). `gf` is the tag the first puzzles were written with, before the rename.
 */
const TAG = 'goflash';
const OLD_TAGS = ['gf'];
const CLOSE = '⟧';
/** the version the writer produces */
const CURRENT = 1;
type Props = Record<string, string[]>;
interface Block {
  /** the root's properties */
  r?: Props;
  /** the others by place in the tree */
  n?: Record<string, Props>;
}

/** version 1: the root's properties in `r`, the others by place in the tree in `n` */
const readV1 = (raw: unknown): Block | null => (raw && typeof raw === 'object' ? (raw as Block) : null);
const READERS: Record<number, (raw: unknown) => Block | null> = { 1: readV1 };

const TAGS = new RegExp(`⟦(?:${[TAG, ...OLD_TAGS].join('|')})(\\d+) `, 'g');

/**
 * The description with the block cut off, and the block (null when there is none, or it is damaged). `newer` is the version
 * of a block this app is too old to read: it is cut off too, and the caller should say so.
 */
export function splitBlock(description: string): { text: string; block: Block | null; newer?: number } {
  let last: RegExpExecArray | null = null;
  for (const m of description.matchAll(TAGS)) last = m;
  if (!last) return { text: description, block: null };
  const at = last.index;
  const end = description.indexOf(CLOSE, at);
  const text = description.slice(0, at).replace(/\s+$/, '');
  if (end < 0) return { text, block: null };
  const version = Number(last[1]);
  const read = READERS[version];
  if (!read) return { text, block: null, newer: version };
  try {
    return { text, block: read(JSON.parse(description.slice(at + last[0].length, end))) };
  } catch {
    return { text, block: null };
  }
}

/** The block written after the description. `⟧` inside the data is escaped so it can never end the block early. */
const writeBlock = (b: Block) => `⟦${TAG}${CURRENT} ` + JSON.stringify(b).replace(/⟧/g, '\\u27e7') + CLOSE;

const isProps = (v: unknown): v is Props =>
  !!v &&
  typeof v === 'object' &&
  Object.values(v).every((a) => Array.isArray(a) && a.every((s) => typeof s === 'string'));

// ---------- OGS -> SGF ----------
/** Two-letter coordinates, "dbda" -> db, da. Anything that is not letters in pairs is ignored. */
function stones(s: string | undefined): string[] {
  const out: string[] = [];
  const t = (s ?? '').trim();
  for (let i = 0; i + 1 < t.length; i += 2) {
    const pair = t.slice(i, i + 2);
    if (/^[a-z]{2}$/.test(pair)) out.push(pair);
  }
  return out;
}

const newNode = (props: Props, parent: SgfNode | null): SgfNode => ({ props, children: [], parent });

function addMarks(props: Props, marks: OgsMark[] | undefined, dims: Dims) {
  for (const m of marks ?? []) {
    if (!Number.isInteger(m.x) || !Number.isInteger(m.y) || m.x < 0 || m.y < 0 || m.x >= dims.cols || m.y >= dims.rows)
      continue;
    const pt = letter(m.x) + letter(m.y);
    for (const [k, v] of Object.entries(m.marks ?? {})) {
      if (typeof v === 'string' && (k === 'letter' || k === 'transient_letter')) (props.LB ??= []).push(`${pt}:${v}`);
      else if (v && MARK_PROP[k]) (props[MARK_PROP[k]] ??= []).push(pt);
    }
  }
}

/** Where `at` ("0.1.0") is in the tree, or null when the tree has no such place. */
function nodeAt(root: SgfNode, at: string): SgfNode | null {
  let n: SgfNode | undefined = root;
  for (const i of at.split('.')) {
    n = n.children[Number(i)];
    if (!n) return null;
  }
  return n;
}

export interface OgsConversion {
  sgf: string;
  title: string;
  /** what could not be kept, in words */
  warnings: string[];
}

/** An OGS puzzle as SGF, with whatever this app's block in its description restores. */
export function ogsToSgf(data: OgsPuzzleData, title?: string, source?: string): OgsConversion {
  const warnings: string[] = [];
  const cols = Math.floor(data.width);
  const rows = Math.floor(data.height);
  if (!(cols >= 2 && rows >= 2)) throw new Error('This puzzle has no usable board size');
  const dims = { cols, rows };
  const { text: description, block, newer } = splitBlock(data.puzzle_description ?? '');
  if (newer)
    warnings.push(
      'This puzzle was made by a newer version of this app, so some of its marks and graphics were left out',
    );
  const first = data.initial_player === 'white' ? 'W' : 'B';
  const root = newNode({ GM: ['1'], FF: ['4'], SZ: [formatSize(dims)], PL: [first] }, null);
  const name = (title ?? data.name ?? '').trim();
  if (name) root.props.GN = [name];
  if (source) root.props.SO = [source];
  const black = stones(data.initial_state?.black);
  const white = stones(data.initial_state?.white);
  if (black.length) root.props.AB = black;
  if (white.length) root.props.AW = white;
  const rootText = [description.trim(), data.move_tree?.text?.trim()].filter(Boolean).join('\n\n');
  if (rootText) root.props.C = [rootText];
  addMarks(root.props, data.move_tree?.marks, dims);

  let skipped = 0;
  const build = (src: OgsNode, parent: SgfNode, color: 'B' | 'W') => {
    for (const b of src.branches ?? []) {
      const onBoard = Number.isInteger(b.x) && Number.isInteger(b.y) && b.x >= 0 && b.y >= 0;
      if (onBoard && (b.x >= cols || b.y >= rows)) {
        skipped++;
        continue;
      }
      const props: Props = { [color]: [onBoard ? letter(b.x) + letter(b.y) : ''] };
      if (b.correct_answer) props.TE = ['1'];
      if (b.wrong_answer) props.BM = ['1'];
      if (b.text?.trim()) props.C = [b.text.trim()];
      addMarks(props, b.marks, dims);
      const node = newNode(props, parent);
      parent.children.push(node);
      build(b, node, color === 'B' ? 'W' : 'B');
    }
  };
  if (data.move_tree) build(data.move_tree, root, first);
  if (skipped) warnings.push(`${skipped} move${skipped === 1 ? ' was' : 's were'} off the board and left out`);

  if (block) {
    const merge = (n: SgfNode | null, props: unknown) => {
      if (!n || !isProps(props)) return;
      for (const [k, v] of Object.entries(props)) if (!(k in n.props) && !NATIVE.has(k)) n.props[k] = v;
    };
    merge(root, block.r);
    let lost = 0;
    for (const [at, props] of Object.entries(block.n ?? {})) {
      const n = /^\d+(\.\d+)*$/.test(at) ? nodeAt(root, at) : null;
      if (n) merge(n, props);
      else lost++;
    }
    if (lost)
      warnings.push('The puzzle was changed on OGS, so some marks and graphics from this app could not be restored');
  }
  return { sgf: toSgf(root), title: name || 'OGS puzzle', warnings };
}

// ---------- SGF -> OGS ----------
export interface OgsExport {
  data: OgsPuzzleData;
  warnings: string[];
}

export interface ExportOptions {
  /** the puzzle's name on OGS */
  title: string;
  /** OGS's own kind of puzzle; life and death when left out */
  type?: string;
  /** the OGS collection it goes into */
  collection?: string | number;
  rank?: string | number;
}

/** A puzzle as OGS stores it. What OGS has no place for goes in the block; the warnings say what OGS will not show. */
export function sgfToOgs(sgf: string, options: ExportOptions): OgsExport {
  const root = parseSgf(sgf);
  const dims = boardDims(root);
  const warnings: string[] = [];
  const sidecar: Block = {};
  const leftover = (n: SgfNode) => {
    const out: Props = {};
    for (const [k, v] of Object.entries(n.props)) if (!NATIVE.has(k)) out[k] = v;
    return Object.keys(out).length ? out : null;
  };
  const marksOf = (n: SgfNode): OgsMark[] => {
    const at = new Map<string, OgsMark>();
    const put = (pt: string, key: string, value: string | boolean) => {
      const p = sgfToPoint(pt, dims);
      if (!p) return;
      const k = `${p.x},${p.y}`;
      const m = at.get(k) ?? { x: p.x, y: p.y, marks: {} };
      m.marks[key] = value;
      at.set(k, m);
    };
    for (const [prop, name] of Object.entries(PROP_MARK))
      for (const p of pointList(n.props[prop], dims)) put(pointToSgf(p), name, true);
    for (const v of n.props.LB ?? []) {
      const i = v.indexOf(':');
      if (i > 0 && v.slice(i + 1)) put(v.slice(0, i), 'letter', v.slice(i + 1));
    }
    return [...at.values()];
  };

  const rootLeft = leftover(root);
  if (rootLeft) sidecar.r = rootLeft;
  const first = firstMoveColor(root);
  let flattened = 0;
  let colorBreaks = 0;
  const branches = (n: SgfNode, color: 'B' | 'W', path: string): OgsNode[] => {
    const out: OgsNode[] = [];
    for (const c of n.children) {
      const mv = nodeMove(c, dims);
      if (!mv) {
        // a node with no move (setup stones in the middle of a solution) has no form in OGS: what follows takes its place
        flattened++;
        out.push(...branches(c, color, path));
        continue;
      }
      if (mv.color !== color) colorBreaks++;
      const at = path ? `${path}.${out.length}` : String(out.length);
      const node: OgsNode = { x: mv.point?.x ?? -1, y: mv.point?.y ?? -1 };
      const text = comment(c).trim();
      if (text) node.text = text;
      if (c.props.TE) node.correct_answer = true;
      if (c.props.BM) node.wrong_answer = true;
      const marks = marksOf(c);
      if (marks.length) node.marks = marks;
      const left = leftover(c);
      if (left) (sidecar.n ??= {})[at] = left;
      const next = branches(c, mv.color === 'B' ? 'W' : 'B', at);
      if (next.length) node.branches = next;
      out.push(node);
    }
    return out;
  };
  const tree: OgsNode = { x: -1, y: -1 };
  const rootMarks = marksOf(root);
  if (rootMarks.length) tree.marks = rootMarks;
  const top = branches(root, first, '');
  if (top.length) tree.branches = top;

  if (flattened)
    warnings.push(`${flattened} step${flattened === 1 ? '' : 's'} without a move were left out (OGS cannot show them)`);
  if (colorBreaks)
    warnings.push('Some moves do not alternate in color; OGS plays the colors in turn, so they will differ there');
  if (sidecar.r || sidecar.n)
    warnings.push(
      'OGS cannot show some of your marks and graphics. They are saved at the end of the description, which other players there see too',
    );

  const description = [comment(root).trim(), sidecar.r || sidecar.n ? writeBlock(sidecar) : '']
    .filter(Boolean)
    .join('\n\n');
  const state = (key: 'AB' | 'AW') => pointList(root.props[key], dims).map(pointToSgf).join('');
  const data: OgsPuzzleData = {
    name: options.title,
    puzzle_description: description,
    initial_player: first === 'W' ? 'white' : 'black',
    width: dims.cols,
    height: dims.rows,
    initial_state: { black: state('AB'), white: state('AW') },
    move_tree: tree,
    puzzle_type: options.type ?? 'life_and_death',
    puzzle_rank: String(options.rank ?? '0'),
    mode: 'puzzle',
    puzzle_player_move_mode: 'free',
    puzzle_opponent_move_mode: 'automatic',
  };
  if (options.collection !== undefined) data.puzzle_collection = String(options.collection);
  return { data, warnings };
}
