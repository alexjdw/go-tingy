---
type: Feature
title: 'Joseki mode'
description: 'A per-puzzle toggle that plays a puzzle from both sides.'
tags: [study, joseki]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Joseki mode

Remembered in `joseki.v1` (a file can ask for it too: `GFMODE[joseki]`, see [Exporting a puzzle](/puzzles/export-sgf.md)); set from Study or the + menu of any tile. In Browse and [spaced sessions](/study/spaced-repetition.md)
the puzzle is played from the first side, then the second (`StudyEngine` option `side: 'second'` plays move 1 for you, same
colors). A session counts both sides as one attempt, a joseki counts the worse of its two sides. Not applied in free
exploration or [Skillbuilder](/study/skillbuilder.md). Tests: `tests/study/joseki.test.ts`, `tests/web/joseki.web.ts`.
