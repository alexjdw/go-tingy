---
type: Component
title: 'Desktop shell'
description: 'The Electron app around the web export, and how builds are produced.'
tags: [desktop, release]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Desktop

`desktop/` is an Electron shell (its own `package.json` and node_modules) around `expo export --platform web`; `preload.js` gives
the page `window.katago` (status/query) and `katago.js` pipes JSON lines to a user-installed `katago analysis` (the Editor's
"Ask KataGo", `src/ui/engine.ts`; tested in `tests/tooling/desktop-katago.test.ts` and `tests/web/engine.web.ts`);
`npm run desktop:prepare` fills `desktop/web`. Metro, ESLint and tsc ignore it. `.github/workflows/release.yml` builds the
Android APK when a version tag is pushed (the Windows and Mac installers and an iOS simulator app only on a manual run
with "all"). Store builds (.aab, .ipa) stay on EAS.

See [KataGo setup](/desktop/katago-setup.md), [Splitting a puzzle](/desktop/split-puzzle.md) and [APK updates](/desktop/apk-updates.md).
