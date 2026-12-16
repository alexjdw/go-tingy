import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { BackHandler, Platform, SafeAreaView, StatusBar as RNStatusBar } from 'react-native';
import { useFonts } from 'expo-font';

import { StatusBar } from 'expo-status-bar';

import { SAMPLES, type Problem } from './data/samples';

import { type Category, type LearningState, inCategory, setCategory, setCategoryMany } from './progress/learning';
import { type Attempt, type ProgressMap, recordAttempt } from './progress/skill';
import { takeBackStep } from './nav/backSteps';

import { depthOf, toDepth } from './nav/history';

import { canGoBack, current, pop, push, replace, reset, type Stack } from './nav/stack';

import { type Screen, parseRoute, resolveRoute, stripBase, titleFor, urlFor } from './nav/routes';

import {
  type CollectionLink,
  type LinkStamp,
  addLinks,
  deleteCollectionPlan,
  mergeCollectionLinks,
  removeLinks,
  removePuzzleLinks,
  renameLinks,
} from './progress/collectionLinks';

import { DEFAULT_SETTINGS, type Settings } from './settings/types';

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
} from './sync/slices';

import { useAppStore } from './ui/useAppStore';

import type { AppCtx } from './ui/screens/context';

import { renderScreen } from './ui/screens/registry';

import { applyTheme, theme, themed } from './ui/components/theme';

import { LookContext } from './ui/components/look';

import { SharedDefs } from './ui/components/BoardDefs';

import { type ThemeId, themeFor } from './ui/palettes';

import { surfaceFor } from './go/look';

import { type QuizCategory, mergeCategories, removePuzzles } from './quiz/categories';

import { fitsFormat, isQuestion } from './quiz/quiz';

import { useSync } from './ui/useSync';

import { FONT_FILES } from './ui/fonts';

import {
  type Placement,
  addName,
  movePuzzles,
  pruneHidden,
  renameCollection as renameCollectionIn,
  renameHidden,
  renameName,
  setHidden,
} from './sgf/folders';
import { type LessonFlow } from './sgf/lessonFlow';
import { getBridge } from './analysis/bridge';

import { OgsSend } from './ui/components/OgsSend';

import { OgsShare } from './ui/components/OgsShare';

import { type Shared, shareKey } from './ogs/share';

import { finishOgsLogin, ogsAvailable, ogsSession, signOutOgs, startOgsLogin } from './ui/ogsAuth';

/** The time, for deletion markers (kept out of the component so that the render lint sees no impure call). */
const stamp = () => Date.now();
/** Where the web app is hosted (`/repo` on GitHub Pages, nothing at a domain's root); see experiments.baseUrl. */
const BASE = process.env.EXPO_BASE_URL ?? '';
/** The screen the page's address names (read once, when the page loads); null for Home or an address that names none. */
const addressRoute = () =>
  Platform.OS === 'web' ? parseRoute(stripBase(window.location.pathname, BASE), window.location.search) : null;

