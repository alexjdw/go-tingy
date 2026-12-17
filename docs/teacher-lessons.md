# Plan: teacher lessons (create lessons from an SGF, share them as a collection)

A teacher demonstrates on an SGF, then after the lesson cuts the tree into sections, labels the branches, and shares the
result as a collection. Branch: `teacher-lessons`.

## Scope

- **Teacher side only.** No changes from the student side. The teacher will deliver the lesson file, an ordinary file with today's lessons in as a multi-puzzle
  SGF. **No student-side changes.** That is the design constraint: a lesson must be nothing but normal puzzles.
- The teacher starts from existing flows, plays the demonstration there, and
  saves it as a puzzle. Then, from that puzzle, **Create Lessons** opens the new screen. No new way to record.
- The **Create Lessons** button can be enabled/disabled in settings via a **teacher mode** toggle setting. This setting will enable or disable all new teacher features at once.
- After chopping, each section is opened in turn to be edited afterward in the normal Editor, and the teacher can chop again from there. (The final collection is flattened, not nested)
- After chopping and editing, the teacher is prompted to choose a collection or collections to add the puzzles to. (They can also choose the root collection, or no collection.)
- Finally, the teacher is presented with an option to export the new collection as an SGF.
- Sharing is by file. The teacher will send this lesson to students by file outside of the app.

## Teacher mode (setting)

`Settings.teacherMode` (boolean, default off, synced with the other settings) turns every teacher feature on or off at
once. Off: **Create Lessons** is absent from the + menu and the Editor, and nothing else in the app changes. A new teacher
feature must check this one flag, so a student's app never shows them. Tests: `tests/web/lessons.web.ts` (off hides
the button, on shows it) and the settings round trip in `tests/sync/sync.test.ts`.

## Collections by reference

Today `Problem.collection` (and `folder`) names the one collection a puzzle is in. For lessons a puzzle must be in
several, without copies. Two ways:

- **Chosen: add links beside the existing field.** `Problem.collection` stays the puzzle's **home** collection, so the
  ~30 places that read it (Browse, `folders.ts`, the importer, `CollectionBar`, `App`) are untouched. A new list,
  `collectionLinks.v1`, holds the **extra** memberships by id: `{ name: string; ids: string[]; updatedAt: number }[]`,
  one per collection that has linked puzzles. It follows the quiz categories: stored on its own, synced as a
  `Snapshot` field (`mergeCollectionLinks`, like `mergeCategories`: ids united across devices, deleted puzzles drop
  out, a snapshot from an older app has no say), and a deleted puzzle is taken out of it (`removePuzzles`).
  A collection's puzzles are those whose home it is plus those linked to it; one function (`membersOf(name)`)
  answers that, and Browse, the chips, counts and Add/Prune use it. The first collection a teacher picks is the home,
  the others are links. Moving a puzzle into a collection with **Move puzzles here** still changes its home.
- **Not chosen: every collection is a membership list.** It is the cleaner model and drops the home/link asymmetry,
  but it means migrating every stored library, rewriting all ~30 readers, folders (a per-membership path) and sync's
  merge. It can come later behind `membersOf` without changing the lesson feature.

A link works like a **soft link** in a file system: it lives inside a collection (the folder) and points at a puzzle
(the target) by id. It has no content of its own, and it does not change the puzzle.

- **Rename a collection:** the links inside it come along unchanged. The only bookkeeping is that the link list is keyed
  by the collection's name (collections have no ids today), so a rename rewrites that key, the same way
  `renameCollection` already rewrites `Problem.collection` of each home puzzle. Nothing about a link's meaning changes.
- **Delete a collection:** the app asks about **orphans** only. A puzzle is an orphan if this collection is the only
  place it is: it is home here and linked nowhere else. The prompt reads "N puzzles are only in this collection. Delete
  them too?" with **Delete them**, **Keep them** and **Cancel**. Delete them removes the orphans (as today, with the
  deleted markers for sync); Keep them leaves them in the library with no collection. When there are no orphans there
  is no question, only the existing second tap to confirm.
- **Never deleted:** a puzzle linked into another collection, even if its home is the deleted one. Its home is cleared
  (it is then in "All puzzles" and in the collections that link it) and nothing else changes. A puzzle linked _into_
  the deleted collection from elsewhere only loses that link.
