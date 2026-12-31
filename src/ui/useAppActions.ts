import { useState } from 'react';
import { SAMPLES } from '../data/samples';
import type { Problem } from '../core/sgf/problem';
import {
  type Placement,
  addName,
  movePuzzles,
  pruneHidden,
  renameCollection as renameCollectionIn,
} from '../core/sgf/folders';
import { renameHidden, renameName, setHidden } from '../core/sgf/folders';
import {
  type CollectionLink,
  type LinkStamp,
  deleteCollectionPlan,
  mergeCollectionLinks,
  removePuzzleLinks,
  renameLinks,
  addLinks,
  removeLinks,
} from '../domain/progress/collectionLinks';
import { type Category, type LearningState, setCategoryMany } from '../domain/progress/learning';
import { type Attempt, type ProgressMap, recordAttempt } from '../domain/progress/skill';
import { addToNew, newLimit } from '../domain/study/newLearning';
import { isQuestion } from '../core/quiz/quiz';
import { type QuizCategory, mergeCategories, removePuzzles } from '../core/quiz/categories';
import { shareKey } from '../ogs/share';
import { readStudyMode } from '../core/sgf/studyMode';
import type { Settings } from '../domain/settings/types';
import type { Screen } from '../domain/nav/routes';
import {
  categoriesSlice,
  collectionLinksSlice,
  collectionsSlice,
  deletedSlice,
  josekiSlice,
  learningSlice,
  librarySlice,
  progressSlice,
  settingsSlice,
} from '../domain/sync/slices';
import type { AppActions, LessonState } from './screens/context';
import type { AppStore } from './useAppStore';

/** The time, for deletion markers (kept out of the component so that the render lint sees no impure call). */
const stamp = () => Date.now();

/** What the player's data looks like, typed (`AppStore.values` holds every slice under its field name). */
export interface Data {
  library: Problem[];
  progress: ProgressMap;
  settings: Settings;
  learning: LearningState;
  joseki: string[];
  collections: string[];
  categories: QuizCategory[];
  collectionLinks: CollectionLink[];
  deleted: Record<string, number>;
}

/**
 * Everything a screen may change (see `AppActions`), each saved as it happens. The screens never see the store or
 * `App`; they call these, and the slices do the saving.
 *  - `problems`: what the modes show (the library's puzzles that are not broken, and the samples)
 *  - `screen`, `go`, `back`, `swap`: where the player is, for the actions that end by moving on
 */
