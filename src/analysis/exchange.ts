import { type Color, type Point, type SgfNode, allPoints, coordName, nodeMove, pointToSgf } from '../core/sgf/parser';
import { describeExchange } from './describe';
import type { Analyzer } from './engine';
import type { Setup } from './position';
import { favoriteOf } from './review';
import { isRefuted, judgeMove, suggestMoves } from './suggest';

/** Playouts KataGo spends on the reply and on the move it measures the author's move against. */
const AI_VISITS = 300;

const other = (c: Color): Color => (c === 'B' ? 'W' : 'B');

export interface Exchange {
  /** what to tell the author */
  note: string;
  /** KataGo's reply, added to the tree under the author's move (null when it would pass) */
  answer: SgfNode | null;
  /** the author's move was refuted and has been marked wrong (`BM`) */
  marked: boolean;
}

/**
 * The move the author just added is answered by KataGo's best reply, as a one-exchange branch added to the tree. For
 * the puzzle's first player the move is also measured against KataGo's favorite, and marked wrong if it gives away a lot.
 * Null when the move was deleted while KataGo was thinking.
 */
export async function playExchange(
  analyzer: Analyzer,
  setup: Setup,
  root: SgfNode,
  mine: SgfNode,
  color: Color,
): Promise<Exchange | null> {
  const { dims } = setup;
  const played: { color: Color; point: Point | null }[] = [];
  for (let n: SgfNode | null = mine; n && n !== root; n = n.parent) {
    const m = nodeMove(n, dims);
    if (m) played.unshift(m);
  }
  const points = allPoints(root);
  // The reply, and (for the puzzle's first player) the favorite move to measure this move against, at the same time.
  const [replies, alternatives] = await Promise.all([
    suggestMoves(analyzer, setup, played, other(color), points, { maxVisits: AI_VISITS, count: 1 }),
    color === setup.player
      ? suggestMoves(analyzer, setup, played.slice(0, -1), color, points, { maxVisits: AI_VISITS, count: 8 }).catch(
          () => [],
        )
      : Promise.resolve([]),
  ]);
  const reply = replies[0];
  if (!mine.parent?.children.includes(mine)) return null;
  if (!reply?.point)
    return { note: 'KataGo would pass here: there is nothing more to refute.', answer: null, marked: false };

  const sg = pointToSgf(reply.point);
  const them = other(color);
  let answer = mine.children.find((c) => c.props[them]?.[0] === sg);
  if (!answer) {
    answer = { props: { [them]: [sg] }, children: [], parent: mine };
    mine.children.push(answer);
  }

  // A first-player move that gives away a lot is refuted: mark it wrong (the author can undo that).
  const favorite = favoriteOf(alternatives);
  const judgement = favorite ? judgeMove(favorite, reply.winrate, reply.scoreLead) : null;
  const marked = !!judgement && isRefuted(judgement) && !mine.props.TE && !mine.props.BM;
  if (marked) mine.props.BM = ['1'];
  const move = nodeMove(mine, dims)?.point;
  const note = describeExchange({
    mover: color === 'B' ? 'Black' : 'White',
    move: move ? coordName(move, dims) : 'pass',
    answer: coordName(reply.point, dims),
    chance: Math.round((1 - reply.winrate) * 100),
    judgement,
    favorite: favorite?.point ? coordName(favorite.point, dims) : null,
    marked,
    dims,
  });
  return { note, answer, marked };
}
