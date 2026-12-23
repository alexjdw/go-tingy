---
type: Feature
title: 'Exporting a puzzle'
description: 'The Export SGF action on a tile: download on the web, share sheet on a phone.'
tags: [export, sgf]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Exporting a puzzle

The + menu of a tile (Browse) has **Export SGF**: on the web and in the desktop app the browser downloads
`<title>.sgf`; on a phone the system share sheet opens with the SGF text (`src/ui/exportSgf.ts`, no extra native module).
`exportFileName` and `exportText` (`src/core/sgf/exportFile.ts`) make a safe file name and add the title as `GN` if the puzzle has
no game name. Tests: `tests/sgf/export.test.ts`, `tests/web/export.web.ts`.

## The mode a puzzle opens in

The file says how the puzzle is meant to be studied, in the root property `GFMODE` (private, so other SGF programs ignore it, like `GFX`): `joseki` (played from both sides) or `explore` (opens in free exploration, for a tutorial); a regular puzzle has none (`puzzle` is read too). Code: `src/core/sgf/studyMode.ts`.

- **Export** writes the mode the puzzle has now: `joseki` when the player's own Joseki mode is on for it (`joseki.v1`, see [Joseki mode](/study/joseki.md)), `explore` when its SGF says so, else nothing (an old note is taken off). `exportText(p, joseki)`, `exportManyText(ps, josekiIds)`.
- **Import** (`addMany`): a puzzle that says `joseki` is added to the joseki list, so Joseki mode starts on. The player can switch it off. A puzzle that says `explore` opens in free exploration when it is played from Browse (`registry.tsx`); the player can switch mode there, and nothing is remembered.
- **Editor**: "Opens as: Puzzle / Joseki / Explore" sets `GFMODE` on the root; saving also sets the joseki list to match. The Editor opens on Joseki for a puzzle that is in the list.
- `GFMODE` is not part of a puzzle's content: it does not change the duplicate hash (`hash.ts`).

Tests: `tests/sgf/study-mode.test.ts`, `tests/web/double-pass.web.ts`.
