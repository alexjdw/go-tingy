---
type: Component
title: 'KataGo setup (desktop)'
description: 'How the desktop app finds KataGo and guides setup.'
tags: [desktop, katago]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# KataGo setup (desktop)

`findEngine` (`desktop/katago.js`) looks for the engine in the environment, then `katago.json`, then the `katago` folder in
the app's data folder. When it is missing, `status()` says what (`missing`) and where (`setup.folder`), and the Editor shows
`KataGoSetup`: per-OS steps from `setupGuide` in `src/analysis/setup.ts` (pinned KataGo release and network, links checked
to exist), Open the folder, Check again. Update the version and links there when moving to a newer release. The guide is
tried on Windows only. Tests: `tests/analysis/setup.test.ts`, `tests/tooling/desktop-katago.test.ts`, `tests/web/engine.web.ts`.
