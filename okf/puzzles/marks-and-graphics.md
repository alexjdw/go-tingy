---
type: Feature
title: 'Marks, labels, arrows and territory'
description: 'Editor markup: TR/SQ/CR/MA, labels, GFX arrows, territory and influence.'
tags: [editor, marks, graphics]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Marks and graphics

## Marks and labels in the Editor

With the move tree open, the tool row has Move, Label A/B/C, triangle, square, circle, cross (TR, SQ, CR, MA), number labels
(1 2 3, smallest unused) and Text… (your own label: any text or emoji, up to `MAX_LABEL` characters, an LB). A tap puts
the mark on the point of the current node; a point has one mark or label, another one replaces it, the same one again
takes it off. The logic is `src/core/sgf/markup.ts` (pure; `splitLabel` cuts an LB value at the first colon, so label text may
contain colons). `BoardView` sets a label smaller the longer it is and puts a patch of board behind text and emoji.
Only single capital letters are choices in a puzzle (`choicePoints`); numbers and text just show.
Tests: `tests/sgf/markup.test.ts`, `tests/web/marks.web.ts`.

## Board graphics (arrows and territory)

The Editor's **Arrow** and **Territory** tools put graphics on the current node, kept in the custom SGF property `GFX`
(`arrow:cc:ee`; territory `black:aa` one point, `black:aa:ee` a line through its points, and a path ending where it
began is a filled shape; see `src/core/sgf/graphics.ts`, pure). Points tapped one by one make a line or shape; a drag a box.
The Territory tool also paints **influence**: its size buttons (Whole, ⅔, ⅓) write the kind with a size (`black2:aa`,
`white1:aa`), and each such point is a separate square of two thirds or one third of the cell's side, centered in it
(`squaresPath`, stronger than the faint territory shade); a point has one shade, so painting it again with another
size or color replaces it, and the same again takes it off. `Graphics.influence` holds them; `flipColors` swaps their
colors and keeps the sizes. Tests: `tests/sgf/influence.test.ts`. The values only describe shapes: never render
SVG markup from a file. `flipColors` swaps the shades. A tap or drag goes through `DragLayer` over the board;
`BoardGraphics` draws the shade under the stones and the arrows above them (curved, in the theme's accent color), their
dashes moving (still in paper mode); the outlines are `src/core/go/graphicsShapes.ts` (pure).
Thumbnails leave them out. Tests: `tests/sgf/graphics.test.ts`, `tests/go/graphicsShapes.test.ts`, `tests/web/graphics.web.ts`.

**Count box**: the Editor's Count box tool drags a box over the board (or taps one point) that counts the points inside it with no stone, under an optional label typed above the board (`count:aa:ee:label` in `GFX`, the label may contain colons; `toggleCount`, `countEmpty` in `graphics.ts`). The board draws an outline with a tab on its top edge reading "label: n" (just "n" with no label), and the tab, label and count show already while the box is being dragged. The count is worked out when drawn, from the stones on the board at that moment, so it changes as moves are played in study. The same box again takes it off; the same corners with another label only change the label. `cropPosition` keeps the label when it moves a box. Tests: `tests/sgf/graphics.test.ts`, `tests/web/count-box.web.ts`.

Eye marks and areas are described in [Diagram the situation](/puzzles/diagram-eyes.md).

## Double pass: new marks without a move

Marks, labels and graphics belong to a node, and a node needs a move, so changing what is marked used to mean adding a stone. The Editor's **Double pass** button adds both players passing as one step: two ordinary nodes, `B[]` then `W[]` (or the other way round), because an SGF node cannot hold a black and a white move. The same side is to move afterwards and the position is as it was, so the second node is a blank page for marks, labels, arrows and a comment: a tutorial can show one thing, then clear it and show the next. Code: `src/core/sgf/doublePass.ts` (pure: `doublePassEnd`, `doublePassStart`, `addDoublePass`).

- The move tree draws the pair as one move: a circle half black, half white, one column wide (`layoutTree` gives both nodes the same entry, so selecting or ringing either one works; `LayoutNode.double`). The breadcrumbs name it "double pass"; the validator does not warn "Contains passes" for it (a lone pass still does).
- **Studying**: the engine plays the pair by itself as one step, after the player's stone or after the opponent's reply (`playReply` + `nextAutomatic`), and the screen pauses on it (`DOUBLE_PASS_PAUSE_MS`) before the opponent's next move so that its marks can be read (`useReplies.ts`). Free exploration steps over both passes with one Forward or Back, and undo takes back the player's move together with the steps the engine took after it. A double pass as the very first step of a puzzle is not played by itself.
- A pair counts only when the first pass has just the second as its child; a pass with a branch next to it is an ordinary pass.

Tests: `tests/sgf/double-pass.test.ts`, `tests/study/double-pass.test.ts`, `tests/web/double-pass.web.ts`.