export default function App() {
  // the app's font; the screen stays blank for the moment it takes to load (if it fails, the system font is used)
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  const [stack, setStack] = useState<Stack<Screen>>(() => reset<Screen>({ name: 'home' }));
  const stackRef = useRef(stack);
  useEffect(() => {
    stackRef.current = stack;
  }, [stack]);
  const screen = current(stack);
  const app = useAppStore();
  const { ready, set: setSlice, update: updateSlice, backup: backupSlice } = app;
  const {
    library: custom,
    progress,
    settings,
    learning,
    joseki,
    collections, // names of the collections the player made (they exist even while empty)
    categories, // quiz categories: ordered lists of puzzle ids (see src/quiz)
    collectionLinks, // puzzles linked into a collection other than their home (see src/progress/collectionLinks.ts)
    deleted, // puzzles the player deleted -> when, so the deletion reaches their other devices (see src/sync)
  } = app.values as {
    library: Problem[];
    progress: ProgressMap;
    settings: Settings;
    learning: LearningState;
    joseki: string[];
    collections: string[];
    categories: QuizCategory[];
    collectionLinks: CollectionLink[];
    deleted: Record<string, number>;
  };
  const linkStamp = (): LinkStamp => ({ at: stamp(), dev: app.deviceId.current });
  /**
   * Create Lessons: which step is showing and the sections between steps. It lives here because Create Lessons unmounts
   * while the Editor is open on a section ('edit') or while a section is chopped further ('chop').
   */
  const [lesson, setLesson] = useState<{ stage: 'tree' | 'edit' | 'chop' | 'place'; flow: LessonFlow | null }>({
    stage: 'tree',
    flow: null,
  });

  const go = useCallback((s: Screen) => setStack((st) => push(st, s)), []);
  // On the web the browser's history mirrors the stack, so Back is the browser's Back.
  const back = useCallback(() => {
    if (Platform.OS === 'web' && canGoBack(stackRef.current)) window.history.back();
    else setStack((st) => pop(st));
  }, []);
  /** Swap the current screen for another (used by the session end screen, so Back then returns home). */
  const swap = useCallback((s: Screen) => setStack((st) => replace(st, s)), []);

  // The Android back button goes back one screen; from the first screen it leaves the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (takeBackStep()) return true;
      if (!canGoBack(stackRef.current)) return false;
      setStack((st) => pop(st));
      return true;
    });
    return () => sub.remove();
  }, []);

  /** Change the learning state and save it. Returns the new state. */
  const updateLearning = useCallback(
    (fn: (s: LearningState) => LearningState) => updateSlice(learningSlice, fn),
    [updateSlice],
  );

  /** Snapshot the scores; done whenever a guided or timed run is left. */
  const backupLearning = useCallback(() => backupSlice(learningSlice), [backupSlice]);

  // Web: one history entry per screen; the browser's Back and Forward buttons move along the stack.
  const forwardRef = useRef<Screen[]>([]);
  const histDepth = useRef(1);
  /** the route the page was opened on, until the library has loaded and it can be turned into a screen */
  const landing = useRef(addressRoute());
  /** the address follows the screen only after a linked address has been opened (or found to name nothing) */
  /** the OGS account signed in on this tab (see ogsAuth.ts), a message about the last sign-in, and the puzzle being sent */
  const [ogsUser, setOgsUser] = useState<string | null>(() => ogsSession()?.username ?? null);
  const [ogsError, setOgsError] = useState('');
  const [sending, setSending] = useState<Problem | null>(null);
  /** a collection being shared on OGS: its name and the ids of its puzzles */
  const [sharing, setSharing] = useState<{ name: string; ids: string[] } | null>(null);
  const [addressed, setAddressed] = useState(Platform.OS !== 'web');
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    window.history.replaceState({ depth: 1 }, '');
    const onPop = (e: PopStateEvent) => {
      const before = stackRef.current;
      // a view open inside the screen is closed instead: return to the screen's history entry
      const gone = before.length - depthOf(e.state);
      if (gone > 0 && takeBackStep()) return window.history.go(gone);
      const next = toDepth({ stack: before, forward: forwardRef.current }, depthOf(e.state));
      forwardRef.current = [...next.forward];
      stackRef.current = next.stack;
      histDepth.current = next.stack.length;
      if (depthOf(e.state) !== next.stack.length) window.history.replaceState({ depth: next.stack.length }, '');
      const left = current(before);
      if (next.stack.length < before.length && left.name === 'skillbuilder') backupLearning();
      setStack(next.stack);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [backupLearning]);
  // the address and the tab's title follow the screen: a new screen is a new history entry
  useEffect(() => {
    if (Platform.OS !== 'web' || !addressed) return;
    const url = urlFor(current(stack), BASE);
    if (stack.length > histDepth.current) {
      forwardRef.current = []; // opening something new drops the screens ahead
      window.history.pushState({ depth: stack.length }, '', url);
    } else if (url !== window.location.pathname + window.location.search) {
      window.history.replaceState(window.history.state, '', url);
    }
    histDepth.current = stack.length;
    document.title = titleFor(current(stack));
  }, [stack, addressed]);
  // the manifest and icon are found from the app's base path, since the page may be at any depth under it
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    for (const [rel, file] of [
      ['manifest', 'manifest.json'],
      ['apple-touch-icon', 'apple-touch-icon.png'],
    ]) {
      const link = document.createElement('link');
      link.rel = rel;
      link.href = `${BASE}/${file}`;
      document.head.appendChild(link);
    }
  }, []);

  const record = useCallback(
    async (id: string, a: Attempt): Promise<void> => {
      await setSlice(progressSlice, recordAttempt(progress, id, a));
    },
    [progress, setSlice],
  );

  /** The desktop app (it has the KataGo bridge): splitting a puzzle is offered there. */
  const desktop = useMemo(() => getBridge() !== null, []);

  // what screens get to see; `custom` keeps everything, so that hiding an entry never deletes it
  const everything = useMemo(
    () => [...(settings.hideSamples ? [] : SAMPLES), ...custom.filter(fitsFormat)],
    [custom, settings.hideSamples],
  );
  /** the puzzles marked as broken: in no mode, only in Settings > Review broken */
  const broken = everything.filter((p) => p.broken);
  const problems = broken.length ? everything.filter((p) => !p.broken) : everything;

  // A linked address opens its screen on top of Home, so that Back goes somewhere (an address naming nothing, or a
  // puzzle that is gone, shows Home).
  useEffect(() => {
    if (!ready || addressed) return;
    const route = landing.current;
    landing.current = null;
    if (route?.name === 'ogsCallback') {
      finishOgsLogin(window.location.search)
        .then((s) => setOgsUser(s.username))
        .catch((e: Error) => setOgsError(e.message));
    }
    const target = route && route.name !== 'home' ? resolveRoute(route, everything) : null;
    if (target) {
      window.history.replaceState({ depth: 1 }, '', urlFor({ name: 'home' }, BASE));
      stackRef.current = [{ name: 'home' }, target];
      setStack(stackRef.current);
    }
    setAddressed(true);
  }, [ready, addressed, everything]);
  /** Mark a puzzle as broken (it leaves every mode), or as fixed. */
  const setBroken = async (id: string, on: boolean) => {
    const next = custom.map((c) => (c.id === id ? { ...c, broken: on || undefined } : c));
    await app.set(librarySlice, next);
  };

  /** A puzzle was sent to OGS: keep its id there, so the next send changes it. */
  const setOgsId = async (id: string, ogsId: number) => {
    const next = custom.map((c) => (c.id === id ? { ...c, ogsId, ogsHash: shareKey(c) } : c));
    await app.set(librarySlice, next);
  };

  /** Puzzles of a shared collection are on OGS now: keep their ids and what was sent, so sharing again sends only changes. */
  const setOgsBatch = async (sent: Shared[]) => {
    const byId = new Map(sent.map((s) => [s.id, s]));
    const next = custom.map((c) => {
      const s = byId.get(c.id);
      return s ? { ...c, ogsId: s.ogsId, ogsHash: s.hash } : c;
    });
    await app.set(librarySlice, next);
  };

  const saveProblem = async (p: Problem, draft?: QuizCategory[]) => {
    const editing = screen.name === 'editor' || screen.name === 'questionEditor';
    const into = editing && !screen.problem ? screen.into : undefined;
    const next = custom.some((c) => c.id === p.id)
      ? custom.map((c) => (c.id === p.id ? p : c))
      : [...custom, { ...p, ...into }];
    await app.set(librarySlice, next);
    // merged, so that categories which arrived from another device while editing are kept
    if (draft) await changeQuizCategories(mergeCategories(categories, draft, deleted));
    back();
  };

  /** A puzzle made from a game is saved, then opened in the Editor (Back from there returns to the list). */
  const saveAndEdit = async (made: Problem) => {
    const p = { ...made, ...(screen.name === 'fromGame' ? screen.into : undefined) };
    const next = [...custom, p];
    await app.set(librarySlice, next);
    swap({ name: 'editor', problem: p });
  };

  const addMany = async (items: Problem[]) => {
    const next = [...custom, ...items];
    await app.set(librarySlice, next);
    back();
  };

  /** Create Lessons saved: the puzzles join the library and the links the other collections. Stays on the screen. */
  const saveLesson = async (made: Problem[], links: CollectionLink[]) => {
    const ids = new Set(made.map((p) => p.id));
    const next = [...custom.filter((c) => !ids.has(c.id)), ...made];
    await app.set(librarySlice, next);
    let names = collections;
    for (const n of [...made.map((p) => p.collection), ...links.map((l) => l.name)]) if (n) names = addName(names, n);
    if (names !== collections) await changeCollections(names);
    if (links.length) await changeLinks(mergeCollectionLinks(collectionLinks, links));
  };

  const openLessons = (problem: Problem) => {
    setLesson({ stage: 'tree', flow: null });
    go({ name: 'createLessons', problem });
  };

  const saveHidden = (hiddenCollections: string[]) => {
    void app.set(settingsSlice, { ...app.get(settingsSlice), hiddenCollections });
  };

  const changeCollections = async (names: string[]) => {
    await app.set(collectionsSlice, names);
  };

  const changeQuizCategories = async (next: QuizCategory[]) => {
    await app.set(categoriesSlice, next);
  };

  const changeLinks = async (next: CollectionLink[]) => {
    await app.set(collectionLinksSlice, next);
  };

  const renameCollection = async (from: string, to: string) => {
    const next = renameCollectionIn(custom, from, to);
    if (to.trim() !== from) await changeLinks(renameLinks(collectionLinks, from, to.trim(), linkStamp()));
    saveHidden(renameHidden(settings.hiddenCollections, problems, from, to, collections));
    await app.set(librarySlice, next);
    await changeCollections(renameName(collections, from, to));
  };

  const moveToCollection = async (id: string, to: Placement) => {
    const next = movePuzzles(custom, [id], to);
    await app.set(librarySlice, next);
  };

  /** Delete a collection. Puzzles linked into another collection are never deleted; `deleteOrphans` decides the rest. */
  const deleteCollection = async (name: string, deleteOrphans: boolean) => {
    const plan = deleteCollectionPlan(custom, collectionLinks, name, deleteOrphans, linkStamp());
    const clear = new Set(plan.clearHomeIds);
    await removeMany(plan.removeIds, (list) =>
      list.map((p) => (clear.has(p.id) ? { ...p, collection: undefined, folder: undefined } : p)),
    );
    await changeLinks(plan.links);
    await changeCollections(collections.filter((c) => c !== name));
    saveHidden(setHidden(settings.hiddenCollections, name, false));
  };

  const removeMany = async (ids: string[], tweak?: (list: Problem[]) => Problem[]) => {
    const drop = new Set(ids);
    const kept = custom.filter((c) => !drop.has(c.id));
    const next = tweak ? tweak(kept) : kept;
    const hidden = pruneHidden(settings.hiddenCollections, [...SAMPLES, ...next], collections);
    if (hidden.length !== settings.hiddenCollections.length) saveHidden(hidden);
    await app.set(librarySlice, next);
    const now = stamp();
    const marks = { ...deleted, ...Object.fromEntries(ids.map((id) => [id, now])) };
    await app.set(deletedSlice, marks);
    const pruned = removePuzzles(categories, ids);
    if (pruned !== categories) await changeQuizCategories(pruned);
    const unlinked = removePuzzleLinks(collectionLinks, ids);
    if (unlinked !== collectionLinks) await changeLinks(unlinked);
  };

  // Keep the player's data in step with their Google Drive (web only; see src/sync and src/ui/useSync.ts).
  const sync = useSync({
    ready,
    busy: screen.name === 'study' || screen.name === 'skillbuilder' || screen.name === 'quiz',
    getContent: app.content,
    apply: app.apply,
    version: app.values,
  });

  /** Mark or unmark a puzzle as joseki; the app remembers it. */
  const setJosekiMode = (id: string, on: boolean) => {
    const next = on ? (joseki.includes(id) ? joseki : [...joseki, id]) : joseki.filter((x) => x !== id);
    void app.set(josekiSlice, next);
  };

  const toggleCategory = (id: string, cat: Category, on: boolean) => updateLearning((s) => setCategory(s, cat, id, on));
  const toggleCategoryMany = (ids: string[], cat: Category, on: boolean) =>
    updateLearning((s) => setCategoryMany(s, cat, ids, on));

  // A new theme remounts the screen so that everything is drawn in it. That would lose what is being typed or played,
  // so a theme that arrives meanwhile (from another device) waits until the player is somewhere safe.
  const [shownTheme, setShownTheme] = useState<ThemeId>(DEFAULT_SETTINGS.theme);
  const safeToRepaint = ['home', 'settings', 'browse', 'skillbuilder'].includes(screen.name);
  if (ready && safeToRepaint && settings.theme !== shownTheme) setShownTheme(settings.theme);
  applyTheme(shownTheme);
  const colors = themeFor(shownTheme);
  const look = useMemo(
    () => ({
      surface: surfaceFor(settings.board, themeFor(shownTheme).surface),
      stones: settings.stones === 'flat' ? ('flat' as const) : ('shell' as const),
    }),
    [settings.board, settings.stones, shownTheme],
  );
  // on the web the page around the app takes the theme's background too
  useEffect(() => {
    if (Platform.OS === 'web') document.body.style.backgroundColor = themeFor(shownTheme).colors.bg;
  }, [shownTheme]);

  if (!ready || (!fontsLoaded && !fontError)) return <SafeAreaView style={styles.root} />;

  const spacedMembers = problems.filter((p) => inCategory(learning, 'spaced', p.id));

  const ctx: AppCtx = {
    data: {
      problems,
      broken,
      spaced: spacedMembers,
      progress,
      learning,
      settings,
      joseki,
      collections,
      categories,
      collectionLinks,
      desktop,
      lesson,
    },
    nav: { go, back, swap },
    act: {
      record,
      updateLearning,
      getLearning: () => app.get(learningSlice),
      setSettings: (next) => void app.set(settingsSlice, next),
      setJosekiMode,
      toggleCategory,
      toggleCategoryMany,
      setBroken,
      removeMany: (ids) => removeMany(ids),
      saveProblem,
      saveAndEdit,
      addMany,
      saveLesson,
      openLessons,
      setLesson,
      createCollection: (name) => void changeCollections(addName(collections, name)),
      moveToCollection: (id, to) => void moveToCollection(id, to),
      deleteCollection: (name, deleteOrphans) => void deleteCollection(name, deleteOrphans),
      renameCollection: (from, to) => void renameCollection(from, to),
      hideCollection: (name, hide) => saveHidden(setHidden(settings.hiddenCollections, name, hide)),
      addLinks: (name, ids) => void changeLinks(addLinks(collectionLinks, name, ids, linkStamp())),
      removeLinks: (name, ids) => void changeLinks(removeLinks(collectionLinks, name, ids, linkStamp())),
      linkStamp,
      ...(ogsAvailable && {
        sendToOgs: (p: Problem) => {
          if (ogsSession()) setSending(p);
          else void startOgsLogin();
        },
        shareToOgs: (name: string, ids: string[]) => {
          if (ogsSession()) setSharing({ name, ids });
          else void startOgsLogin();
        },
        ogs: {
          user: ogsUser,
          error: ogsError,
          signIn: () => void startOgsLogin(),
          signOut: () => {
            void signOutOgs();
            setOgsUser(null);
          },
        },
      }),
    },
    sync,
  };

  return (
    <LookContext.Provider value={look}>
      <SafeAreaView style={styles.root}>
        <StatusBar style={colors.light ? 'dark' : 'light'} />
        <SharedDefs />
        <Fragment key={shownTheme}>{renderScreen(screen, ctx)}</Fragment>
        {sharing && ogsSession() ? (
          <OgsShare
            name={sharing.name}
            puzzles={custom.filter((p) => sharing.ids.includes(p.id) && !isQuestion(p) && !p.broken && !p.builtin)}
            session={ogsSession()!}
            onSent={(sent) => void setOgsBatch(sent)}
            onClose={() => setSharing(null)}
          />
        ) : null}
        {sending && ogsSession() ? (
          <OgsSend
            problem={sending}
            session={ogsSession()!}
            onSent={(id) => void setOgsId(sending.id, id)}
            onClose={() => setSending(null)}
          />
        ) : null}
      </SafeAreaView>
    </LookContext.Provider>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: theme.bg, paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight : 0 },
}));
