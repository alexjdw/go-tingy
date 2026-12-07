# Plan: quiz questions

Multiple choice questions that show go positions, for things like vocabulary ("Which of these shows a deep
invasion?"). Branch: `quiz-questions`.

## Scope

- Questions live in **Browse**, with a filter to show them.
- **Categories** (such as "Attachments") are optional, and are in the data and in the create process only. There are
  no category screens, chips or study actions yet; later work builds on the data.
- A category keeps its items in order of difficulty, easiest first. The order can be changed in the editor. Nothing
  locks or reorders study because of it yet.
- **Guided learning is on hold:** questions can't be added to it for now.

## Data

```ts
// A position is a setup-only SGF: board size, open edges, stones, marks, arrows and territory
interface Choice {
  id: string;
  text?: string;
  position?: string;
  correct?: true;
}

interface Quiz {
  prompt: string;
  choices: Choice[]; // at least 2, each with text, a position or both; at least 1 correct
  explanation?: string; // shown with the answer
}

interface Problem {
  /* as today */ quiz?: Quiz;
} // present = multiple choice

interface QuizCategory {
  id: string;
  name: string;
  items: string[]; // problem ids (questions or tsumego), easiest first
  updatedAt: number;
}
```

- A question is a `Problem`, so library storage, ids, deletion, sync and the study lists work as for puzzles. Its `sgf`
  holds the main position; an empty value means no board above the choices.
- Categories only reference puzzles by id, so one puzzle can be in many and its progress is shared with the library.
  They are separate from collections.
- Categories are stored as `categories.v1` and added to the sync snapshot (optional field, so older data still parses).
  Per category the copy changed later wins. Categories made under one name on two devices are joined.
- Deleting a puzzle takes it out of every category, here at once and on other devices through the `deleted` markers.
  Pruning does not count as a change to the category, so it never overrides an order chosen elsewhere. An id with no
  puzzle is skipped when a category is read.

## Answering

- Prompt, main board if there is one, then the choices: board choices in a two-column grid on a phone, text choices as
  full-width buttons.
- **Select all that apply:** tap choices to pick them, then Submit. The answer is right only when exactly the correct
  ones are picked. Each choice then shows as rightly picked, missed or wrongly picked, with the explanation and Next.
- Colors are never flipped (a prompt may say "Black"). Choices keep the author's order.
- From Browse: no timer, records nothing.
- Spaced repetition: an ordinary attempt with 30 seconds as par.

## Guided learning (on hold)

Idea to come back to: 30 seconds, then the answer is shown; mastery steps instead of free moves and timed runs.

## Creating and editing

- Browse: **New question**; the + menu of a question tile has Edit and Delete.
- Question editor: a walkthrough that starts with the optional main position, then the prompt, choices (text, position, correct toggle, reorder, remove),
  explanation, preview. Save says what is missing.
- Category in the editor: pick one or type a new name. A list of its items with Easier / Harder buttons sets this
  question's place; a new one goes at the end (hardest). The puzzle editor gets the same optional category field.
- Position editor: board size, stone and mark tools taken out of `Editor.tsx` into a shared component, plus "Copy from
  a puzzle" and "Duplicate choice position".
- Copying takes only the part of the board the puzzle shows (the cut sides drawn open), or the whole board.
- Back (Android or browser) in the position editor or the picker returns to the question (`src/nav/backSteps.ts`).

## Status

Steps built: data layer; existing screens (Browse button and filter, tiles, menus, stats); answering view and spaced
sessions; position editor, question editor and category field; browser tests.

Known gaps:

- Joining same-named categories can bring back a puzzle that was taken out on one device before the two first synced.
- Not tried on any phone, simulator or emulator.

Later: guided learning, category screens (renaming, deleting), importing and exporting for sharing, built-in starter
quizzes.
