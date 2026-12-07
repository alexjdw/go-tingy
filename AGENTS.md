This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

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

Run `npm run check` (typecheck + lint + format check + tests) before declaring any task done. It runs the four at once
with caches (`scripts/check.mjs`); `npm run check:full` ignores the caches: use it before a release.

## Navigation

This app does **not** use Expo Router. `src/App.tsx` keeps a small navigation stack (`src/nav/stack.ts`) of `Screen` values and
shows the last one; Back pops it, and the Android back button does the same (from Home it leaves the app). There is no
`src/app/` routes folder. Don't add one without discussing it.

The app opens on **Home**, where the player picks one of three modes: **Spaced repetition** (a review session that starts at once; Add puzzles and Prune puzzles are on its
end screen), **Guided Learning** (a list of tiles with Add puzzles at the top) or **Browse** (every puzzle as tiles with Play and +; New puzzle, New from game and Import SGF live here).
Below the modes, Home has a muted **Study pro games** link to Kifubara's game directory (`https://kifubara.app/games`,
another site; opened in the browser; `tests/web/pro-games.web.ts`).
**Add puzzles** (on the Guided Learning screen and the spaced-repetition end screen) opens that same Browse screen with `addTo`
set to the study mode: the title reads "Add puzzles", each tile has an Add button instead of Play (the + menu is still there),
and with a collection chosen one button adds the whole collection or folder. So a new player can also create or import there.

## Project layout

```
index.ts                  entry point (registerRootComponent)
src/App.tsx               screen switching, persistence wiring
src/sgf/                  parser, validator, normalizer, editing helpers, encoding, archives, importer,
                          fromGame (a game -> a puzzle: moves + crop), folders (collections and their
                          folders: naming an import, browsing, rename) (pure TS)
src/go/board.ts           board rules (cols x rows): captures, suicide, simple ko                (pure TS)
src/go/graphicsShapes.ts   territory and arrow outlines as SVG paths                            (pure TS)
src/go/viewport.ts        what part of the board is shown, and where the grid lines go           (pure TS)
src/go/thumbnail.ts       the 7x7 window a puzzle tile draws                                     (pure TS)
src/go/setup.ts           a puzzle's starting position from its SGF                              (pure TS)
src/analysis/             KataGo second opinion: position -> engine query, protocol, review of a puzzle's tree,
                          suggestions for one position, the desktop bridge (pure TS; engine runs behind `Analyzer`)
src/quiz/                 multiple choice questions (select all that apply) and quiz categories             (pure TS)
src/study/engine.ts       guided / unguided / explore engine, choice modes, color flipping       (pure TS)
src/study/lines.ts        a puzzle's solution lines (root-to-leaf paths) and their length        (pure TS)
src/study/treeLayout.ts    the game tree on a grid (rows = lines of play) for the tree picture                    (pure TS)
src/study/timed.ts         TimedRun: all lines in random order, clock, score                    (pure TS)
src/study/session.ts      SessionQueue: a spaced-repetition session, missed puzzles retried once (pure TS)
src/sync/                 cloud sync: snapshot + merge of two devices' data, the sync step, a Google Drive provider  (pure TS)
src/update/check.ts       is there a newer APK on GitHub Releases (sideloaded Android only)        (pure TS)
src/nav/stack.ts          the navigation stack                                                   (pure TS)
src/nav/history.ts        browser Back/Forward <-> stack depth (web history entries)             (pure TS)
src/progress/skill.ts     attempt history -> skill level, bar colors, spaced-repetition due dates            (pure TS)
src/progress/learning.ts   categories, guided stages, timed score/levels, daily limit, backups  (pure TS)
src/progress/stats.ts     the stats a tile shows on hover / long press, all modes                (pure TS)
src/progress/practice.ts  what Play does in learning mode; which puzzles look easy (pruning)      (pure TS)
src/progress/collectionLinks.ts  a puzzle in more than one collection: links, membersOf, orphans, merge   (pure TS)
src/sgf/lesson.ts         teacher lessons: sectionsFor (cuts, branch cut-offs), labels (TE/BM), placeLesson   (pure TS)
src/sgf/lessonCuts.ts     the cuts and cut-offs a teacher chose, with undo; lessonReplay.ts the stone-drop jump;
                          lessonFlow.ts the sections edited in turn; lessonPlace.ts the collection step      (pure TS)
src/sgf/fingerprint.ts    "did the content change", for the Discard changes guard                  (pure TS)
src/ui/stoneCascade.ts, lessonKeys.ts   the soft stone sounds of the jump (planner), single-key commands (web)
src/storage/              AsyncStorage persistence for library, progress, settings, learning (+15 backups)
src/data/samples.ts       built-in demo problems and the Problem type
src/ui/screens/           Home, Browse, LearningHome, SessionScreen, Prune, Study, TimedScreen (a learning
                          run), Editor, FromGame (New from game), ImportScreen, SettingsScreen, CreateLessons (teacher mode)
src/ui/components/        Board (SVG), PuzzleTile/PuzzleGrid/PlusMenu/CollectionBar,
                          LearningBadge (SVG: red, yellow, green dots, gold star, diamond), SkillBar (no numbers), ChipRow, ScreenHeader, theme + Btn
src/ui/batch.ts           tile batch rules: 10 at a time (pure TS, tested)
src/ui/zoom.ts, sound.ts  zoom hook, stone sound
tests/                    node:test suites, one folder per area like src/ (sgf, go, study, progress, storage, nav, ui, data),
                          tooling (store, licenses, release, Metro), web (browser) and native; shared helpers.ts;
                          tests/fixtures (real SGF collections)
store/                    store listing text, privacy policy/answers, graphics, publishing checklist
scripts/                  asset generation (icons, screenshots) and the store-readiness checks
```

