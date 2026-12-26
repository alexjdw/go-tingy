This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Knowledge bundle (OKF)

Project knowledge lives in `okf/`, an [Open Knowledge Format](https://github.com/open-knowledge-format/open-knowledge-format)
(v0.3) bundle: one concept per markdown file with YAML frontmatter, linked by plain markdown links. **Start every task by
reading `okf/index.md` and the concepts it points to** (navigation, project layout, Skillbuilder, spaced repetition, collections,
Editor marks, sync, desktop, testing and more). It is the source of truth for how features work; this file holds only the rules
and commands below.

When a change alters behavior, update the matching concept (set `generated.at` to the date) and add a dated entry to
`okf/log.md`; for a new feature add a concept file and an `okf/index.md` entry. Bundle rules: every concept needs `type`; quote
`title` and `description` (colons break YAML); `index.md` and `log.md` are reserved names; link with `[text](/path.md)`, never
`[[wikilinks]]`; do not claim `verified` unless a human reviewed it.

## Essentials (details in the bundle)

- The app does **not** use Expo Router; screens come from the nav stack in `src/App.tsx`. Don't add a routes folder without
  discussing it. ([Navigation](okf/architecture/navigation.md))
- `src/core` (sgf, go, quiz) and `src/domain` (study, progress, sync, nav, settings, report) are libraries: they stay free of React and React Native
  and never import the app side (storage, ui, ogs, data). ([Project layout](okf/architecture/project-layout.md))
- Never read `theme.*` colors at module load: use `themed(() => ({ ... }))`.
  ([Themes](okf/architecture/themes-and-boards.md))
- Never put copyrighted or scraped puzzles in the repo or any build; if unsure, leave it out and ask.
  ([Working rules](okf/process/conventions.md))
- Explain settings and headings in a tooltip (`InfoTitle`), not in text under them; keep visible text short.
- A feature that needs an account (OGS, Google Drive): when the player is not signed in, ask them to sign in first (`SignInPrompt`, saying what for), never send them off to a sign-in page or fail silently.
- Cosmetic-only additions must respect Settings > Fun extras (`useFun()` in `src/ui/fun.ts`); show nothing or the plain look when it is off.
- Never make double tap, long press or a right click the only way to reach a feature: nothing in the UI hints at them. Put a visible button first; a gesture is only a shortcut.
  ([Working rules](okf/process/conventions.md))
- OGS import and export must stay backwards compatible with everything earlier versions wrote; a breaking change keeps the old
  reader and picks it by the version stamp in the description block. ([OGS](okf/puzzles/ogs.md))
- The app must feel instantly responsive: do expensive work only for what is on screen.
  ([Responsiveness](okf/process/performance.md))
- Behavior changes need a test. Run only the browser tests a change touches, and the full `npm run test:web` once before
  committing. ([Testing](okf/process/testing.md))

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npm run lint                # ESLint (flat config in eslint.config.js); `npx expo lint` also works
npm run format              # Prettier
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

**Do not run `npm run check` while working.** It takes 1 to 2 minutes, and the git pre-commit hook (`.githooks/pre-commit`,
installed by `npm install`, or `node scripts/install-hooks.mjs`) runs it before every commit, so a commit cannot pass with a
failure. While working, run only what the change touches:

- one feature: `npm run test:area -- study ogs` runs the unit and browser tests of those areas (`--unit` skips the browser ones; no area lists them, defined in `scripts/lib/testAreas.ts`)
- one unit test file: `npm run test:file -- tests/sgf/hash.test.ts` (several files can follow); a web test: `npm run test:web -- <stems>`
- types, when a signature changed: `npx tsc --noEmit`; lint or format of the files changed: `npx eslint <files>`, `npx prettier --write <files>` (never a whole directory)

`npm run check` (typecheck + lint + format check + tests, all at once, with caches in `scripts/check.mjs`) can still be run by
hand; `npm run check:full` ignores the caches: use it before a release. `git commit --no-verify` skips the hook once.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