- This replaces today's behavior, where "Delete collection" deletes every puzzle whose home it is after a second tap
  (`deleteCollection` in `App.tsx`, `CollectionBar`). A collection with no links behaves as before in effect: all of
  its puzzles are orphans, and the count the button shows (`deleteCount`) becomes the orphan count.

**Unlinking and sync.** Uniting ids would let one device undo another's unlink, so each entry also keeps
`marks: { [id]: { at, dev, off? } }`, the latest event for each puzzle linked or unlinked in that collection (`off` is an
unlink). `ids` stays the list of live links, so an older app still reads it. A merge takes, per collection and puzzle, the
event with the later `at`; a tie goes to the greater `dev` (a random id per install in `device.v1`), so both devices
reach the same list. Linking again after an unlink wins when it is later. Deleting a collection, or renaming it (for the
old name), writes unlink marks, so the other device's copy is emptied rather than bringing the links back. Unlink marks
older than 90 days are dropped when merging. Entries with no ids but marks are kept (they carry the unlink) and are not
shown as collections.

Links keep **no folder**; a linked puzzle shows at the top level of that collection.

**Copies happen only on export.** The exported SGF is a file, so a puzzle that is in two collections is written once
per file; exporting a collection writes its home and linked puzzles together, flat, in order. Importing that file
makes new puzzles, as any import does.

## What a section is

A section is a normal `Problem`: `splitAt` output (stones on the board become the starting stones, the next mover
plays first). So it plays in every existing mode with no changes. The only new thing is how the teacher makes many of
them quickly, and how branches get their meaning.

How the engine reads a branch (`src/core/sgf/parser.ts`, `src/domain/study/lines.ts`):

| Meaning     | Written as                             |
| ----------- | -------------------------------------- |
| Correct     | `TE` (or a comment starting "Correct") |
| Wrong       | `BM` (or `DO`, or comment "Wrong")     |
| Explanation | `C` on the node                        |
| Untouched   | neither; a move that is just "played"  |

The labeling tool writes exactly these properties, nothing new, so a section also reads correctly in other SGF tools.

## Screen: Create Lessons

Opens from a puzzle's + menu (and the Editor), and only when **Teacher mode** is on in Settings (below). Pure logic in `src/core/sgf/lesson.ts` (no React), UI in
`src/ui/screens/CreateLessons.tsx`. The move tree is `TreeView` (already redraws only on a new `layout`).

**1. Cut points.** Tap a move in the tree, then **Cut here**. A cut is a marker on that node (kept only in the screen's
state, never written to the SGF). Sections run from a cut to the next cut on each path, or to the end of a branch.
Cutting at a fork is covered by branch cut-off, next.

**1b. Branch cut-off.** Every branch is individually selectable and can be made into its own puzzle. At a fork,
each child branch shows a **Cut off** button (and the key `x` on the selected branch). The branch becomes a section
of its own: the position at the fork (stones on the board become the starting stones, the next mover plays first) with
only that branch below it, which is `splitAt` restricted to one child. This is what New from game cannot do today (it
follows one line), and it works on any tree with variations, however it got into the library (Import, New puzzle).

- The cut-off branch can be cut further: it is a node like any other, so cuts and cut-offs nest.
- By default the branch is **moved out**: the section that contains the fork no longer has it, so each section is a
  clean puzzle with no duplicated lines. A per-branch toggle, **Keep a copy here**, leaves it in the parent too.
- Cut-off branches are drawn in the tree in a color per section, so the teacher sees at a glance what goes where.
- Undo for every cut and cut-off (a cut is state in the screen, not yet saved).

**2. Quick labels.** The point of this screen. With a branch selected, one tap or key marks it:

| Key | Button    | Writes                                        |
| --- | --------- | --------------------------------------------- |
| `1` | Correct   | `TE` on the node                              |
| `2` | Wrong     | `BM` on the node                              |
| `3` | Also fine | `TE`, plus a comment if the teacher types one |
| `4` | Clear     | removes `TE`/`BM`/`DO`                        |
| `c` | Comment   | focuses the comment box for that node         |

- After labeling, the selection **moves on to the next unlabeled branch** (depth first), so the teacher can go
  `1 2 1 1 2` through a tree without the mouse. Left/right arrows already walk the tree (`useArrowKeys`).
- **The jump is animated** (see "Motion and sound"), so the teacher sees where they are going instead of the board
  snapping to a new position.
- **Label whole branch:** a toggle makes a label apply to the node and everything below it that is unlabeled, for the
  common "this whole variation is wrong".
