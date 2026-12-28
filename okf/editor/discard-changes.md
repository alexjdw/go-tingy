---
type: Component
title: 'Leaving an editor'
description: 'The Discard changes prompt, how unsaved changes are detected, and Ctrl+E to edit the puzzle being studied.'
tags: [editor, navigation]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-27'
---

# Leaving an editor

The Editor and the question editor ask **Discard changes?** before leaving with unsaved changes (their Cancel button,
Android back, browser Back); a split-off puzzle counts as unsaved. `useDiscardGuard`
(`src/ui/components/DiscardPrompt.tsx`) holds a back step while `fingerprint` (`src/core/sgf/fingerprint.ts`) of the content
differs from the start; call its `release` before saving. Tests: `tests/sgf/fingerprint.test.ts`,
`tests/web/discard.web.ts`.

# Editing the puzzle on screen

**Ctrl+E** (Cmd+E) while studying a puzzle, or a **long press on Get hint** (also while it is locked), opens the Editor. This is
a hidden shortcut, asked for as such; the visible way is Edit puzzle in Browse's + menu. `EditableStudy`
(`src/ui/screens/EditableStudy.tsx`) wraps `Study` in Browse, spaced repetition and Skillbuilder and draws the Editor in its
place, not as a screen of its own, so a session or run is kept. Save (`act.storeProblem`, which does not go back), Cancel and
Back return to the puzzle, which starts over.

- Spaced repetition: a puzzle edited after it was solved is not recorded a second time (`SessionQueue.isAnswered`).
- [Skillbuilder](/study/skillbuilder.md): the clock stands still; after a solve the next puzzle waits for the Editor to close.
- Built-in puzzles cannot be edited: the key does nothing. Questions do not have the shortcut.

Tests: `tests/web/edit-shortcut.web.ts`.