Keep everything under `src/sgf`, `src/go`, `src/quiz`, `src/study`, `src/progress`, `src/sync` and `src/nav` free of React and React Native imports so it
stays testable in plain Node.

## Progress bar and joseki

The progress bar (`SkillBar`, no numbers, red -> yellow -> green -> gold) is for **guided learning** puzzles only: the first half
fills as clean guided runs step the free moves down, the second half as the best timed score climbs to diamond
(`learningProgress` in `src/progress/learning.ts`). It shows on tiles of puzzles in learning, on the learning screens and after a
guided run. Spaced repetition, joseki mode and normal Browse play never show or change it (spaced sessions still record
attempts for due dates).

Joseki mode is a per-puzzle toggle, remembered in `joseki.v1`, set from Study or the + menu of any tile. It applies in
every mode (Browse, sessions, guided and timed runs, not free exploration): the puzzle is played from the first side,
then from the second (`StudyEngine` option `side: 'second'` plays move 1 for you, with the same colors). A session or
guided run counts both sides as one attempt; a timed run needs every line from both sides.

## Backlog, auto mode and diamond

Settings has **Work through a backlog**: `backlogCount` (default 5) and `backlogDays` (default 7), plus Choose puzzles, which opens
`BacklogPicker` (screen `backlog`). It lists puzzles in spaced repetition or guided learning, lowest score first
(`backlogCandidates` in `src/progress/backlog.ts`: the average of the guided progress and the spaced score), and Confirm
makes up to `count` of them a _priority_ for `days` days: `LearningState.priority` (id -> end time, optional, synced:
`mergeSnapshots` keeps both devices' entries, the later end winning). Priority puzzles are at the top of the guided list
(`guidedOrder`) and first in a spaced session when due (`pickSessionIds`' `first`). The settings are in the synced `Settings`.

Guided learning has an **Auto** button: pick N, and `pickAutoIds` (`src/study/auto.ts`) takes the top N puzzles of the guided list order (`guidedOrder` in `src/progress/backlog.ts`: priority,
then puzzles in progress in library order, then never tried, diamond last and never picked) that can be played today, and shuffles them.
The guided list uses the same order. `App.tsx` keeps the plan in the `auto` state. A run screen shows "Auto 2 of 5 · 3 to go" (`autoStatus`) and, once the run is over, a Next button (`autoNext`: Next puzzle or Finish; `swap`, with a `nonce`) that goes to the next puzzle that can still be played; a puzzle is never repeated in one run. Back (`‹ End auto`) always ends auto mode.

Reaching diamond on a timed run asks (`DiamondPrompt`) whether to move the puzzle to spaced repetition
(`graduateToSpaced`): it leaves guided learning (scores kept), joins spaced repetition, and if it was not there its history gets
ten perfect attempts (gold, due in three weeks). Long press or double tap on a collection or folder chip in Browse opens
`BulkMenu`: add or remove everything inside (folders too) to or from either mode. `ChipRow` wraps and folds to three lines
with View more. Letters (LB) on a puzzle only force a choice when one of them is a correct branch (`choicePoints`); otherwise they just explain. Tests: `tests/progress/backlog.test.ts`, `tests/study/auto.test.ts`, `tests/web/backlog.web.ts`,
`tests/web/chips.web.ts`, `tests/web/collections.web.ts`.

## Pruning

Prune puzzles (from the end of a spaced session) lists the spaced puzzles easiest first. Collection and folder chips
narrow the list (hidden collections included: study modes ignore hiding); **Remove this collection / folder** and
**Remove all with 0 score** (`zeroScore`: never attempted or never solved, among those shown) take many out after a
second tap. Removing keeps the scores. Tests: `tests/progress/practice.test.ts`, `tests/web/prune.web.ts`.

## Quiz questions

Multiple choice, "select all that apply"; the plan and what is left is in `docs/quiz-questions.md`. A question is a
`Problem` with a `quiz` (read it with `quizOf`; App only hands screens the entries that pass `fitsFormat`, and keeps the
others stored but unseen) whose `sgf` is the optional
main position (often `''`: never parse it blindly). Positions are drawn with `PositionBoard`, never color flipped.
`QuizScreen` answers one (also inside a spaced session; Browse records nothing). `QuestionEditor` writes one, with
`PositionEditor` and `PositionPicker` ("Copy from a puzzle"); `BoardSizePanel` and `boardTools` are shared with the
puzzle Editor. Questions are made in Browse ("New question", "Questions" filter) and are left out of guided learning
(App refuses to add them), joseki and SGF export. Categories (`categories.v1`, synced; `CategoryField` in both editors)
are optional ordered lists of puzzle ids, easiest first; deleting a puzzle takes it out of them (`removePuzzles`, and
`mergeCategories` for other devices' copies). A view opened inside a screen
(not on the nav stack) registers with `addBackStep` (`src/nav/backSteps.ts`) so that Back closes it first. Tests: `tests/quiz/`, `tests/progress/quiz-screens.test.ts`,
`tests/sync/sync.test.ts`, `tests/web/quiz-browse.web.ts`, `quiz-edit.web.ts`, `quiz-play.web.ts`.

## Leaving an editor

The Editor and the question editor ask **Discard changes?** before leaving with unsaved changes (their Cancel button,
Android back, browser Back); a split-off puzzle counts as unsaved. `useDiscardGuard`
(`src/ui/components/DiscardPrompt.tsx`) holds a back step while `fingerprint` (`src/sgf/fingerprint.ts`) of the content
differs from the start; call its `release` before saving. Tests: `tests/sgf/fingerprint.test.ts`,
`tests/web/discard.web.ts`.

## Marks and labels in the Editor

With the move tree open, the tool row has Move, Label A/B/C, triangle, square, circle, cross (TR, SQ, CR, MA), number labels
(1 2 3, smallest unused) and Text… (your own label: any text or emoji, up to `MAX_LABEL` characters, an LB). A tap puts
the mark on the point of the current node; a point has one mark or label, another one replaces it, the same one again
takes it off. The logic is `src/sgf/markup.ts` (pure; `splitLabel` cuts an LB value at the first colon, so label text may
contain colons). `BoardView` sets a label smaller the longer it is and puts a patch of board behind text and emoji.
Only single capital letters are choices in a puzzle (`choicePoints`); numbers and text just show.
Tests: `tests/sgf/markup.test.ts`, `tests/web/marks.web.ts`.

## Themes, boards and stones

Settings has **Theme** (`src/ui/palettes.ts`), **Board** (a surface from `src/go/look.ts`, or the theme's own) and
**Stones** (shell and slate, or flat). Never read `theme.*` colors at module load: styles that use them are made with
`themed(() => ({ ... }))` (`src/ui/components/theme.tsx`), not `StyleSheet.create`. A new theme remounts the screen, and
waits while the player is somewhere that would lose work (Study, a run, a session, the Editor, New from game, Import).
Boards read the choice from `LookContext`. Textured stones are matte on purpose (a glossy highlight distracts); the light
stays at the upper left while grain, flecks and a tiny offset differ per stone, fixed by the `seed` prop (the puzzle) and
the point. Tiles pass `small` (no grain on stones); paper mode stays a flat diagram. Keep boards cheap: shapes of one kind are one
path (grid, stars, shadows, shell lines, flecks) and only a stone is a shape of its own; on the web all boards use one
set of gradients (`BoardDefs.web.tsx`), on a phone each declares them. Tests: `tests/go/look.test.ts`, `tests/web/appearance.web.ts`.

## Board graphics (arrows and territory)

The Editor's **Arrow** and **Territory** tools put graphics on the current node, kept in the custom SGF property `GFX`
(`arrow:cc:ee`; territory `black:aa` one point, `black:aa:ee` a line through its points, and a path ending where it
began is a filled shape; see `src/sgf/graphics.ts`, pure). Points tapped one by one make a line or shape; a drag a box.
The Territory tool also paints **influence**: its size buttons (Whole, ⅔, ⅓) write the kind with a size (`black2:aa`,
`white1:aa`), and each such point is a separate square of two thirds or one third of the cell's side, centered in it
(`squaresPath`, stronger than the faint territory shade); a point has one shade, so painting it again with another
size or color replaces it, and the same again takes it off. `Graphics.influence` holds them; `flipColors` swaps their
colors and keeps the sizes. Tests: `tests/sgf/influence.test.ts`. The values only describe shapes: never render
SVG markup from a file. `flipColors` swaps the shades. A tap or drag goes through `DragLayer` over the board;
`BoardGraphics` draws the shade under the stones and the arrows above them (curved, in the theme's accent color), their
dashes moving (still in paper mode); the outlines are `src/go/graphicsShapes.ts` (pure).
Thumbnails leave them out. Tests: `tests/sgf/graphics.test.ts`, `tests/go/graphicsShapes.test.ts`, `tests/web/graphics.web.ts`.

## Exporting a puzzle

The + menu of a tile (Browse, Guided Learning) has **Export SGF**: on the web and in the desktop app the browser downloads
`<title>.sgf`; on a phone the system share sheet opens with the SGF text (`src/ui/exportSgf.ts`, no extra native module).
`exportFileName` and `exportText` (`src/sgf/exportFile.ts`) make a safe file name and add the title as `GN` if the puzzle has
no game name. Tests: `tests/sgf/export.test.ts`, `tests/web/export.web.ts`.

## Paper mode

Setting `paper` (on / random / off, default off), rolled once when a solving puzzle opens (`Study`; not Hints, Explore or
timed runs). The board is a still diagram (`BoardView paper`, muted palette); in a guided run the given moves are still
clicked through, then the player taps Done and rates it Easy / Medium / Tough / Too tough (`RatingPrompt`, `SelfRating` in
`src/progress/skill.ts`). Spaced sessions record the rating on the `Attempt` (`self` replaces the speed score; too tough =
failed, so the puzzle returns once). A guided run passes it to `recordGuidedResult`: too tough adds one step of free moves
back; the rating of the run that clears the stage at 0 free moves sets `GuidedScore.quality`, which scales the guided half
of the bar. Double tapping the diagram turns it over to the numbered main solution line (`solutionDiagram` in
`src/study/diagram.ts`; setup stones unnumbered), and again turns it back; `tests/study/diagram.test.ts`, `tests/web/paper.web.ts`.
Browse records nothing. A joseki counts the worse of its two sides. Tests: `tests/progress/paper.test.ts`.

## The opponent's reply

`StudyEngine.play(p)` plays the opponent's reply at once; `play(p, { deferReply: true })` leaves it waiting
(`replyPending`) and `playReply()` plays it. `Study` and `TimedScreen` defer it and wait `REPLY_DELAY_MS` (200 ms,
`src/study/engine.ts`) so the reply is seen coming, with its own stone sound; the player cannot move meanwhile, and
`undo()` / `reset()` drop a reply that was still waiting. `TimedRun.play(p, true)` / `playReply()` do the same for a
timed run (the 200 ms is part of the run's clock). The replay of given moves has its own pace (550 ms). Tests:
`tests/study/reply-delay.test.ts`.

## Explore mode and the tree

In explore mode `StudyEngine` walks the tree: `back()` (the parent; after leaving the book, the previous position),
`forward()` (`preferredChild` in `src/study/lines.ts`: a branch leading to a correct move, else one not leading only to
failure, else the first) and `jumpTo(node)`. The left/right arrow keys (`useArrowKeys`, web only) and the tree picture
(`TreeView`, tap a move) use them; the Editor's move tree has the same picture and keys, and New from game's "Choose the moves" step steps one move with them. `TreeView` redraws only when
its `layout` changes, so callers memoize the layout (`treeSignature` tells an in-place edited tree apart) and pass a
stable `onSelect`. Tests: `tests/study/explore-walk.test.ts`, `tests/web/tree.web.ts`.

## KataGo setup (desktop)

`findEngine` (`desktop/katago.js`) looks for the engine in the environment, then `katago.json`, then the `katago` folder in
the app's data folder. When it is missing, `status()` says what (`missing`) and where (`setup.folder`), and the Editor shows
`KataGoSetup`: per-OS steps from `setupGuide` in `src/analysis/setup.ts` (pinned KataGo release and network, links checked
to exist), Open the folder, Check again. Update the version and links there when moving to a newer release. The guide is
tried on Windows only. Tests: `tests/analysis/setup.test.ts`, `tests/tooling/desktop-katago.test.ts`, `tests/web/engine.web.ts`.

## Splitting a puzzle (desktop only)

In free exploration the desktop app (the page has `window.katago`, see `getBridge`) offers **Split off here**: the position
at the current move, with everything played after it, becomes a new puzzle (`src/sgf/split.ts`: the stones on the board
become the starting stones, the next mover plays first, a flipped view is written back in the original colors) that
opens in the Editor with the title "<title> (split)" and a fresh id; nothing is saved until the player saves it. In the
Editor, **KataGo helps: on/off** (default on when the engine is set up): a new move gets KataGo's best reply as a one-exchange
branch (`AI_VISITS`, about a second), and Save first runs `reviewPuzzle` and shows its findings (`CheckPanel`) so the author
can keep editing or save anyway; with it off the Editor is hand-built as before. A first-player move that KataGo's reply refutes (`isRefuted` in `src/analysis/suggest.ts`:
gives away 30% of the win chance or 15 points compared with its favorite) is marked wrong (BM) unless it already has a mark, with
an Undo button; the bar is high on purpose, since in a corner problem the whole-game win chance barely moves and a smaller
valid solution must not be marked wrong. The Editor keeps a puzzle's other fields
(collection, folder) when saving. Tests: `tests/sgf/split.test.ts`, `tests/analysis/describe.test.ts`, `tests/web/split.web.ts`.

## Browser history

On the web each screen is a history entry (`{depth}` state, kept in step in `App.tsx`): in-app Back calls `history.back()`, and the
browser's Back/Forward move along the stack (`toDepth`, screens left behind are kept for Forward until something new
is opened). Android uses the hardware back handler. `tests/web/history.web.ts` covers it.

## Guided runs

In a guided learning run the given (free) moves are not replayed: the player clicks through them, for both colors, on the
green dot (engine phase `follow`, option `follow`; wrong clicks are ignored), then solves the rest alone. The first time,
`RunTutorial` explains this; `seen.v1` remembers which tutorials were shown.

## Color flip

Whether a puzzle is shown with its colors flipped is decided once, when it opens (`chooseFlip` in `src/study/engine.ts`), and then
kept: the engine remembers it across a reset, and the study screen (`Screen.flipped` in `App.tsx`) carries it across
Hints / Solve / Explore (Study is remounted when the mode changes). Explore shows the same colors as solving. A puzzle
opened again gets a new draw. `tests/web/flip.web.ts` covers it.

## Collections

A collection is a named folder of puzzles: `Problem.collection` is its name and `Problem.folder` a path below it
(`Part 1/Peep`). Importing two or more puzzles at once (a folder, a zip with folders, a file of several puzzles) first
asks the player for the collection's name (`suggestName` offers one; "No collection" skips it). The folders of a zip or
a picked folder (web: "Choose folder…") are kept. Browse (also as Add puzzles) shows collection chips, then the
folders inside the chosen one; Browse can rename, delete and hide a collection. **New collection** makes an empty one: the
names of made collections are stored (`collections.v1`, synced as `Snapshot.collections`), so they stay while empty.
With a collection chosen, **Move puzzles here** shows the player's own puzzles to move in or out (built-in ones cannot
be moved), and New puzzle, New from game and Import put their puzzles there; Browse comes back to it afterwards
(`place` on the browse screen). Hidden names are `Settings.hiddenCollections` (synced): Browse (and Add puzzles) leaves
them out, "All puzzles", Export mine and Move puzzles here included, until the "Hidden collections" chip is chosen.
Study modes are not affected. The logic is in `src/sgf/folders.ts`, tested in `tests/sgf/folders.test.ts` and
`tests/web/collections.web.ts`.

**Links by reference (soft links).** `Problem.collection` stays a puzzle's _home_; `collectionLinks.v1`
(`{ name, ids, updatedAt }[]`, `src/progress/collectionLinks.ts`, synced as `Snapshot.collectionLinks`) holds the extra
collections it is in, by id, so one puzzle shows in several collections without copies (no folder: a link shows at the
top level). `membersOf(name)` is the one answer to "what is in this collection" (home plus links) and Browse, the chips,
counts and Prune use it. A rename rewrites the link key (`renameLinks`); deleting a puzzle takes its links out
(`removePuzzleLinks`). **Delete collection** asks about _orphans_ only (`orphansOf`: home here, linked nowhere else):
Delete them / Keep them / Cancel, no prompt when there are none; a puzzle linked elsewhere is never deleted (its home is
cleared; `deleteCollectionPlan`). The Browse + menu has **Add to another collection…** (`LinkMenu`) and, on a puzzle
seen where it is only linked, **Remove from this collection**. **Unlinking syncs.** Each entry also has optional
`marks: Record<id, { at, dev, off? }>`: the latest event (link, or `off` = unlink) per puzzle ever linked there, and
`ids` is always the ids whose latest mark is not off (plus unmarked ids of older data, read as a link at time 0, so older
apps still read `ids`). `mergeCollectionLinks` takes, per collection and puzzle, the later `at`; a tie goes to the
greater `dev`, so both devices agree and the merge is commutative and idempotent. `addLinks`, `removeLinks`,
`renameLinks`, `dropCollectionLinks` and `deleteCollectionPlan` take a `LinkStamp` `{ at, dev }`; `dev` is this
install's random id, kept in `device.v1` (`loadDeviceId`, never synced). An unlink keeps an entry with empty `ids` and
the off marks; deleting a collection (and renaming, for the old name) leaves off marks too, so it is not brought back by
the other device. Deleting a puzzle removes its ids and marks (`deleted.v1` syncs that). Off marks older than 90 days
(`TOMBSTONE_MS`) are dropped in a merge: a device offline longer may bring an unlink back. An older app drops `marks` when
it saves, so its unlinks do not sync. Entries with empty `ids` are not collections to show (chips ignore them). Tests: `tests/progress/collection-links.test.ts`, `tests/web/collections.web.ts`.

## Teacher lessons

Plan: `docs/teacher-lessons.md`. The setting **Teacher mode** (`Settings.teacherMode`, default off, synced) turns every
teacher feature on or off; a new one must check only that flag. With it on, the Browse + menu of a puzzle (never a
quiz question) has **Create Lessons**; the Editor has no entry yet (the Editor is left alone by the wiring). The
screen (`CreateLessons`, screen `createLessons` carrying the puzzle) has four steps: the tree (cut, label), the sections,
the collections, the export.

- **Cuts** (`lessonCuts.ts`, kept in the screen with undo, never written to the SGF): **Cut here** starts a new section
  after a move; **Cut off branch** (key `x`) makes a fork's child a section of its own (`splitAt` with `only`), moved out of
  the section holding the fork unless **Keep a copy here**. `sectionsFor` turns them into plain `Section`s (`splitAt` with
  `stopAt` / `omit`): nothing marks a lesson, so a student's app needs no change.
- **Labels** write the engine's own properties: `1` Correct (TE), `2` Wrong (BM), `3` Also fine (TE), `4` Clear, `c` the
  comment box (C); the selection then jumps to the next unlabeled branch with the stones dropping in (`lessonReplay.ts`, soft
  sounds from `stoneCascade.ts`; no motion under reduced motion). Suggestions (first child correct, others wrong) are
  only written by Accept all.
- **Flow** (`lessonFlow.ts`): the flow state lives in `App.tsx` (`lesson`: stage and flow) because the screen unmounts while
  the Editor is open. **Edit sections** opens the Editor on each included section with a "Section N of M" strip above it
  (Back, Skip, **Chop this section further**, which opens Create Lessons on that section with `onChop` and
  `replaceSection`: the pieces take its place, so the result stays flat). Save puzzle in the Editor is Save and next; the
  Editor's Discard changes guard still asks on Cancel, which ends the editing and goes to the collection step. Chopping uses the
  section as last saved (unsaved Editor changes are not carried over).
- **Collections** (`lessonPlace.ts`, `placeLesson`): pick several collections (the first is the home, the others are
  links, see Collections), the root, or none. `onSave` adds the puzzles and links once, without leaving; the **export**
  step then writes one multi-puzzle `.sgf` named after the first collection (`exportPuzzles`, as Export SGF).
- Tests: `tests/sgf/lesson.test.ts`, `lesson-cuts`, `lesson-flow`, `lesson-place`, `lesson-replay`, `lesson-export`,
  `tests/ui/stoneCascade.test.ts`, `tests/progress/collection-links.test.ts`, `tests/web/lessons.web.ts` (end to end),
  and the screens are in the layout walk (`tests/web/layout.web.ts`).

## Cloud sync and the web app

iPhone users run the web app (an iOS app needs Apple signing), hosted free on GitHub Pages by `.github/workflows/pages.yml`
(`experiments.baseUrl` is set to the repo's sub-path in CI only). `public/` holds the manifest, the home-screen icons
(`npx tsx scripts/make-web-icons.ts`) and `index.html` with the iOS meta tags; links in it must stay relative.
Settings has **Sync with Google Drive** (web only, hidden unless `EXPO_PUBLIC_GOOGLE_CLIENT_ID` was set at build time): the
player's puzzles, attempts, joseki list, learning state and settings are one JSON file in their own Drive `appDataFolder`
(scope `drive.appdata` only). Sign-in is Google's token client (`src/ui/googleAuth.ts`, no secret, token in memory and the tab's session storage, so a reload does not ask Google again; opening the app never opens Google's window by itself, a tap on the amber cloud on Home does);
`src/ui/useSync.ts` syncs on opening, 15 s after a change, and when the tab regains focus, never while a puzzle is open.
The merge (`src/sync/snapshot.ts`) is pure (a device that never synced keeps the cloud's lists and settings, `first`; `applyAfterSync` in `run.ts` keeps what changed while a sync ran): puzzles by id, deletions as markers (`deleted.v1`), attempts combined once
each, the more practiced learning record wins, and the newer device wins for settings, joseki and which puzzles are in a
learning list. A damaged cloud file is never overwritten unless the player asks. Tests: `tests/sync/sync.test.ts`,
`tests/web/sync.web.ts` (two devices, fake Drive).

## APK updates

The APK built by `release.yml` for a version tag sets `EXPO_PUBLIC_UPDATE_REPO`; `UpdateBanner` (Home, Android only)
then asks for GitHub's latest release at most once a day and links to a newer `.apk` (`src/update/check.ts`, pure TS).
Store and EAS builds must never set it. `scripts/android-version.ts` sets the versionCode in CI and requires tag =
`v<version>`. Without signing secrets it is signed with the public debug key. See "Signing the APK" in the README. Tests: `tests/update/check.test.ts`, `tests/tooling/release.test.ts`.

## Desktop

`desktop/` is an Electron shell (its own `package.json` and node_modules) around `expo export --platform web`; `preload.js` gives
the page `window.katago` (status/query) and `katago.js` pipes JSON lines to a user-installed `katago analysis` (the Editor's
"Ask KataGo", `src/ui/engine.ts`; tested in `tests/tooling/desktop-katago.test.ts` and `tests/web/engine.web.ts`);
`npm run desktop:prepare` fills `desktop/web`. Metro, ESLint and tsc ignore it. `.github/workflows/release.yml` builds the
Android APK when a version tag is pushed (the Windows and Mac installers and an iOS simulator app only on a manual run
with "all"). Store builds (.aab, .ipa) stay on EAS.

## Copyrighted and scraped puzzles

Never put copyrighted or scraped puzzles (anything downloaded from a website or taken from a book or app without a licence
that allows redistribution, such as the `scraped/` folder) in the repo, and never include them in any build: not the
phone apps, the web export, the desktop installers, the store graphics or screenshots, nor test fixtures or built-in samples.
`scraped/` is git-ignored and for personal use only; keep it that way, and keep it out of Metro, `tsc`, ESLint, the Electron
bundle and EAS uploads. Only puzzles we wrote, or whose licence allows it (see `tests/fixtures/README.md`), may ship. If
unsure whether a puzzle may be redistributed, leave it out and ask.

## Responsiveness

The app must feel super responsive. Scrolling, taps and screen changes must never stall or visibly lag, whatever the size
of the library. Do expensive work (drawing boards, parsing SGF, big lists) only for what is on screen, cache or defer
the rest, and show a cheap placeholder instead of making the player wait. Check layout/scroll changes with `npm run test:web`.

## Testing

`npm run check` runs the typecheck, ESLint, the Prettier check and the tests (`node:test` via `tsx`, no device needed). `npm run test:native` is another opt-in test: it runs `expo prebuild` into `.native-test/` (git-ignored, excluded from Metro) and checks the generated iOS and Android projects. It cannot compile or run the app (no Xcode here). On Windows the iOS step reports the platform as Linux, because Expo's CLI otherwise refuses to generate the iOS project. After adding a native dependency, run `npm run privacy:sync` and `npm run test:native`. Never put a symlink or junction to `node_modules` in a scratch project: Expo's Android generation hangs on it.
`npm run test:web` is a separate, slower browser test (needs Chrome). `scripts/test-web.ts` builds the web app once,
shares it (`WEB_BUILD`) and runs four files at once, the layout check first. While working, run only the files a change
touches (`npm run test:web -- collections journeys`) and the whole suite once, before committing or merging. A test
that needs its own build settings passes `ownBuild` to `startSite`. The suite walks every screen at several sizes with a large library and fails on covered, clipped or collapsed buttons. Run it after layout changes; unit tests can't see layout bugs. It also runs `tests/web/journeys.web.ts` (the Home, Browse, Learning and spaced-repetition session flows, end to end) and `tests/web/batching.web.ts` (tiles load 10 at a time) `tests/web/from-game.web.ts` (New from game, end to end) and `tests/web/joseki.web.ts` (joseki mode) and `tests/web/stats.web.ts` (tile stats) and `tests/web/follow.web.ts` (guided runs and their tutorial) and `tests/web/collections.web.ts` (collections, folders, naming an import). Change a flow or a button label and these tell you what broke.

Puzzle tiles (`PuzzleGrid`) are drawn in batches of `BATCH_SIZE` (10): more load on scroll or from a "Show N more" button. A screen whose list changes (a filter) must give the grid a new `key` so it restarts at the first batch. FlatList unmounts tiles far off screen, so tests must not expect every loaded tile to be in the DOM. In React Native Web a bare horizontal `ScrollView` shrinks when a long list is below it, so use `ChipRow` for rows of buttons.
`tests/fixtures/` holds real
puzzle collections; see its README for provenance and licensing. Behavior changes need a test; wrong-answer and
failed-attempt behavior in particular is covered in `tests/study/solve.test.ts`.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
