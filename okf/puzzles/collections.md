---
type: Feature
title: 'Collections and soft links'
description: 'Collections, folders, hiding, and linking a puzzle into several collections by reference.'
tags: [collections, browse]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-27'
---

# Collections

A collection is a named folder of puzzles: `Problem.collection` is its name and `Problem.folder` a path below it
(`Part 1/Peep`). Importing two or more puzzles at once (a folder, a zip with folders, a file of several puzzles) first
asks the player for the collection's name (`ImportNaming`; "No collection" skips it). `suggestName` offers the name of the
picked folder, the archive, or the file that held several puzzles. With a collection open in Browse the import goes into that
one, and a **Folder** field offers the same name as a folder in it, below the folder that is open (`suggestFolder`; empty for
pasted text, or for several sources, which each get a folder of their own). An archive in a picked folder is a folder of it. The folders of a zip or
a picked folder (web: "Choose folder…") are kept. Browse (also as Add puzzles) shows collection chips, then the
folders inside the chosen one; Browse can rename, delete and hide a collection. **New collection** makes an empty one: the
names of made collections are stored (`collections.v1`, synced as `Snapshot.collections`), so they stay while empty.
With a collection chosen, With Settings > Fun extras on (the default), collections are books on a shelf (`Book.tsx`: a cover colored from the name, its title and count, the open one pulled out, a plank under each row); with it off they are plain buttons. "All puzzles" and the hidden-collections button stay buttons above the shelf. Tap, double tap and long press work as before.

**Import Puzzles ▾** sits next to **New ▾** at the top of Browse. It has two choices: **Local Puzzles** (only with a collection or folder open, to move puzzles into) shows the player's own puzzles to move in or out (built-in ones cannot
be moved), and **From OGS** opens the import screen on its OGS link. The **New ▾** button of Browse holds New puzzle, New question, New from game, New collection and Import SGF files. New puzzle, New from game and Import put their puzzles there; Browse comes back to it afterwards
(`place` on the browse screen). Hidden names are `Settings.hiddenCollections` (synced): Browse (and Add puzzles) leaves
them out, "All puzzles", Export mine and Move puzzles here included, until the "Hidden collections" chip is chosen.
Study modes are not affected. The logic is in `src/core/sgf/folders.ts`, tested in `tests/sgf/folders.test.ts` and
`tests/web/collections.web.ts`.

## Links by reference (soft links)

`Problem.collection` stays a puzzle's _home_; `collectionLinks.v1`
(`{ name, ids, updatedAt }[]`, `src/domain/progress/collectionLinks.ts`, synced as `Snapshot.collectionLinks`) holds the extra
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

## Sample puzzles

The built-in practice puzzles (`SAMPLES`, `builtin: true`) carry a **SAMPLE** stamp (`SampleStamp`: bottom left of a tile, top left of the board
in Study). Settings > Sample puzzles > Hide leaves them out of every list and mode (`Settings.hideSamples`; `everything` in `App.tsx` drops them
before anything else sees them, and nothing is deleted). Test: `tests/web/samples.web.ts`.
