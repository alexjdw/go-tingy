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
