---
type: Component
title: 'Study engine'
description: 'StudyEngine behavior: modes, color flip, opponent reply, explore, tree.'
tags: [study, engine]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-28'
---

# Study engine (`src/domain/study/engine.ts`)

Modes: guided (shows the book move; also used for the time-up answer in [Skillbuilder](/study/skillbuilder.md)), unguided and
explore. Letters (LB) on a puzzle only force a choice when one of them is a correct branch (`choicePoints`); otherwise they just
explain. A move marked `GFEND` solves the puzzle although the tree goes on, and Explore shows the rest
([SGF format](/puzzles/sgf-format.md)). A correct end node with eye marks holds the line unsolved: see [Diagram the situation](/puzzles/diagram-eyes.md).

## The opponent's reply

`StudyEngine.play(p)` plays the opponent's reply at once; `play(p, { deferReply: true })` leaves it waiting
(`replyPending`) and `playReply()` plays it. `Study` defers it and wait `REPLY_DELAY_MS` (200 ms,
`src/domain/study/engine.ts`) so the reply is seen coming, with its own stone sound; the player cannot move meanwhile, and
`undo()` / `reset()` drop a reply that was still waiting. Tests:
`tests/study/reply-delay.test.ts`.

## Explore mode and the tree

In explore mode `StudyEngine` walks the tree: `back()` (the parent; after leaving the book, the previous position),
`forward()` (`preferredChild` in `src/domain/study/lines.ts`: a branch leading to a correct move, else one not leading only to
failure, else the first) and `jumpTo(node)`. The left/right arrow keys (`useArrowKeys`, web only) and the tree picture
(`TreeView`, tap a move) use them; the Editor's move tree has the same picture and keys, and New from game's "Choose the moves" step steps one move with them. `TreeView` redraws only when
its `layout` changes, so callers memoize the layout (`treeSignature` tells an in-place edited tree apart) and pass a
stable `onSelect`. Tests: `tests/study/explore-walk.test.ts`, `tests/web/tree.web.ts`.

## Hint button (Solve mode)

A player who does not know the answer ends up tapping all around the board, so Solve mode (not paper mode;
[Skillbuilder](/study/skillbuilder.md) and spaced repetition included) has a "Get hint" button, greyed out (its hover tooltip counts the seconds down) until `HINT_DELAY_S` (30 s,
`src/domain/study/hint.ts`) of working on the puzzle. Asking puts the green dots (the same ones as Hints mode, `bookMoves`)
on the next good moves, for as long as the position stays the same. The first hint of an attempt counts as one mistake
(`takeHint`), so the solve is not a clean one; Restart starts the wait again. The wait and the dots are `useHint`
(`src/ui/screens/useHint.ts`); the button is `HintButton`. Tests: `tests/study/hint.test.ts`, `tests/web/hint.web.ts`.

## Color flip

Whether a puzzle is shown with its colors flipped is decided once, when it opens (`chooseFlip` in `src/domain/study/engine.ts`), and then
kept: the engine remembers it across a reset, and the study screen (`Screen.flipped` in `App.tsx`) carries it across
Hints / Solve / Explore (Study is remounted when the mode changes). Explore shows the same colors as solving. A puzzle
opened again gets a new draw. `tests/web/flip.web.ts` covers it.

**How a puzzle is studied** is one `StudyContext` (`src/domain/study/context.ts`), passed to `Study` as `context`: `browse` (switch mode, joseki, split on
desktop, mark as broken), `session` (spaced repetition: position, Skip/Next, records the attempt), `skillbuilder` (reports the speed) or `answer` (time
ran out: the book line, nothing recorded). Each kind carries only what it uses, so a combination nobody meant does not compile
(`tests/study/context.test.ts`). To add a way of studying, add a kind there; `Study` reads it at the top of the component.

## Fireworks

When Settings > Fireworks is on (`Settings.fireworks`, off by default) and a puzzle is solved (not in explore mode), `Fireworks` (`src/ui/components/Fireworks.tsx`) sets off three bursts of sparks for about two seconds. It is the first child of the Study screen's content, so the board, its stones, the stamps and the text are all painted over it: it can never cover them, and it never takes a tap (`pointerEvents="none"`), so solving carries on as usual. It plays nothing when the device asks for reduced motion, or when Settings > Fun extras is off (`Settings.fun`, read with `useFun()` from `src/ui/fun.ts`; that switch also turns off the emoji and pill shapes of the collection buttons). Test: `tests/web/fireworks.web.ts` (checks that no point of the board is covered).
