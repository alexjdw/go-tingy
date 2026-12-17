import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { boardDims, parseSgf } from '../../src/core/sgf/parser';
import {
  MAX_DROPS,
  MAX_INTERVAL_MS,
  MAX_TOTAL_MS,
  MIN_INTERVAL_MS,
  boardAt,
  planDuration,
  planReplay,
  replayBoards,
} from '../../src/core/sgf/lessonReplay';

const SGF = '(;GM[1]SZ[9]AB[ii];B[aa];W[bb];B[cc];W[dd](;B[ee];W[ff];B[gg])(;B[hh]))';
const at = (root: ReturnType<typeof parseSgf>, ...kids: number[]) => kids.reduce((n, i) => n.children[i], root);
const count = (b: ReturnType<typeof boardAt>) => {
  let n = 0;
  for (let y = 0; y < b.rows; y++) for (let x = 0; x < b.cols; x++) if (b.get({ x, y })) n++;
  return n;
};

describe('lesson replay plan', () => {
  it('nothing to see for the same node or an ancestor', () => {
    const root = parseSgf(SGF);
    const n = at(root, 0, 0);
    assert.equal(planReplay(n, n), null);
    assert.equal(planReplay(at(root, 0, 0, 0), n), null);
  });

  it('the common ancestor stays; the new line past it drops in order', () => {
    const root = parseSgf(SGF);
    const from = at(root, 0, 0, 0, 0, 0, 0, 0); // B gg
    const to = at(root, 0, 0, 0, 0, 1); // B hh
    const plan = planReplay(from, to)!;
    assert.equal(plan.ancestor, at(root, 0, 0, 0, 0));
    assert.deepEqual(plan.path, [to]);
    assert.equal(plan.instant, 0);
    assert.equal(plan.intervalMs, MAX_INTERVAL_MS);
  });

  it('a long line is capped: the first stones appear at once, the last few drop, within the time limit', () => {
    const moves = Array.from(
      { length: 30 },
      (_, i) =>
        `;${i % 2 ? 'W' : 'B'}[${String.fromCharCode(97 + (i % 9))}${String.fromCharCode(97 + Math.floor(i / 9))}]`,
    ).join('');
    const root = parseSgf(`(;GM[1]SZ[9]${moves})`);
    let leaf = root;
    while (leaf.children[0]) leaf = leaf.children[0];
    const plan = planReplay(root, leaf)!;
    assert.equal(plan.drops.length, MAX_DROPS);
    assert.equal(plan.instant, 30 - MAX_DROPS);
    assert.ok(plan.intervalMs >= MIN_INTERVAL_MS && plan.intervalMs <= MAX_INTERVAL_MS);
    assert.ok(planDuration(plan) <= MAX_TOTAL_MS);
  });

  it('boards: ancestor position plus instant stones, then one more stone per drop, ending on the target position', () => {
    const root = parseSgf(SGF);
    const dims = boardDims(root);
    const to = at(root, 0, 0, 0, 0, 0, 0, 0); // B gg
    const plan = planReplay(root, to)!;
    const boards = replayBoards(root, dims, plan);
    assert.equal(boards.length, plan.drops.length + 1);
    for (let i = 1; i < boards.length; i++) assert.equal(count(boards[i].board), count(boards[i - 1].board) + 1);
    assert.equal(count(boards.at(-1)!.board), count(boardAt(root, dims, to)));
    assert.equal(boards.at(-1)!.node, to);
  });
});
