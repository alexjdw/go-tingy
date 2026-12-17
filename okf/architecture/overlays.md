---
type: Architecture
title: 'Popups and overlays'
description: 'Lists, menus and dialogs are drawn in a Modal, never ranked with zIndex; DropdownButton places its list from the button.'
tags: [ui, layout, web]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-17'
---

# Popups and overlays

Anything that opens over the page (the + menu, dialogs, the dropdown lists of Browse) is drawn in a transparent `Modal`. A
`Modal` sits above the whole app on the web (React Native Web puts it in its own layer on the page) and on Android and iOS, so
nothing in the screen can cover it and no parent can clip it.

**Do not use `zIndex`** (an ESLint rule fails it in `src/`). It ranks a view only against its siblings inside the same stacking
context; a list drawn inside a header row was as high as that row, and the row after it, or the tiles under the list header,
painted over it at some widths, depending on where the rows wrapped. On Android a view drawn outside its parent's bounds also
cannot be touched. A huge invisible "outside" layer to catch taps has the same problem.

`DropdownButton` (`src/ui/components/DropdownButton.tsx`) shows how: the button measures itself (`measureInWindow`), and the list is
placed from that rectangle inside a `Modal` with a full-screen backdrop that closes it. The list opens under the button, lines up
with the button's right edge near the right side of the screen, and opens above it when there is no room below.
`tests/web/dropdown.web.ts` opens both lists of Browse at three widths and after scrolling, and checks with `elementFromPoint` that each
item is on top.
