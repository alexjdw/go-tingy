# Go Flashcards

Flashcard-style training for Go (baduk / weiqi): tsumego and joseki from SGF files, on iOS, Android and web
(Expo / React Native).

## Features

- **Pick how to study** on the home screen: **Spaced repetition**, **Guided Learning** or **Browse**.
  - **Browse** shows every puzzle as a tile (a 7x7 window of its starting position) with **Play** and **+** under it.
    Play opens the puzzle, where you can switch between hints, solving it yourself and free exploration; **+** adds it
    to spaced repetition and/or guided learning. Creating and importing puzzles are here too.
  - **Spaced repetition** starts a review session at once: the puzzles that are due, one after another, a missed one
    coming back once at the end. The end screen offers **Add puzzles** and **Prune puzzles** (remove the ones that got
    too easy).
  - **Guided Learning** lists your guided-learning puzzles as tiles, with **Add puzzles** at the top (it opens Browse, where you can also create or import puzzles). Play does each puzzle's next
    training step (see below).
- **Spaced repetition** records how each review went (accuracy and speed) to decide when a puzzle comes due again.
  Playing a puzzle from Browse never changes that.
- **Multiple choice** puzzles (lettered `A`/`B`/`C` points) and an optional **mark-the-choices** step that replays to a
  branching point and asks you to mark every good move first.
- **Two study categories** per puzzle: **spaced repetition** (the only puzzles that ever come due) and **guided
  learning**.
- **Guided learning:** a _guided run_ gives you some moves along a correct line (you click through them, for both sides, on the green dot; a short tutorial explains it the first time) and you solve the rest. Each clean
  run gives fewer free moves, down to zero. Clearing that unlocks the _timed run_: solve every line of the puzzle in
  random order; your score is correct moves per minute, halved for each mistake (green above 5, gold above 10, diamond
  above 15). A **GM** badge on the tile fills with the level, and a progress bar shows how far along the puzzle is.
  Each puzzle allows two guided/timed attempts a day. Scores are backed up when you leave a run (the 15
  most recent backups are kept) and restored at startup if the saved state is lost.
- **Joseki mode** (per puzzle, set from Study or the **+** menu): the puzzle is played from the first side and then
  again from the second, with the first move played for you. It works in every mode.
- **Tile stats:** hover over a tile, or long-press it, to see its stats for spaced repetition, guided learning and joseki.
- **New from game:** load a real game's SGF, scrub to pick the first and last move, then cut the board down to the
  part you want, and save it as a puzzle.
- **Automatic color flipping**, one-shot click-to-zoom for large boards, stone animation and sound.
- **SGF import** from files (`.sgf`, `.sgf.gz`, `.zip`) or pasted text, including whole collections; every puzzle is
  validated, encodings (UTF-8, GBK, Shift_JIS, ...) are detected, and old FF[3] files are normalized.
- An **SGF editor** for building puzzles: board size (square or rectangular, with any border removed), setup stones, a move tree with correct / incorrect / neutral
  nodes, and `A`/`B`/`C` labels.

## Run

