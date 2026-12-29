import { type Board } from '../../core/go/board';
import { initialBoard } from '../../core/go/setup';
import { type Graphics, NO_GRAPHICS, readGraphics } from '../../core/sgf/graphics';
import { doublePassEnd, doublePassStart } from '../../core/sgf/doublePass';
import { MARK_KINDS, type MarkKind, splitLabel } from '../../core/sgf/markup';
import { type EyeTarget, type PlacedMark, DIAGRAM_KINDS, checkDiagram, diagramTargets } from './eyes';
import { preferredChild, solutionKids } from './lines';
import type { Attempt } from '../progress/skill';
import type { Tri } from '../settings/types';
import {
  type Color,
  type Dims,
  type OpenEdges,
  type Point,
  type SgfNode,
  boardDims,
  comment,
  containsCorrect,
  firstMoveColor,
  flipColors,
  isLineEnd,
  isWrongNode,
  leadsOnlyToFailure,
  nodeMove,
  openEdges,
  parseSgf,
  pointList,
} from '../../core/sgf/parser';

export type Mode = 'guided' | 'unguided' | 'explore';
export type Status = 'playing' | 'solved';
/**
 * replay: auto-playing up to the branching point; mark: user marks good moves; play: normal solving
 */
export type Phase = 'replay' | 'mark' | 'play';

/** How long a screen waits between the player's stone and the opponent's reply, so the reply is seen coming. */
export const REPLY_DELAY_MS = 200;
/** How long a double pass stays on the screen before the next step, so that its marks and comment can be read. */
export const DOUBLE_PASS_PAUSE_MS = 1500;

export interface EngineOptions {
  markChoices?: Tri;
  flipColors?: Tri;
  rng?: () => number;
  /** Do not ask for a diagram's eyes after the correct stamp (a timed run), and show its marks as they are. */
  noDiagram?: boolean;
  /** Timed runs: choose the opponent's reply from the candidates (instead of at random). */
  chooseReply?: (node: SgfNode, candidates: SgfNode[]) => SgfNode | null;
  /** Timed runs: refuse a correct move that leads only to lines already solved. */
  acceptMove?: (child: SgfNode) => boolean;
  /**
   * Joseki mode: which side the player takes. 'first' (the default) plays the puzzle's first color. 'second' plays
   * the other color: the first move is played for you, then you answer it.
   */
  side?: 'first' | 'second';
  /** Use this color flipping instead of choosing one (so a joseki's second side matches its first). */
  flipped?: boolean;
}

export interface Markup {
  kind: MarkKind | 'LB';
  point: Point;
  label?: string;
}

export interface Snapshot {
  board: Board;
  /** Current tree node, or null when the user has left the SGF's variations (explore only). */
  node: SgfNode | null;
  toPlay: Color;
  last: Point | null;
  status: Status;
  message: string;
}

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const other = (c: Color): Color => (c === 'B' ? 'W' : 'B');

/** Resolve an on / random / off setting ("random" is a coin toss). */
export function rollTri(setting: Tri | undefined, rng: () => number = Math.random): boolean {
  return setting === 'on' ? true : setting === 'random' ? rng() < 0.5 : false;
}

/** Decide whether this puzzle is shown with the colors flipped, from the setting. */
export const chooseFlip = rollTri;

export class StudyEngine {
  root!: SgfNode;
  dims!: Dims;
  /** Sides drawn without a border (display only). */
  open!: OpenEdges;
  playerColor!: Color;
  /** the color that plays first in the puzzle (the player, unless they have the second side) */
  firstColor!: Color;
  snap!: Snapshot;
  flipped = false;
  phase: Phase = 'play';
  /** Points the user has marked as candidate good moves (mark phase). */
  marks: Point[] = [];
  mistakes = 0;
  /** the player's correct moves so far (for a speed score) */
  playerMoves = 0;
  /** Count of stones placed; bumps on every placement (drives the stone animation). */
  placed = 0;
  hasMarkPhase = false;
  /** Learner moves actually played for free at the start (guided learning). */

  private history: Snapshot[] = [];
  /** The opponent's answer to the player's last move, waiting to be played (see `play`'s `deferReply`). */
  private pendingReply: SgfNode | null = null;
  private afterReplay: 'mark' | 'play' = 'mark';
  private plan: SgfNode[] = [];
  private planIdx = 0;
  private anyExplicit = false;
  /** The color flip chosen when the puzzle first loaded; a restart keeps it. */
  private lockedFlip: boolean | undefined;
  private rng: () => number;

