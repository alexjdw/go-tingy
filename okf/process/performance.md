---
type: Playbook
title: 'Responsiveness'
description: 'The app must feel instant whatever the library size.'
tags: [performance, process]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Responsiveness

The app must feel super responsive. Scrolling, taps and screen changes must never stall or visibly lag, whatever the size
of the library. Do expensive work (drawing boards, parsing SGF, big lists) only for what is on screen, cache or defer
the rest, and show a cheap placeholder instead of making the player wait. Check layout/scroll changes with `npm run test:web`.

Tiles load in batches: see [Testing](/process/testing.md).
