---
type: Component
title: 'Leaving an editor'
description: 'The Discard changes prompt and how unsaved changes are detected.'
tags: [editor, navigation]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Leaving an editor

The Editor and the question editor ask **Discard changes?** before leaving with unsaved changes (their Cancel button,
Android back, browser Back); a split-off puzzle counts as unsaved. `useDiscardGuard`
(`src/ui/components/DiscardPrompt.tsx`) holds a back step while `fingerprint` (`src/core/sgf/fingerprint.ts`) of the content
differs from the start; call its `release` before saving. Tests: `tests/sgf/fingerprint.test.ts`,
`tests/web/discard.web.ts`.