  constructor(
    private sgf: string,
    readonly mode: Mode,
    private opts: EngineOptions = {},
  ) {
    this.rng = opts.rng ?? Math.random;
    this.setup();
  }

  private resolve(t: Tri | undefined) {
    return t === 'on' ? true : t === 'random' ? this.rng() < 0.5 : false;
  }

  private setup() {
    this.root = parseSgf(this.sgf);
    this.flipped =
      this.opts.flipped ?? this.lockedFlip ?? (this.mode !== 'explore' && this.resolve(this.opts.flipColors));
    this.lockedFlip = this.flipped;
    if (this.flipped) flipColors(this.root);
    this.dims = boardDims(this.root);
    this.open = openEdges(this.root);
    this.firstColor = firstMoveColor(this.root);
    this.playerColor = this.opts.side === 'second' ? other(this.firstColor) : this.firstColor;
    this.anyExplicit = containsCorrect(this.root);
    this.history = [];
    this.pendingReply = null;
    this.mistakes = 0;
    this.playerMoves = 0;
    this.placed = 0;
    this.marks = [];
    this.plan = [];
    this.planIdx = 0;
    this.phase = 'play';
    this.hasMarkPhase = false;
    this.afterReplay = 'mark';
    this.snap = this.initial();
    this.stage = null;
    const second = this.opts.side === 'second' && this.mode !== 'explore';
    // the other side of a joseki starts with the first move played for you
    const opening = second ? this.openingMove() : null;
    if (second && opening) {
      this.plan = [opening];
      this.phase = 'replay';
      this.afterReplay = 'play';
    } else if (this.mode === 'unguided' && this.resolve(this.opts.markChoices)) {
      const path = this.findChoicePath();
      if (path) {
        this.plan = path;
        this.phase = 'replay';
        this.hasMarkPhase = true;
        if (!path.length) this.enterMark();
      }
    }
    // a diagram puzzle with no move to play starts at the marking of the eyes
    if (!this.root.children.length && this.mode !== 'explore' && !this.opts.noDiagram) {
      if (diagramTargets(this.root, this.dims).length) {
        this.plan = [];
        this.phase = 'play';
        this.hasMarkPhase = false;
        this.finishLine('Mark the eyes.');
      }
    }
  }

  private initial(): Snapshot {
    const board = initialBoard(this.root, this.dims);
    return { board, node: this.root, toPlay: this.firstColor, last: null, status: 'playing', message: '' };
  }

  /** The first move of a correct line, for the player who takes the second side; null if there is no reply to play. */
  private openingMove(): SgfNode | null {
    const kids = solutionKids(this.root, this.dims, this.firstColor).filter((k) => !isLineEnd(k));
    if (!kids.length) return null;
    return this.opts.chooseReply?.(this.root, kids) ?? kids[Math.floor(this.rng() * kids.length)];
  }

  reset() {
    this.setup();
  }

  // ---------- correctness ----------

  /**
   * A move counts as a good choice if anything in its subtree is marked correct. If the problem has no
   * explicit correct marks at all, fall back to "doesn't lead only to failure".
   */
  private isGood(c: SgfNode): boolean {
    if (isWrongNode(c)) return false;
    return containsCorrect(c) || (!this.anyExplicit && !leadsOnlyToFailure(c));
  }

  private goodChildren(n: SgfNode): SgfNode[] {
    return n.children.filter((c) => this.isGood(c));
  }

  /** Path (excluding root) to a random learner-turn node that has 2+ good choices, or null. */
  private findChoicePath(): SgfNode[] | null {
    const cands: SgfNode[][] = [];
    const walk = (n: SgfNode, path: SgfNode[]) => {
      if (isLineEnd(n)) return;
      const good = this.goodChildren(n);
      const m = good[0] && nodeMove(good[0], this.dims);
      if (m && m.color === this.playerColor && good.length >= 2) cands.push(path);
      for (const c of good) walk(c, [...path, c]);
    };
    walk(this.root, []);
    return cands.length ? cands[Math.floor(this.rng() * cands.length)] : null;
  }

  // ---------- multiple choice (A/B/C labels) ----------

