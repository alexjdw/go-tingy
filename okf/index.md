---
okf_version: '0.3'
title: 'Go Flashcards project knowledge'
description: 'What the Go Flashcards app does and the rules for changing it, for agents and contributors.'
---

# Architecture

- [Popups and overlays](architecture/overlays.md) - Every popup is a Modal; zIndex is banned, and why.
- [Navigation and screens](architecture/navigation.md) - Own nav stack, three Home modes, browser history.
- [Project layout and purity rules](architecture/project-layout.md) - Where code lives; pure TS folders.
- [Target structure (proposal)](architecture/target.md) - Planned libraries and app split; one lint fence.
- [Error reports](architecture/error-reports.md) - Catching errors, and the GitHub issue a player can open.
- [Themes, boards and stones](architecture/themes-and-boards.md) - Themed styles, look settings, cheap boards.

# Study

- [New Learning](study/new-learning.md) - Green dots taken away, then time trials.
- [Skillbuilder](study/skillbuilder.md) - Timed practice replacing guided learning.
- [Spaced repetition](study/spaced-repetition.md) - Review sessions and pruning.
- [Joseki mode](study/joseki.md) - Play a puzzle from both sides.
- [Paper mode](study/paper-mode.md) - Solve a still diagram and self-rate.
- [Study engine](study/study-engine.md) - Modes, opponent reply, explore, color flip.

# Puzzles and the Editor

- [Collections and soft links](puzzles/collections.md) - Folders, hiding, linking by reference.
- [OGS import and export](puzzles/ogs.md) - Take puzzles from online-go.com by link; send your own there.
- [Broken puzzles](puzzles/broken-puzzles.md) - Mark a puzzle as not correct; review them in Settings.
- [Diagram the situation (eyes)](puzzles/diagram-eyes.md) - Eye marks, areas and the solving stage.
- [Marks, labels, arrows and territory](puzzles/marks-and-graphics.md) - Editor markup and GFX.
- [SGF format](puzzles/sgf-format.md) - Properties the app reads and writes, private ones, cleaning on import.
- [Puzzle hash (sgfHash)](puzzles/sgf-hash.md) - Canonical hash for duplicates.
- [Exporting a puzzle](puzzles/export-sgf.md) - Export SGF from the + menu.
- [Quiz questions](puzzles/quiz-questions.md) - Multiple choice questions.
- [Teacher lessons](puzzles/teacher-lessons.md) - Create Lessons flow.
- [Leaving an editor](editor/discard-changes.md) - The Discard changes guard; Undo (Ctrl+Z); Ctrl+E while studying.
- [Insert mode](editor/insert-mode.md) - Moves go between the current move and the ones after it.

# Sync

- [Cloud sync and the web app](sync/cloud-sync.md) - Google Drive sync, GitHub Pages.

# Desktop and releases

- [Desktop shell](desktop/desktop-shell.md) - Electron around the web export; builds.
- [KataGo setup](desktop/katago-setup.md) - Finding and installing KataGo.
- [Splitting a puzzle and KataGo help](desktop/split-puzzle.md) - Split off here; refutation bar.
- [APK updates](desktop/apk-updates.md) - Update banner and APK versioning.

# Process

- [Testing and checks](process/testing.md) - npm run check, targeted browser tests.
- [Responsiveness](process/performance.md) - Never stall or lag.
- [Working rules for this repo](process/conventions.md) - Commit, content and Expo rules; copyrighted puzzles.
