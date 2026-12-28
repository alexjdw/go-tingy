---
type: Playbook
title: 'Working rules for this repo'
description: 'Commit, content and Expo rules to follow.'
tags: [process, conventions]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Working rules

- Expo changes every SDK: read the `expo` major version and check the matching docs before touching an Expo, EAS or React
  Native API (AGENTS.md has the steps). Use `npx expo install <package>` to add packages. Never edit `ios/` or `android/` by hand.
- Never commit or push unless asked. Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Keep the pure folders free of React (see [layout](/architecture/project-layout.md)).
- Run `npm run check` before declaring a task done; run only the browser tests a change touches ([Testing](/process/testing.md)).
- Anything that goes to or comes from OGS stays backwards compatible: a breaking format change keeps the old reader and is chosen by
  the version stamp in the puzzle's description block ([OGS](/puzzles/ogs.md#compatibility-rule-ogs-import-and-export-must-stay-backwards-compatible)).
- A feature that needs an account (OGS, Google Drive): when the player is not signed in, ask them to sign in first, saying what for (`SignInPrompt`, with "Sign in" and "Not now"). Never send them to a sign-in page, or fail, without asking.
- Purely cosmetic additions (fireworks, emoji, rounded shapes, anything only for fun) must respect Settings > Fun extras: read `useFun()` (`src/ui/fun.ts`) and show nothing, or the plain look, when it is off. Things that carry information (stamps, statuses) do not depend on it.
- Gestures are not discoverable. Double tap, long press and right click give no hint that they exist, so they must never be the first or only way to reach a feature. Add a visible button, and treat the gesture as an extra shortcut.
- Keep explanations out of the way: a setting or heading gets a short title and its explanation in a tooltip (`InfoTitle`:
  hover on the web, or tap the small "i"), not a line of description under it. Leave out text that explains how the app works
  rather than what the player can do.
- Keep screens small (the 300-line cap, `max-lines`): a screen holds its state and wiring, and the rest is components and hooks.
  Make a step, panel, menu or row of buttons its own component (`EditorTreePanel`, `FromGame`'s `GameStep`, `MovesStep`,
  `AreaStep`), and a cohesive piece of state or timing its own hook (`useLessonJump`, `useStudyClock`). A component that owns
  its own toggles (`CollectionManage`, `SkillbuilderSetup`) needs no props for them. Do not raise a pinned cap; split.
- Do not thread callbacks through every layer. Group what a screen can do into typed objects by role (`BrowseNav`, `PuzzleOps`,
  `CollectionOps` in `browseActions.ts`), and hand a menu the thing it acts on plus one actions object (`PlusMenu`: the puzzle and
  `PuzzleMenuActions`) so that it decides what to show and when to close. More than about a dozen props on one component is a sign
  that it is being told what to do instead of what to show.
- When behavior changes, update the matching concept in this bundle and add a line to `log.md`.

## Copyrighted and scraped puzzles

Never put copyrighted or scraped puzzles (anything downloaded from a website or taken from a book or app without a licence
that allows redistribution, such as the `scraped/` folder) in the repo, and never include them in any build: not the
phone apps, the web export, the desktop installers, the store graphics or screenshots, nor test fixtures or built-in samples.
`scraped/` is git-ignored and for personal use only; keep it that way, and keep it out of Metro (`blockList` in `metro.config.js`; a file saved there would also refresh every open dev page), `tsc`, ESLint, the Electron
bundle and EAS uploads. Only puzzles we wrote, or whose licence allows it (see `tests/fixtures/README.md`), may ship. If
unsure whether a puzzle may be redistributed, leave it out and ask.