  /**
   * Lettered points at the current node; when present (and it's the learner's turn) only these may be played.
   * The letters are choices only if at least one of them is a correct branch. Otherwise the author is using them to
   * explain something on the board, and the player may play anywhere.
   */
  choicePoints(): Point[] {
    const s = this.snap;
    if (!s.node || s.toPlay !== this.playerColor) return [];
    const labelled = (s.node.props.LB ?? []).map(splitLabel).filter((l) => /^[A-Z]$/.test(l.text));
    if (labelled.length < 2) return [];
    const points = labelled.map((l) => pointList([l.pt], this.dims)[0]).filter(Boolean);
    const correct = this.goodChildren(s.node)
      .map((c) => nodeMove(c, this.dims))
      .filter((m) => m && m.color === this.playerColor && m.point)
      .map((m) => m!.point!);
    return points.some((p) => correct.some((q) => same(p, q))) ? points : [];
  }

  // ---------- replay + mark phases ----------

  /** Advance the replay by one move. Returns true if a move was played. */
  replayStep(): boolean {
    if (this.phase !== 'replay') return false;
    return this.step();
  }

  private step(): boolean {
    const node = this.plan[this.planIdx++];
    const m = node && nodeMove(node, this.dims);
    const s = this.snap;
    let board = s.board;
    if (m) {
      const r = board.play(m.point, m.color);
      if (r) board = r.board;
      this.placed++;
    }
    this.snap = {
      board,
      node,
      toPlay: m ? other(m.color) : s.toPlay,
      last: m?.point ?? null,
      status: 'playing',
      message: '',
    };
    if (this.planIdx >= this.plan.length) {
      if (this.afterReplay === 'mark') this.enterMark();
      else this.enterPlay();
    }
    return !!m;
  }

  private enterPlay() {
    this.phase = 'play';
    this.snap = { ...this.snap, message: '' };
  }

  private enterMark() {
    this.phase = 'mark';
    this.snap = { ...this.snap, message: 'Mark every move that could be correct, then submit.' };
  }

  toggleMark(p: Point): boolean {
    if (this.phase !== 'mark' || this.snap.board.get(p)) return false;
    const cp = this.choicePoints();
    if (cp.length && !cp.some((q) => same(q, p))) return false;
    this.marks = this.marks.some((m) => same(m, p)) ? this.marks.filter((m) => !same(m, p)) : [...this.marks, p];
    return true;
  }

  /** Check marks against the good moves. All must be marked, and nothing else. */
  submitMarks(): 'ok' | 'wrong' {
    const node = this.snap.node!;
    const want = this.goodChildren(node)
      .map((c) => nodeMove(c, this.dims))
      .filter((m) => m && m.color === this.playerColor && m.point)
      .map((m) => m!.point!);
    const ok = want.length === this.marks.length && want.every((w) => this.marks.some((m) => same(m, w)));
    if (ok) {
      this.phase = 'play';
      this.marks = [];
      this.snap = { ...this.snap, message: 'Right — those are all the good moves. Now choose one and play it.' };
      return 'ok';
    }
    this.mistakes++;
    this.snap = { ...this.snap, message: 'Not quite — a marked move is wrong, or a good move is missing.' };
    return 'wrong';
  }

  // ---------- history ----------

  get canUndo() {
    if (this.mode === 'explore') return this.canBack;
    return this.phase === 'play' && this.history.length > 0;
  }

  undo() {
    if (!this.canUndo) return;
    if (this.mode === 'explore') {
      this.back();
      return;
    }
    this.pendingReply = null; // a reply that had not been played yet is dropped with the move it answered
    let prev = this.history.pop()!;
    // rewind to before the learner's last move, skipping the opponent's reply
    // (and past the position where a double pass is still to be played: the player cannot move there)
    while (
      (prev.toPlay !== this.playerColor || (prev.node && this.nextAutomatic(prev.node, prev.toPlay))) &&
      this.history.length
    )
      prev = this.history.pop()!;
    this.snap = prev;
  }

  // ---------- walking the tree (explore) ----------

  /** Is there a position before this one? On the tree that is the parent; off the tree, the move before. */
  get canBack(): boolean {
    if (this.mode !== 'explore' || this.phase !== 'play') return false;
    return this.snap.node ? this.snap.node.parent !== null : this.history.length > 0;
  }

  /** Is there a move to step forward to? Only along the tree. */
  get canForward(): boolean {
    return this.mode === 'explore' && this.phase === 'play' && !!this.snap.node && this.snap.node.children.length > 0;
  }

