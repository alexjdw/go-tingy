---
type: Reference
title: 'SGF format: what this app reads and writes'
description: 'The standard SGF properties the app gives a meaning to, the private properties it adds (OE, GFMODE, GFEND, GFX, eye marks), and how files are cleaned on import.'
tags: [sgf, format, reference]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-28'
---

# SGF format: what this app reads and writes

Puzzles are stored, exported and imported as [SGF](https://www.red-bean.com/sgf/) (FF[4]). Everything the app adds is an
**extra property** that other SGF programs skip, so a file made here still opens in them, with the marks and diagrams missing.
The reading and writing code is in `src/core/sgf/` (pure TypeScript).

Rules the format follows:

- **Additive.** A new property is optional; a file without it means what it always meant. Never change what a property means
  once a version has shipped (OGS and exported files outlive the app that wrote them, see [OGS](/puzzles/ogs.md)).
- **Unknown stays.** Properties and `GFX` values this version does not know are kept as they are when a puzzle is saved or
  exported.
- **Values are data.** `GFX` describes shapes; the app draws them itself. Markup from a file is never rendered.

## Standard properties, and what they mean here

| Property                       | Meaning in this app                                                                                                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SZ[19]`, `SZ[9:5]`            | Board size: square, or `columns:rows` for a rectangle (2 to 25 each). Missing is 19; an unusable one (`SZ[1]`, `SZ[40]`) is an error.                                                       |
| `AB`, `AW`, `AE`               | Setup stones. Setup in a later node (old FF[3] files) is moved into the first node on import.                                                                                               |
| `PL[B]`, `PL[W]`               | Who plays first; else the color of the first move. `PL[1]`, `PL[2]`, `PL[black]` and so on are changed to `B` / `W` on import.                                                              |
| `B[xx]`, `W[xx]`               | A move. An empty value, `B[]`, is a pass; `zz` (some Chinese collections) becomes one on import. A node never has both colors.                                                              |
| `TE[1]`                        | A **correct** branch. A comment that starts with `Correct`, `Right` or `Success` counts too.                                                                                                |
| `BM[1]`, `DO[1]`               | A **wrong** branch. A comment that starts with `Wrong`, `Incorrect`, `Failure` or `Fail` counts too.                                                                                        |
| (none of those)                | A leaf not marked wrong is a success.                                                                                                                                                       |
| `TR[xx]` on a move's own point | On import this is how uliGo problem files mark a refutation, so the node gets `BM[1]`.                                                                                                      |
| `C[...]`                       | The explanation shown to the learner. Color words (Black, White) are swapped with the stones when a puzzle is flipped.                                                                      |
| `TR`, `SQ`, `CR`, `MA`         | Triangle, square, circle and cross marks on points (a list may be compressed, `aa:cc` for the rectangle between two points).                                                                |
| `LB[xx:text]`                  | A label on a point: a letter, a number or any short text (24 characters at most, emoji count once). The text may contain colons. A lettered point (`LB[xx:A]`) is a multiple-choice answer. |
| `GN[...]`                      | The title. Export adds it from the puzzle's title when the file has none.                                                                                                                   |
| `SO[...]`, `CP[...]`           | Source or copyright notice. A puzzle that names a source counts as someone else's and is not sent to OGS (see [OGS](/puzzles/ogs.md)). `SO` is not part of the puzzle's content.            |

## Private properties

### `OE[tl]` open edges (root)

Any of `t` `r` `b` `l`: that side of the board is drawn without a border, like a diagram cropped from a larger board. Display
only: the rules still treat the last row and column as the edge. The validator warns about other letters.

### `GFMODE[joseki]` how the puzzle is studied (root)

`joseki` (played from both sides) or `explore` (opens in free exploration, for a tutorial). A regular puzzle has no
`GFMODE`; `puzzle` is read too. Import turns `joseki` into the player's own Joseki switch. Not part of the puzzle's content.
See [Exporting a puzzle](/puzzles/export-sgf.md).

### `GFEND[1]` solved here, the rest is an example (a move)

The puzzle is solved at this move although the tree goes on: what follows shows how the game might continue. Hints, Solve,
Skillbuilder and the speed score stop here (`isLineEnd` in `parser.ts`); Explore walks on through it, and the paper mode answer numbers
the whole line. Put `TE[1]` on the same move. The Editor keeps the property but has no button for it. A `TE[1]` alone in the middle of a line does not end it.

### Eye marks: `EY`, `HE`, `KA`, `KD`, `OT`

Point lists like `TR`, for diagrams of a situation: `EY` full eye, `HE` half eye, `KA` ko eye with the ko to the group's
advantage, `KD` to its disadvantage, `OT` "out" (the group can escape). One mark or label per point. A puzzle whose correct
end node carries these marks is a **diagram puzzle**, and a puzzle with no move but eye marks is valid. See
[Diagram the situation](/puzzles/diagram-eyes.md).

### `GFX` graphics over the board (any node)

One value per shape; a node can have many. Points are SGF coordinates (`aa` is the top left).

| Value                    | Shape                                                                                                                                        |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `arrow:cc:ee`            | An animated arrow from one point to another.                                                                                                 |
| `black:aa`, `white:aa`   | Territory: one point.                                                                                                                        |
| `black:aa:ee`            | A line of points from one to the other (any number of them).                                                                                 |
| `black:aa:ea:ac:aa`      | A shape, when the list ends where it began: its outline and everything inside.                                                               |
| `black2:aa`, `white1:aa` | Influence: the same shapes with a size, a square of two thirds (`2`) or one third (`1`) of the cell, centered in it. No size fills the cell. |
| `eye:cc:cc:cd:dd`        | An eye area: the eye mark on the first point, then every point of the eye. Goes when its mark is removed.                                    |
| `count:aa:ee:text`       | A box between two opposite corners that counts its empty points, under `text` (may be empty and may contain colons).                         |

Flipping a puzzle's colors swaps `black` and `white` here, keeping the sizes. See
[Marks, labels, arrows and territory](/puzzles/marks-and-graphics.md).

## Conventions in the tree

- **Double pass.** Both players passing is two ordinary nodes, `B[]` then `W[]` (or the other way round), since a node cannot
  hold both colors. The second node is a clean page for marks, arrows and a comment. The app shows the pair as one step.
- **Insert mode** (Editor) changes the tree, not the format: a new move goes between the current node and the moves after it.
  See [Insert mode](/editor/insert-mode.md).
- **Positions** (quiz choices) are setup-only SGF: size, open edges, stones, marks, arrows and territory, no moves.
- **Lessons** (Create Lessons) are ordinary puzzles; nothing in the file tells a student app they came from one.

## What the content hash ignores

`sgfHash` puts properties in a fixed order and leaves out `GN`, `FF`, `SO` and `GFMODE`, so the same puzzle matches itself
after an OGS round trip or a rename. See [Puzzle hash](/puzzles/sgf-hash.md).

## Cleaning on import

`prepareSgf` (`normalize.ts`) brings older and collection-style files into shape and tells the player what it changed:
setup in a later node moves into the root, `PL` words become `B` / `W`, `zz` becomes a pass, and a triangle on a move's own
point becomes a wrong mark. The validator (`validate.ts`) reports as errors text that is not SGF, an unusable `SZ`, a setup stone outside the board or on
both colors, a node with a black and a white move, setup after the first node, and a tree with no moves (unless it is a
diagram puzzle). It warns about passes (not a double pass), branches for both colors or the same move twice in a position,
a `PL` that disagrees with the first move, no branch marked correct or wrong, and an `OE` with letters other than `t` `r` `b` `l`.

## Through OGS

OGS holds setup, who moves, board size, the solution tree with right and wrong flags, comments, and the `TR` `SQ` `CR` `MA` `LB`
marks. The rest (`GFX`, eye marks, open edges) travels in a block at the end of the puzzle's description, `⟦goflash1 {json}⟧`; the
number is a format version that is never reused. See [OGS](/puzzles/ogs.md).

Tests: `tests/sgf/parser.test.ts`, `normalize.test.ts`, `validate.test.ts`, `graphics.test.ts`, `markup.test.ts`,
`study-mode.test.ts`, `line-end.test.ts`, `double-pass.test.ts`, `hash.test.ts`.
