---
type: Component
title: 'Puzzle hash (sgfHash)'
description: 'A canonical SHA-256 of a puzzle used for duplicate detection; not the id.'
tags: [sgf, import]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Puzzle hash

`Problem.sgfHash` is the SHA-256 of the puzzle's SGF in a canonical form (`src/core/sgf/hash.ts`, pure: properties sorted, no `GN`,
spacing ignored; `sgfHash`, memoized). It is _not_ the id (ids stay, so editing a puzzle keeps its scores, links and
categories); it says which puzzles are the same. `loadLibrary` and `saveLibrary` set it (an edited puzzle's old hash is
replaced), and the import's duplicate check uses it (`duplicateKey`). Tests: `tests/sgf/hash.test.ts`, `tests/sgf/import.test.ts`.