  /** One step back: to the parent in the tree, or, after leaving the tree, to the previous position. */
  back(): boolean {
    if (!this.canBack) return false;
    const n = this.snap.node;
    // a double pass is one step: back from its end goes to the node before it
    if (n?.parent) return this.jumpTo(doublePassStart(n, this.dims)?.parent ?? n.parent);
    this.snap = this.history.pop()!;
    return true;
  }

  /** One step forward along the preferred branch (see `preferredChild`). */
  forward(): boolean {
    const next = this.snap.node && this.canForward ? preferredChild(this.snap.node) : null;
    // a double pass is one step: forward goes over both passes
    const child = next && (doublePassEnd(next, this.dims) ?? next);
    if (!child || !this.jumpTo(child)) return false;
    if (this.snap.last) this.placed++;
    return true;
  }

  /** Go to any node of the puzzle's tree (explore only). Returns false for a node that is not in this tree. */
  jumpTo(node: SgfNode): boolean {
    if (this.mode !== 'explore' || this.phase !== 'play') return false;
    const path: SgfNode[] = [];
    let top: SgfNode = node;
    for (let n: SgfNode | null = node; n; n = n.parent) {
      top = n;
      if (n.parent) path.unshift(n);
    }
    if (top !== this.root) return false;
    let board = initialBoard(this.root, this.dims);
    let toPlay = this.firstColor;
    let last: Point | null = null;
    for (const n of path) {
      const m = nodeMove(n, this.dims);
      if (!m) continue;
      board = board.play(m.point, m.color)?.board ?? board;
      toPlay = other(m.color);
      last = m.point;
    }
    this.history = [];
    this.snap = { board, node, toPlay, last, status: 'playing', message: comment(node) };
    return true;
  }

  private commit(next: Snapshot) {
    if (next.last) this.placed++;
    this.history.push(this.snap);
    this.snap = next;
  }

  // ---------- queries ----------

  /** Points of good continuations from the current node (guided hints / explore book moves). */
  bookMoves(): Point[] {
    const node = this.snap.node;
    if (!node || (this.mode !== 'explore' && isLineEnd(node))) return [];
    const out: Point[] = [];
    for (const c of node.children) {
      if (this.mode !== 'explore' && leadsOnlyToFailure(c)) continue;
      const m = nodeMove(c, this.dims);
      if (m?.point) out.push(m.point);
    }
    return out;
  }

  /** The end of a diagram puzzle shows the maker's eye marks only once the player has marked them. */
  private get diagramHidden(): boolean {
    const node = this.snap.node;
    return (
      !!node &&
      !this.opts.noDiagram &&
      this.mode !== 'explore' &&
      this.snap.status !== 'solved' &&
      diagramTargets(node, this.dims).length > 0
    );
  }

  markup(): Markup[] {
    const node = this.snap.node;
    if (!node) return [];
    const out: Markup[] = [];
    const hide = this.diagramHidden;
    for (const kind of MARK_KINDS)
      if (!hide || !DIAGRAM_KINDS.includes(kind))
        for (const point of pointList(node.props[kind], this.dims)) out.push({ kind, point });
    if (hide && this.diagramStage) out.push(...this.stage!.marks);
    for (const v of node.props.LB ?? []) {
      const { pt, text: label } = splitLabel(v);
      const point = pointList([pt], this.dims)[0];
      if (point) out.push({ kind: 'LB', point, label });
    }
    return out;
  }

  /** Arrows and shaded territory of the current position. */
  graphics(): Graphics {
    const g = this.snap.node ? readGraphics(this.snap.node.props, this.dims) : NO_GRAPHICS;
    return this.diagramHidden ? { ...g, eyes: [] } : g;
  }

  comment(): string {
    return this.snap.node ? comment(this.snap.node) : '';
  }

  /** Expected par time (ms) for the speed score: grows with solution length. */
  parMs(): number {
    let depth = 0;
    let n: SgfNode | undefined = this.root;
    while (n && !isLineEnd(n)) {
      const next: SgfNode | undefined = n.children.find((c) => !leadsOnlyToFailure(c));
      if (!next) break;
      if (nodeMove(next, this.dims)?.color === this.playerColor) depth++;
      n = next;
    }
    return 6000 + 5000 * Math.max(1, depth) + (this.hasMarkPhase ? 6000 : 0);
  }

  // ---------- playing ----------

  private pickReply(node: SgfNode): SgfNode | null {
    const good = node.children.filter((c) => !leadsOnlyToFailure(c));
    const pool = good.length ? good : node.children;
    if (!pool.length) return null;
    if (this.opts.chooseReply) return this.opts.chooseReply(node, pool);
    return pool[Math.floor(this.rng() * pool.length)];
  }

