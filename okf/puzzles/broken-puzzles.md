---
type: Component
title: 'Broken puzzles'
description: 'A puzzle marked as not correct leaves every mode and is found again under Settings > Review broken.'
tags: [puzzles, settings]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Broken puzzles

`Problem.broken` (`src/data/samples.ts`) marks a puzzle that does not look correct. It is a field of the puzzle itself, so it is saved
with the library and travels with it in Google Drive sync (the newer snapshot's copy of a puzzle wins).

- **Marking:** the + menu of a tile in Browse (the "…" icon, then the flag icon, "Mark puzzle as broken"), the "…" button while studying a
  puzzle (which opens a dropdown list with "Mark as broken"; it is one extra tap on purpose, so it is not hit by accident), and in a spaced-repetition session (which then moves on to the next puzzle). Built-in puzzles cannot be marked.
- **Out of every mode:** `App.tsx` builds `problems` without them, so Browse, spaced repetition, Skillbuilder, Prune, the Editor's
  "copy from a puzzle" and links never see them. `custom` keeps them (the same rule as hiding: nothing is deleted).
  A link to `/puzzles/{id}` for a broken puzzle opens Home.
- **Review:** Settings > "Review broken (n)" opens `BrokenScreen` (`/settings/broken`): Edit (the Editor, which keeps the flag),
  "Mark as fixed" (puts it back) and Delete. Saving an edit does not clear the flag by itself.

Tests: `tests/web/broken.web.ts`.
