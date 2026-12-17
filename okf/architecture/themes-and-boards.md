---
type: Component
title: 'Themes, boards and stones'
description: 'Theme, board and stone settings, themed styles, and cheap board drawing.'
tags: [theme, board, ui]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Themes, boards and stones

Settings has **Theme** (`src/ui/palettes.ts`), **Board** (a surface from `src/core/go/look.ts`, or the theme's own) and
**Stones** (shell and slate, or flat). Never read `theme.*` colors at module load: styles that use them are made with
`themed(() => ({ ... }))` (`src/ui/components/theme.tsx`), not `StyleSheet.create`. A new theme remounts the screen, and
waits while the player is somewhere that would lose work (Study, a run, a session, the Editor, New from game, Import).
Boards read the choice from `LookContext`. Textured stones are matte on purpose (a glossy highlight distracts); the light
stays at the upper left while grain, flecks and a tiny offset differ per stone, fixed by the `seed` prop (the puzzle) and
the point. Tiles pass `small` (no grain on stones); paper mode stays a flat diagram. Keep boards cheap: shapes of one kind are one
path (grid, stars, shadows, shell lines, flecks) and only a stone is a shape of its own; on the web all boards use one
set of gradients (`BoardDefs.web.tsx`), on a phone each declares them. Tests: `tests/go/look.test.ts`, `tests/web/appearance.web.ts`.