  /**
   * Play at a point. Returns 'illegal' | 'wrong' | 'ok' | 'solved', or 'redundant' when a timed run
   * refuses a correct move that only leads to lines already solved (no mistake, nothing played).
   */
  /**
   * Is the opponent's reply still to be played? Only after `play(p, { deferReply: true })`; the player cannot move
   * meanwhile.
   */
  get replyPending(): boolean {
    return this.pendingReply !== null;
  }

  /**
   * Play a point for the player. The opponent's reply normally follows at once; with `deferReply` it waits and is
   * played by `playReply()` instead, so a screen can show the player's stone first. 'ok' then means that a reply
   * is waiting (check `replyPending`), and 'solved' is only ever returned when no reply was left to play.
   */
  play(
    p: Point,
    { deferReply = false }: { deferReply?: boolean } = {},
  ): 'illegal' | 'wrong' | 'ok' | 'solved' | 'redundant' {
    const s = this.snap;
    if (s.status === 'solved' || this.phase !== 'play' || this.pendingReply || this.diagramStage) return 'illegal';
    if (this.mode === 'explore') return this.playExplore(p);

    if (this.mode === 'unguided') {
      const cp = this.choicePoints();
      if (cp.length && !cp.some((q) => same(q, p))) {
        this.snap = { ...s, message: 'Choose one of the lettered points.' };
        return 'illegal';
      }
    }

    const node = s.node!;
    const res = s.board.play(p, s.toPlay);
    if (!res) return 'illegal';
    const match = node.children.find((c) => {
      const m = nodeMove(c, this.dims);
      return m?.point && same(m.point, p) && m.color === s.toPlay;
    });
    if (!match || leadsOnlyToFailure(match)) {
      this.mistakes++;
      const why = match ? comment(match) : '';
      this.snap = { ...s, message: why || 'Not the move — try again.' };
      return 'wrong';
    }
    if (this.opts.acceptMove && !this.opts.acceptMove(match)) {
      this.snap = { ...s, message: 'Correct, but you already solved that line. Find another correct move.' };
      return 'redundant';
    }
    this.playerMoves++;
    const opp = other(s.toPlay);
    const msg = comment(match);
    this.commit({ board: res.board, node: match, toPlay: opp, last: p, status: 'playing', message: msg });
    if (isLineEnd(match)) return this.finishLine(msg);
    const reply = this.pickReply(match);
    if (!reply || !nodeMove(reply, this.dims)) return 'ok';
    this.pendingReply = reply;
    if (deferReply) return 'ok';
    let result: 'none' | 'ok' | 'solved' = 'ok';
    while (this.pendingReply) result = this.playReply();
    return result === 'solved' ? 'solved' : 'ok';
  }

  /** The marking of the eyes after the correct stamp: the maker's targets and what the player has put down so far. */
  private stage: { node: SgfNode; targets: EyeTarget[]; marks: PlacedMark[] } | null = null;

  /** A solved line that ends in a diagram is not over until the eyes are marked; any other is solved. */
  private finishLine(msg: string): 'solved' | 'ok' {
    const node = this.snap.node;
    const targets = node && !this.opts.noDiagram && this.mode !== 'explore' ? diagramTargets(node, this.dims) : [];
    if (node && targets.length) {
      this.stage = { node, targets, marks: [] };
      this.snap = { ...this.snap, message: msg || 'Correct! Now mark the eyes.' };
      return 'ok';
    }
    this.snap = { ...this.snap, status: 'solved', message: msg || 'Correct!' };
    return 'solved';
  }

  /** Is the player to mark the eyes now (the line is solved, the diagram is not)? */
  get diagramStage(): boolean {
    return !!this.stage && this.stage.node === this.snap.node && this.snap.status === 'playing';
  }

  /** How many marks the diagram takes in all, and how many are down. */
  get diagramCount(): { total: number; placed: number } {
    return this.diagramStage
      ? { total: this.stage!.targets.length, placed: this.stage!.marks.length }
      : { total: 0, placed: 0 };
  }

