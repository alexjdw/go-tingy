---
type: Feature
title: 'Insert mode (Editor)'
description: 'A toggle in the Editor tree step: moves you play go between the current move and the moves after it.'
tags: [editor, tree]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-22'
---

# Insert mode (Editor)

Normally a move played in the Editor's tree step becomes a new **branch** under the current node, next to whatever already
follows it. With **Insert** on (a button beside Move, `Insert mode: on` / `off`), the move goes **between** the current node and
the moves after it: those moves, with everything under them, become the next moves of the new one. The cursor moves to the
new node, so playing on inserts a run of moves in order, ahead of the old continuation.

- A move that is already a next move of the current node is not made twice: the cursor goes to it, as with Insert off.
- Insert works at the start (the root), in the middle and at the end of a line (where it is the same as appending).
- Inserting can spoil what comes after. The Editor says so under the board: how many later moves can no longer be played
  (their point is taken, or a capture changed) and when the move after the new one has the same color (use **Next** to change
  the color before the next tap). Nothing is changed or removed for the player.
- KataGo's automatic reply is off while inserting, since its answer would be one more branch beside the moved ones.
- The file format does not change. See [SGF format](/puzzles/sgf-format.md).
- The setting is not remembered: the Editor opens with Insert off.

Code: `addMove` and `insertWarning` in `src/core/sgf/insert.ts` (pure); the tap in `Editor.tsx`, the button in
`EditorTreePanel.tsx`. Tests: `tests/sgf/insert.test.ts`, `tests/web/insert-mode.web.ts`.