- **Smart default:** a fork's first child is suggested Correct and the others Wrong, shown as pale hints the teacher
  accepts with **Accept all** or overrides one by one. Never written until accepted.
- Teacher's spoken explanation lives in the node comment `C`, which Study already shows.
- Unlabeled leaves are listed ("3 branches have no label") so none is forgotten; this is a warning, not a block.

**3. Sections.** A list of the sections the cuts make: a title (default "<lesson> 1", "2", ...), an Include toggle,
reorder, and a thumbnail (`thumbnail.ts`). **Edit sections** then opens each included section **in turn** in the normal
Editor ("Section 2 of 6", Save and next, Skip, Back). From any section the teacher can run **Create Lessons** again to
chop that section further; the pieces replace it in the list at the same place. The result is always a **flat list**:
no nesting survives, so a section that was chopped twice is just more sections.

**4. Choose where they go.** After editing, the teacher is asked which collection or collections to add the puzzles to:
an existing one, a new one (`suggestName` offers a name), the root (no collection, `Problem.collection` unset is "All
puzzles"), or none (do not save to the library; go straight to export). Folders are not used.

The teacher can choose **several** collections, and the puzzles are **not copied**: a puzzle is one `Problem` that can
be in several collections (see "Collections by reference"). Example: a teacher saves the lesson to "Pearl", the
collection named for the student, and also to "Past Lessons", which stays as their archive. Editing, pruning or
studying a puzzle is the same puzzle in both places, and deleting it takes it out of both.

**5. Export (optional).** The last step offers **Export as SGF**: one multi-puzzle `.sgf` file of the new puzzles, in
order (see "Sharing"). It can be skipped, or done without saving to the library.

## Module: `src/core/sgf/lesson.ts` (pure)

```ts
interface Cut { node: SgfNode }                       // chosen by the teacher
interface BranchCut { child: SgfNode; keepCopy: boolean } // a fork's child made into its own section
interface Section { title: string; sgf: string }

placeLesson(sections: Section[], collections: (string | null)[], now?: number): { problems: Problem[]; links: CollectionLink[] } // null = root; first is the home, the rest are links
sectionsFor(root: SgfNode, cuts: SgfNode[], branches: BranchCut[], flipped?: boolean): Section[]
//   one section per cut: splitAt(root, cut) with every deeper cut's subtree pruned,
//   plus the part above the first cut (the opening) when it has moves
labelNode(node: SgfNode, label: 'correct' | 'wrong' | 'fine' | 'clear'): void
labelBelow(node: SgfNode, label: ...): void           // only unlabeled descendants
nextUnlabeled(root: SgfNode, from: SgfNode): SgfNode | null
suggestLabels(node: SgfNode): Map<SgfNode, 'correct' | 'wrong'>
unlabeledLeaves(root: SgfNode): SgfNode[]
```

`splitAt` is reused. The changes to it: a way to **stop at a cut** instead of copying everything below the node (a
`stopAt` set), and an `only` option that keeps a single child of the split node (for branch cut-off). A section that ends at a cut needs that node to be a leaf in the section, and the next
section starts from the same position, so each section stays a self-contained puzzle.

## Motion and sound

The jump to the next unlabeled branch must not feel choppy. When the target is far from the current node the board
does not cut straight to it:

- **Replay by dropping stones.** Find the common ancestor of the current and the target node. Stones of the old line
  past the ancestor lift away together (a quick fade, one frame group, not one by one). The target line's stones then
  **drop in move order**, each a short scale and fade-in (about 60 to 90 ms apart), and the selection lands on the
  target. Total time is capped (about 500 ms): a long line speeds up, and the first stones past the ancestor can appear
  at once so only the last few drop. Nothing waits on it: a key press during the animation finishes it and goes on, so
  fast labeling never queues up.
- **Cheap to draw.** Per "Responsiveness" in AGENTS.md: animate only the stones that change (opacity and scale on
  the native driver on a phone, CSS/`Animated` on the web), never re-parse the SGF or rebuild the whole board per frame,
  and keep the tree picture's `layout` memoized so it does not redraw during the drop.
- **Reduced motion.** If the system asks for reduced motion, the board jumps straight to the target and plays no cascade.
- **Muffled sound, no machine gun.** Today `playStone` (`src/ui/sound.ts`) has one player that it rewinds and plays
  at volume 0.6, so a stone every 70 ms would stutter and click. A new `playStoneCascade(count)` plans the sounds
  (`src/ui/stoneCascade.ts`, pure, tested):
  - at most 3 to 4 sounds for any number of stones: the first drop, the last drop and one or two spread between
    (so a 12-stone replay is a soft run, not 12 clicks);
  - volume well under the single-stone level (about 0.25 to 0.35), falling as the count grows, and a slightly lower
    pitch/rate if the player supports it, so it reads as muffled;
  - a minimum gap between sounds (about 90 ms) and a small pool of players so two sounds never cut each other off;
  - silent when the player's sound setting is off, and any audio failure is ignored, as in `playStone`.
    Normal single moves in Study and the Editor keep today's `playStone`.

## Sharing (no student changes)

- **Export as SGF** writes one multi-puzzle `.sgf` file with `exportManyText` (one game tree per section, in order, each
  with its title as `GN`). The file name is the lesson's collection name, which is what Import offers as `suggestName`.
- Same delivery as Export SGF today (`src/ui/exportSgf.ts`): browser download on web and desktop, share sheet on a phone.
- The teacher sends the file to the student outside the app (message, email, a shared drive: not the app's business).
- The student opens it in Import; because it holds several puzzles, Import asks for a collection name as it does for any
  multi-puzzle file. Nothing is nested.

Nothing in the file marks it a lesson, so there is nothing for an older app version to choke on.

## Tests

- `tests/sgf/lesson.test.ts`: sections from several cuts (nested cuts, a cut at a fork, flipped colors), labels written
  as `TE`/`BM` and read back by `isCorrectNode`/`isWrongNode`, `nextUnlabeled` order, `labelBelow` leaves existing labels.
- `tests/sgf/lesson.test.ts` also covers `placeLesson`: two collections give one puzzle per section (same ids) with the
  first as its home and the second as a link; none gives no puzzles; the root gives puzzles without a collection.
- `tests/progress/collection-links.test.ts`: `membersOf` (home plus linked, no duplicates), deleting a puzzle removes
  its links, `mergeCollectionLinks` (two devices), a rename carries its links, `orphansOf` (home here and linked
  nowhere else), and a delete keeps every puzzle that is linked elsewhere (home cleared) while Delete them removes only
  the orphans.
  `tests/web/collections.web.ts` gains a puzzle shown in two collections and the delete prompt (Delete them, Keep them,
  Cancel; no prompt when nothing is orphaned).
- `tests/sgf/lesson-export.test.ts`: the exported file round trips through `readPickedFile` + `makeEntries`: the same
  puzzles, titles and order; and a section chopped twice comes out flat.
- `tests/web/lessons.web.ts`: tree -> cut -> branch cut-off -> keyboard labeling -> sections -> export, end to end; add to the layout walk.
- `tests/ui/stoneCascade.test.ts`: the cascade planner (below) never schedules more than the allowed sounds, spaces them, and keeps volume under the single-stone level.

## Phases

1. `lesson.ts`, `splitAt` `stopAt`/`only`, and the pure `stoneCascade.ts` planner, with tests (no UI).
2. `teacherMode` setting; Create Lessons screen: cuts, branch cut-off and sections, then editing each in turn.
3. Quick labels and keyboard flow; smart defaults; the animated jump and cascade sound.
4. Collections by reference: `collectionLinks.v1`, `membersOf`, sync merge, Browse reading it (this part helps any
   collection, and can ship before the rest); then the collection step and SGF export.

## Open

- The links need `AGENTS.md` ("Collections") updated when built.
- Unlinking now syncs: see "Unlinking and sync" under Collections by reference. Left open: an unlink older than 90 days
  is forgotten, so a device that was offline that long may bring the link back; and an older app version that saves
  the links drops the marks, so unlinks made there do not sync.
- A plain cut at a fork keeps the fork as variations in one section (a fork is usually the exercise's alternatives);
  cutting a branch off is the explicit way to make one puzzle per branch. A "Cut off all branches here" shortcut at a
  fork would do the latter in one tap, and may be worth adding.
- Should Create Lessons also open straight from a game on Import, so a game with variations needs no puzzle first?
  New from game itself stays as is (one line of play).
- Where the cascade's sound level sits needs listening on a real phone and a laptop, not only a number in a test.
- Is the opening (moves before the first cut) a section, or dropped? Leaning to a toggle, on by default.
- Whether a teacher-recorded demo has move-by-move comments to carry along: they are kept as `C` already; check how a
  section with a long comment reads in Study.
- Desktop only for KataGo help in the Editor, as today; Create Lessons itself is cross-platform.
