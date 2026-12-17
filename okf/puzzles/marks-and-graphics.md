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

Eye marks and areas are described in [Diagram the situation](/puzzles/diagram-eyes.md).