export function useAppActions(o: {
  app: AppStore;
  data: Data;
  problems: Problem[];
  screen: Screen;
  go: (s: Screen) => void;
  back: () => void;
  swap: (s: Screen) => void;
}) {
  const { app, data, problems, screen, go, back, swap } = o;
  const { library: custom, settings, joseki, collections, categories, collectionLinks, deleted } = data;
  const { set, update, get } = app;
  /**
   * Create Lessons: which step is showing and the sections between steps. It lives here because Create Lessons unmounts
   * while the Editor is open on a section ('edit') or while a section is chopped further ('chop').
   */
  const [lesson, setLesson] = useState<LessonState>({ stage: 'tree', flow: null });

  const linkStamp = (): LinkStamp => ({ at: stamp(), dev: app.deviceId.current });
  const updateLearning = (fn: (s: LearningState) => LearningState) => update(learningSlice, fn);
  const changeCollections = (names: string[]) => set(collectionsSlice, names);
  const changeQuizCategories = (next: QuizCategory[]) => set(categoriesSlice, next);
  const changeLinks = (next: CollectionLink[]) => set(collectionLinksSlice, next);
  const saveHidden = (hiddenCollections: string[]) =>
    void set(settingsSlice, { ...get(settingsSlice), hiddenCollections });

  const removeMany = async (ids: string[], tweak?: (list: Problem[]) => Problem[]) => {
    const drop = new Set(ids);
    const kept = custom.filter((c) => !drop.has(c.id));
    const next = tweak ? tweak(kept) : kept;
    const hidden = pruneHidden(settings.hiddenCollections, [...SAMPLES, ...next], collections);
    if (hidden.length !== settings.hiddenCollections.length) saveHidden(hidden);
    await set(librarySlice, next);
    const now = stamp();
    await set(deletedSlice, { ...deleted, ...Object.fromEntries(ids.map((id) => [id, now])) });
    const pruned = removePuzzles(categories, ids);
    if (pruned !== categories) await changeQuizCategories(pruned);
    const unlinked = removePuzzleLinks(collectionLinks, ids);
    if (unlinked !== collectionLinks) await changeLinks(unlinked);
  };

  const actions: Omit<AppActions, 'sendToOgs' | 'shareToOgs' | 'ogs'> = {
    record: (id: string, a: Attempt) => set(progressSlice, recordAttempt(get(progressSlice), id, a)),
    updateLearning,
    getLearning: () => get(learningSlice),
    setSettings: (next) => void set(settingsSlice, next),

    setJosekiMode: (id, on) => {
      const next = on ? (joseki.includes(id) ? joseki : [...joseki, id]) : joseki.filter((x) => x !== id);
      void set(josekiSlice, next);
    },
    toggleCategory: (id, cat: Category, on) => actions.toggleCategoryMany([id], cat, on),
    toggleCategoryMany: (ids, cat: Category, on) =>
      void updateLearning((s) => {
        if (cat !== 'new' || !on) return setCategoryMany(s, cat, ids, on);
        // New Learning takes no questions, and only as many puzzles as there is room for
        const playable = problems.filter((p) => !isQuestion(p)).map((p) => p.id);
        const add = ids.filter((id) => playable.includes(id));
        return addToNew(s, add, playable, newLimit(settings.newLimit));
      }),

    /** Mark a puzzle as broken (it leaves every mode), or as fixed. */
    setBroken: (id, on) =>
      set(
        librarySlice,
        custom.map((c) => (c.id === id ? { ...c, broken: on || undefined } : c)),
      ),
    removeMany: (ids) => removeMany(ids),

    saveProblem: async (p, draft) => {
      const editing = screen.name === 'editor' || screen.name === 'questionEditor';
      await actions.storeProblem(p, draft, editing && !screen.problem ? screen.into : undefined);
      back();
    },
    storeProblem: async (p, draft, into) => {
      const next = custom.some((c) => c.id === p.id)
        ? custom.map((c) => (c.id === p.id ? p : c))
        : [...custom, { ...p, ...into }];
      await set(librarySlice, next);
      // the editor writes the mode the puzzle has into its SGF: joseki mode follows it
      const josekiNow = readStudyMode(p.sgf) === 'joseki';
      if (josekiNow !== joseki.includes(p.id))
        await set(josekiSlice, josekiNow ? [...joseki, p.id] : joseki.filter((x) => x !== p.id));
      // merged, so that categories which arrived from another device while editing are kept
      if (draft) await changeQuizCategories(mergeCategories(categories, draft, deleted));
    },
    /** A puzzle made from a game is saved, then opened in the Editor (Back from there returns to the list). */
    saveAndEdit: async (made) => {
      const p = { ...made, mine: true, ...(screen.name === 'fromGame' ? screen.into : undefined) };
      await set(librarySlice, [...custom, p]);
      swap({ name: 'editor', problem: p });
    },
    addMany: async (items) => {
      await set(librarySlice, [...custom, ...items]);
      // a file that says it is a joseki starts with joseki mode on (the player can switch it off)
      const ids = items.filter((p) => readStudyMode(p.sgf) === 'joseki').map((p) => p.id);
      if (ids.length) await set(josekiSlice, [...joseki, ...ids]);
      back();
    },
    /** Create Lessons saved: the puzzles join the library and the links the other collections. Stays on the screen. */
    saveLesson: async (made, links) => {
      const ids = new Set(made.map((p) => p.id));
      await set(librarySlice, [...custom.filter((c) => !ids.has(c.id)), ...made]);
      let names = collections;
      for (const n of [...made.map((p) => p.collection), ...links.map((l) => l.name)]) if (n) names = addName(names, n);
      if (names !== collections) await changeCollections(names);
      if (links.length) await changeLinks(mergeCollectionLinks(collectionLinks, links));
    },
    openLessons: (problem) => {
      setLesson({ stage: 'tree', flow: null });
      go({ name: 'createLessons', problem });
    },
    setLesson,

    createCollection: (name) => void changeCollections(addName(collections, name)),
    moveToCollection: (id: string, to: Placement) => void set(librarySlice, movePuzzles(custom, [id], to)),
    /** Delete a collection. Puzzles linked into another collection are never deleted; `deleteOrphans` decides the rest. */
    deleteCollection: (name, deleteOrphans) =>
      void (async () => {
        const plan = deleteCollectionPlan(custom, collectionLinks, name, deleteOrphans, linkStamp());
        const clear = new Set(plan.clearHomeIds);
        await removeMany(plan.removeIds, (list) =>
          list.map((p) => (clear.has(p.id) ? { ...p, collection: undefined, folder: undefined } : p)),
        );
        await changeLinks(plan.links);
        await changeCollections(collections.filter((c) => c !== name));
        saveHidden(setHidden(settings.hiddenCollections, name, false));
      })(),
    renameCollection: (from, to) =>
      void (async () => {
        const next = renameCollectionIn(custom, from, to);
        if (to.trim() !== from) await changeLinks(renameLinks(collectionLinks, from, to.trim(), linkStamp()));
        saveHidden(renameHidden(settings.hiddenCollections, problems, from, to, collections));
        await set(librarySlice, next);
        await changeCollections(renameName(collections, from, to));
      })(),
    hideCollection: (name, hide) => saveHidden(setHidden(settings.hiddenCollections, name, hide)),
    addLinks: (name, ids) => void changeLinks(addLinks(collectionLinks, name, ids, linkStamp())),
    removeLinks: (name, ids) => void changeLinks(removeLinks(collectionLinks, name, ids, linkStamp())),
    linkStamp,
  };

  /** Puzzles taken from OGS in the background join the library; the screen stays as it is. */
  const addImported = async (items: Problem[]) => {
    await set(librarySlice, [...custom, ...items]);
  };

  /** A puzzle was sent to OGS: keep its id there, so the next send changes it. */
  const setOgsId = (id: string, ogsId: number) =>
    void set(
      librarySlice,
      custom.map((c) => (c.id === id ? { ...c, ogsId, ogsHash: shareKey(c) } : c)),
    );

  /** Puzzles of a shared collection are on OGS now: keep their ids and what was sent, so sharing again sends only changes. */
  const setOgsBatch = (sent: { id: string; ogsId: number; hash: string }[]) => {
    const byId = new Map(sent.map((s) => [s.id, s]));
    void set(
      librarySlice,
      custom.map((c) => {
        const s = byId.get(c.id);
        return s ? { ...c, ogsId: s.ogsId, ogsHash: s.hash } : c;
      }),
    );
  };

  /** The player says these puzzles are their own creations (the only ones that can be sent to OGS). */
  const markMine = (ids: string[]) =>
    void set(
      librarySlice,
      custom.map((c) => (ids.includes(c.id) ? { ...c, mine: true } : c)),
    );

  return { actions, lesson, setOgsId, setOgsBatch, markMine, addImported };
}