  /**
   * Put an eye mark on a point, replacing the mark there; the same mark again takes it off. Never more marks than
   * the diagram has eyes: 'full' when there is no mark left to put down.
   */
  toggleDiagramMark(kind: MarkKind, p: Point): 'ok' | 'full' | 'illegal' {
    if (!this.diagramStage || !DIAGRAM_KINDS.includes(kind)) return 'illegal';
    const st = this.stage!;
    const at = st.marks.findIndex((m) => same(m.point, p));
    if (at >= 0) {
      const had = st.marks[at].kind;
      st.marks.splice(at, 1);
      if (had !== kind) st.marks.push({ kind, point: p });
    } else if (st.marks.length >= st.targets.length) {
      this.snap = { ...this.snap, message: `There are only ${st.targets.length}: take a mark off first.` };
      return 'full';
    } else st.marks.push({ kind, point: p });
    this.snap = { ...this.snap };
    return 'ok';
  }

  /** Check the marks: 'solved' when every eye has its mark and there are no others, else a mistake and a hint. */
  checkDiagram(): 'solved' | 'wrong' | 'illegal' {
    if (!this.diagramStage) return 'illegal';
    const st = this.stage!;
    const r = checkDiagram(st.targets, st.marks);
    if (r.ok) {
      this.stage = null;
      this.snap = { ...this.snap, status: 'solved', message: 'Correct!' };
      return 'solved';
    }
    this.mistakes++;
    this.snap = {
      ...this.snap,
      message: `${r.matched} of ${st.targets.length} marks are right. Move the others and check again.`,
    };
    return 'wrong';
  }

  /**
   * Play the next step the engine takes by itself, which `play(p, { deferReply: true })` left waiting: the opponent's reply, or a
   * double pass (both passes at once: the position stays, the marks and comment change). 'solved' if it ends the line. Another
   * step may follow (see `replyPending`): a double pass is followed by the move of the side that is to play, and by more
   * double passes.
   */
  playReply(): 'none' | 'ok' | 'solved' {
    const reply = this.pendingReply;
    this.pendingReply = null;
    const m = reply && nodeMove(reply, this.dims);
    const r = reply && m ? this.snap.board.play(m.point, m.color) : null;
    if (!reply || !m || !r) return 'none';
    const end = doublePassEnd(reply, this.dims);
    const node = end ?? reply;
    const msg = comment(node);
    this.commit({
      board: r.board,
      node,
      toPlay: end ? other(nodeMove(end, this.dims)!.color) : this.playerColor,
      last: m.point,
      status: 'playing',
      message: msg,
    });
    if (isLineEnd(node)) return this.finishLine(msg);
    this.pendingReply = this.nextAutomatic(node, this.snap.toPlay);
    return 'ok';
  }

  /** Did the last step go over a double pass? A screen lingers on it, so that its marks can be read. */
  get afterDoublePass(): boolean {
    return !!this.snap.node && doublePassStart(this.snap.node, this.dims) !== null;
  }

  /**
   * The step after `node` that the engine plays by itself: a double pass that follows (whoever is to move), and the opponent's
   * move after one. Null when it is the player's turn to move.
   */
  private nextAutomatic(node: SgfNode, toPlay: Color): SgfNode | null {
    if (toPlay !== this.playerColor) return this.pickReply(node);
    const kid = node.children.length === 1 ? node.children[0] : null;
    return kid && doublePassEnd(kid, this.dims) ? kid : null;
  }

  private playExplore(p: Point): 'illegal' | 'ok' {
    const s = this.snap;
    const res = s.board.play(p, s.toPlay);
    if (!res) return 'illegal';
    const match = s.node?.children.find((c) => {
      const m = nodeMove(c, this.dims);
      return m?.point && same(m.point, p) && m.color === s.toPlay;
    });
    this.commit({
      board: res.board,
      node: match ?? null,
      toPlay: other(s.toPlay),
      last: p,
      status: 'playing',
      message: match ? comment(match) : s.node ? 'Off the book — free play.' : '',
    });
    return 'ok';
  }

  pass() {
    if (this.mode !== 'explore') return;
    const s = this.snap;
    this.commit({ ...s, node: null, toPlay: other(s.toPlay), last: null, message: '' });
  }

  /** Only unguided attempts count toward skill; hints and exploring are free practice. */
  get tracksSkill() {
    return this.mode === 'unguided';
  }

  /**
   * The outcome of an unguided attempt, for skill tracking. Any mistake makes it a failed attempt, even if
   * the learner eventually plays the whole solution.
   */
  attempt(elapsedMs: number): Attempt {
    return { correct: this.mistakes === 0, ms: elapsedMs, parMs: this.parMs(), at: Date.now() };
  }
}