You need [Node.js](https://nodejs.org) 20 or newer (the LTS version is fine); npm comes with it.

**Quickest:** run the start script. It installs the dependencies (the first time, or when they change) and opens the
app in your browser.

```bash
start.cmd            # Windows: double-click it, or run it from a terminal
./start.sh           # macOS / Linux
```

Or do it yourself:

```bash
npm install
npm run web          # opens the app in your browser (the quickest way to try it)
npm start            # starts the Expo dev server: press w for web, or scan the QR code with Expo Go
npm run android      # Android emulator or device (needs Android Studio / a connected device)
npm run ios          # iOS simulator (macOS with Xcode only)
```

Your puzzles and progress are saved on the device (in the browser's local storage on the web). To try it with real
puzzles, open **Browse** and use **+ SGF** to import a file, or **New puzzle** / **New from game** to make your own.

## Develop

```bash
npm run check        # typecheck + lint + format check + tests (run this before committing)
npm run lint         # ESLint            (npm run lint:fix applies safe fixes)
npm run format       # Prettier          (npm run format:check just reports)
npm test             # tests only (node:test, no device needed)
npm run test:web     # browser tests in headless Chrome, on one shared build (-- collections layout: only those files)
npm run test:native  # generates the real iOS and Android projects (no compiling) and checks Info.plist, privacy manifest, permissions, icons
npm run privacy:sync # copy the native packages' privacy-manifest reasons into app.json (run after adding a native dependency)
npm run check:store  # is the repo ready for the App Store / Google Play? (see store/CHECKLIST.md)
npm run assets:icons         # regenerate the icons and store graphics
npm run assets:screenshots   # draft store screenshots from the web build
```

Linting is ESLint's recommended rules + typescript-eslint's recommended rules + `eslint-config-expo` (React, hooks,
imports), with a few type-aware checks (floating/misused promises). Prettier owns formatting; the two don't overlap.
Config: `eslint.config.js`, `.prettierrc.json`.

See `AGENTS.md` for the project layout and conventions.

## SGF conventions

Standard SGF, plus a few markers that say which moves are right or wrong:

| Marker                                                        | Meaning                                                                                                                                                                                                                                     |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TE[1]`, or a comment starting `Correct` / `Right`            | correct branch                                                                                                                                                                                                                              |
| `BM[1]`, `DO[1]`, or a comment starting `Wrong` / `Incorrect` | wrong branch                                                                                                                                                                                                                                |
| `LB[xx:A]` on a position                                      | lettered multiple-choice point                                                                                                                                                                                                              |
| `PL[B]` / `PL[W]`                                             | who plays first (else the color of the first move)                                                                                                                                                                                          |
| `SZ[19]` or `SZ[9:5]`                                         | board size: square, or `columns:rows` for a rectangle (2–25 each)                                                                                                                                                                           |
| `OE[tl]`                                                      | open edges (any of `t` `r` `b` `l`): that side is drawn without a border, as a diagram cropped from a bigger board. Display only: the rules still treat the last row/column as the edge. Private to this app; other SGF software ignores it |
| `C[...]`                                                      | explanation shown to the learner                                                                                                                                                                                                            |

A leaf not marked wrong counts as a success. On import, a triangle on a move's own point (`;B[br]TR[br]`) is treated
as a wrong branch, which is how the u-go.net uliGo problem files mark refutations.

## License

Go Flashcards is **not open source**. It is free for personal, non-commercial use under the
[Go Flashcards Personal Use License](LICENSE): you may use it and modify it for yourself, but not use it
commercially or redistribute it or anything derived from it. Third-party components keep their own licenses,
listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) (regenerate with `npm run licenses`, which also fails
if a package that ships in the app has a license that is not clearly fine for a closed-source app). The puzzle
collections in `tests/fixtures/` are third-party and are not covered by this license.

## Support

Questions, bug reports and requests: <https://github.com/alexjdw/go-tingy/issues>.

## Releases

GitHub Actions builds the Android APK (see "The APK from GitHub" below). Phone builds can also be made with EAS and
attached to a release by hand:

1. Build in the cloud: `npx eas-cli build --platform android --profile preview` (an installable `.apk`) and
   `npx eas-cli build --platform ios --profile ios-simulator` (a `.tar.gz` that runs in the iOS Simulator on a Mac).
   An `.ipa` for real iPhones needs an Apple Developer account and goes out through TestFlight, not GitHub.
2. Copy each build's artifact URL from `npx eas-cli build:list` (they expire after a while).
3. Create a GitHub token with write access to this repository's contents, then upload:

```bash
export GITHUB_TOKEN=...   # PowerShell: $env:GITHUB_TOKEN = '...'
npm run release -- v1.0.0 \
  go-flashcards-1.0.0-android.apk=https://expo.dev/artifacts/eas/....apk \
  go-flashcards-1.0.0-ios-simulator.tar.gz=https://expo.dev/artifacts/eas/....tar.gz
```

The release is created for the tag if it does not exist, and an asset with the same name is replaced. A value can
also be a local file path.

### The APK from GitHub

To release: raise `version` in `app.json` and `package.json`, then push a tag with the same number (`v1.2.0`).
`.github/workflows/release.yml` builds the APK and attaches it to that tag's release (a tag that differs from the version
fails). It looks for newer releases on this repository (Home shows "Update available"). EAS and store builds do not.

### Signing the APK (optional)

Without signing secrets the APK is signed with the debug key of Expo's Android template. It installs and updates like any
other, but that key is public: anyone can sign an APK that Android accepts as an update of this app, so only install
APKs from this repository's releases. To sign with your own key instead, **keep a backup of the keystore and its
password** (without them, installed copies can never be updated again), and expect to uninstall a debug-signed copy once,
which deletes its data: back up or export first. Make the key once (Git Bash):

```bash
keytool -genkeypair -v -keystore release.keystore -alias goflashcards -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 release.keystore > release.keystore.base64
```

Then add these repository secrets (Settings > Secrets and variables > Actions): `ANDROID_KEYSTORE_BASE64` (the
contents of the .base64 file), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`goflashcards`) and
`ANDROID_KEY_PASSWORD` (the same as the keystore password, unless you chose another). Keep both files out of the repo.

## Desktop (Windows and Mac)

`desktop/` is a small Electron shell around the web build of the app. It serves the build from a private `app://`
address, and links to other sites open in the browser. Progress is stored inside the desktop app, separate from the
phone app.

- **Windows, on this machine:** `npm run desktop:prepare`, then in `desktop/`: `npm install` and `npm run dist:win`.
  The installer is `desktop/dist/go-flashcards-<version>-windows-x64-setup.exe`. `npm start` in `desktop/` runs the app
  without packaging it.
- **On GitHub:** a manual run of `.github/workflows/release.yml` with "all" ticked also builds the Windows installer, the
  Mac `.dmg` files (Intel and Apple Silicon) and an iOS simulator build (unsigned, for testing; the store builds come from
  EAS). Run on a version tag, it attaches them to that tag's release; otherwise they are kept as workflow artifacts. A
  pushed tag builds only the APK. At most one run per 24 hours (a manual run with "force" ticked overrides that).
- **KataGo second opinions (desktop only).** In the Editor's move tree, **Ask KataGo** shows the engine's favorite moves
  for the position on the board, numbered on the board and listed with win chance, score lead and its line of play.
  The engine is not bundled. Until it is set up, the Editor shows step-by-step instructions for the player's system
  (Windows, macOS or Linux: which KataGo download to get, which network, and the folder to put them in, with Open the
  folder and Check again buttons): the app looks in a `katago` folder inside its data folder
  (`%APPDATA%\go-flashcards-desktop\katago` when run from `desktop/`) for the program, a network (any `.bin.gz`) and
  `analysis_example.cfg`. A `katago.json` with `exe`, `model` and `config` paths (forward slashes) in the data folder, or
  `KATAGO_EXE`, `KATAGO_MODEL` and `KATAGO_CONFIG`, point at files elsewhere instead. The versions and links are in
  `src/analysis/setup.ts`; macOS and Linux steps are untried. The first question after installing takes a few minutes
  while KataGo tunes itself for the GPU. `scripts/katago-review.ts` runs the same engine over SGF files.
- **Splitting a puzzle into easier ones (desktop).** In **Explore**, pick a move in the tree and press **Split off here**:
  the position at that move, and everything played after it, opens in the editor as a new puzzle ("... (split)").
  In the editor, **KataGo helps: on** makes KataGo answer each new move you play (about a second) with its best reply,
  so a move and its refutation appear as a branch to keep, mark or delete. If KataGo's reply shows that your move
  gives away a lot, the move is marked wrong for you (with an **Undo the wrong mark** button, and the usual Correct /
  Incorrect / Neutral buttons still work); switch it off to build by hand. With it on,
  pressing **Save puzzle** first has KataGo check the puzzle and list what it disagrees with; you can keep editing or
  save anyway. KataGo is a second opinion, not a proof.
- **Not signed.** Windows shows "Windows protected your PC" (More info, then Run anyway). On a Mac, right-click the app
  and choose Open the first time. Removing the warnings needs a Windows code-signing certificate and an Apple Developer
  account.
