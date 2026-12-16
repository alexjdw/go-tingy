import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, SafeAreaView, StatusBar as RNStatusBar, View } from 'react-native';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { SAMPLES, type Problem } from './data/samples';
import {
  type Category,
  type LearningState,
  emptyLearningState,
  inCategory,
  isDueNow,
  setCategory,
  setCategoryMany,
} from './progress/learning';
import { type Attempt, type ProgressMap, computeSkill, recordAttempt } from './progress/skill';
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
import {
  loadCategories,
  loadCollectionLinks,
  loadDeviceId,
  loadCollections,
  saveCollectionLinks,
  loadJoseki,
  loadLibrary,
  loadProgress,
  saveCategories,
  saveCollections,
  saveJoseki,
  saveLibrary,
  saveProgress,
} from './storage/persistence';
import { asyncKv } from './storage/asyncKv';
import { createLearningStore } from './storage/learning';
import { DEFAULT_SETTINGS, type Settings, loadSettings, saveSettings } from './storage/settings';
import { loadDeleted, saveDeleted } from './storage/syncState';
import type { Snapshot } from './sync/snapshot';
import { Btn, applyTheme, theme, themed } from './ui/components/theme';
import { LookContext } from './ui/components/look';
import { SharedDefs } from './ui/components/BoardDefs';
import { type ThemeId, themeFor } from './ui/palettes';
import { surfaceFor } from './go/look';
import { type QuizCategory, mergeCategories, removePuzzles } from './quiz/categories';
import { fitsFormat, isQuestion } from './quiz/quiz';
import { QuestionEditor } from './ui/screens/QuestionEditor';
import { QuizScreen } from './ui/screens/QuizScreen';
import { useSync } from './ui/useSync';
import { Browse } from './ui/screens/Browse';
import { Editor } from './ui/screens/Editor';
import { FONT_FILES } from './ui/fonts';
import { FromGame } from './ui/screens/FromGame';
import { Home } from './ui/screens/Home';
import {
  type Placement,
  addName,
  collectionsOf,
  movePuzzles,
  pruneHidden,
  renameCollection as renameCollectionIn,
  renameHidden,
  renameName,
  setHidden,
} from './sgf/folders';
import { ImportScreen } from './ui/screens/ImportScreen';
import { CreateLessons } from './ui/screens/CreateLessons';
import {
  type LessonFlow,
  back as flowBack,
  canGoBack as flowCanGoBack,
  currentItem,
  isDone,
  position,
  replaceSection,
  saveAndNext,
  skip as flowSkip,
} from './sgf/lessonFlow';
import { Text } from './ui/components/AppText';
import { SkillbuilderScreen } from './ui/screens/SkillbuilderScreen';
import { Prune } from './ui/screens/Prune';
import { SessionScreen } from './ui/screens/SessionScreen';
import { AboutScreen } from './ui/screens/AboutScreen';
import { BrokenScreen } from './ui/screens/BrokenScreen';
import { SettingsScreen } from './ui/screens/SettingsScreen';
import { Study } from './ui/screens/Study';
import { getBridge } from './analysis/bridge';
import { OgsSend } from './ui/components/OgsSend';
import { OgsShare } from './ui/components/OgsShare';
import { type Shared, shareKey } from './ogs/share';
import { finishOgsLogin, ogsAvailable, ogsSession, signOutOgs, startOgsLogin } from './ui/ogsAuth';

const learningStore = createLearningStore(asyncKv);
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
  const [custom, setCustom] = useState<Problem[]>([]);
  const [progress, setProgress] = useState<ProgressMap>({});
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [learning, setLearning] = useState<LearningState>(emptyLearningState());
  const [joseki, setJoseki] = useState<string[]>([]);
  /** names of the collections the player made (they exist even while empty) */
  const [collections, setCollections] = useState<string[]>([]);
  /** quiz categories: ordered lists of puzzle ids (see src/quiz) */
  const [categories, setCategories] = useState<QuizCategory[]>([]);
  /** puzzles linked into a collection other than their home (see src/progress/collectionLinks.ts) */
  const [collectionLinks, setCollectionLinks] = useState<CollectionLink[]>([]);
  /** this install's id (`device.v1`): settles which of two devices' link changes is later */
  const deviceRef = useRef('');
  const linkStamp = (): LinkStamp => ({ at: stamp(), dev: deviceRef.current });
  /** puzzles the player deleted -> when, so the deletion reaches their other devices (see src/sync) */
  const [deleted, setDeleted] = useState<Record<string, number>>({});
  const [ready, setReady] = useState(false);
  // the latest learning state, so several updates in one event see each other
  const learningRef = useRef(learning);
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

  useEffect(() => {
    // everything is loaded before the app is ready (a sync must never see half-loaded data)
    void Promise.all([
      loadLibrary().then(setCustom),
      loadProgress().then(setProgress),
      loadSettings().then(setSettings),
      loadJoseki().then(setJoseki),
      loadCollections().then(setCollections),
      loadCategories().then(setCategories),
      loadCollectionLinks().then(setCollectionLinks),
      loadDeviceId().then((id) => (deviceRef.current = id)),
      loadDeleted().then(setDeleted),
      // the saved state, or the newest backup if it is missing or damaged
      learningStore.load().then(({ state }) => {
        learningRef.current = state;
        setLearning(state);
      }),
    ]).then(() => setReady(true));
  }, []);

  /** Change the learning state and save it. Returns the new state. */
  const updateLearning = useCallback((fn: (s: LearningState) => LearningState) => {
    const next = fn(learningRef.current);
    learningRef.current = next;
    setLearning(next);
    void learningStore.save(next);
    return next;
  }, []);

  /** Snapshot the scores; done whenever a guided or timed run is left. */
  const backupLearning = useCallback(() => void learningStore.backup(learningRef.current), []);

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
      const next = recordAttempt(progress, id, a);
      setProgress(next);
      await saveProgress(next);
    },
    [progress],
  );

  /** The desktop app (it has the KataGo bridge): splitting a puzzle is offered there. */
  const desktop = useMemo(() => getBridge() !== null, []);

  // what screens get to see; `custom` keeps everything, so that hiding an entry never deletes it
  const everything = useMemo(() => [...SAMPLES, ...custom.filter(fitsFormat)], [custom]);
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
    setCustom(next);
    await saveLibrary(next);
  };

  /** A puzzle was sent to OGS: keep its id there, so the next send changes it. */
  const setOgsId = async (id: string, ogsId: number) => {
    const next = custom.map((c) => (c.id === id ? { ...c, ogsId, ogsHash: shareKey(c) } : c));
    setCustom(next);
    await saveLibrary(next);
  };

  /** Puzzles of a shared collection are on OGS now: keep their ids and what was sent, so sharing again sends only changes. */
  const setOgsBatch = async (sent: Shared[]) => {
    const byId = new Map(sent.map((s) => [s.id, s]));
    const next = custom.map((c) => {
      const s = byId.get(c.id);
      return s ? { ...c, ogsId: s.ogsId, ogsHash: s.hash } : c;
    });
    setCustom(next);
    await saveLibrary(next);
  };

  const saveProblem = async (p: Problem, draft?: QuizCategory[]) => {
    const editing = screen.name === 'editor' || screen.name === 'questionEditor';
    const into = editing && !screen.problem ? screen.into : undefined;
    const next = custom.some((c) => c.id === p.id)
      ? custom.map((c) => (c.id === p.id ? p : c))
      : [...custom, { ...p, ...into }];
    setCustom(next);
    await saveLibrary(next);
    // merged, so that categories which arrived from another device while editing are kept
    if (draft) await changeQuizCategories(mergeCategories(categories, draft, deleted));
    back();
  };

  /** A puzzle made from a game is saved, then opened in the Editor (Back from there returns to the list). */
  const saveAndEdit = async (made: Problem) => {
    const p = { ...made, ...(screen.name === 'fromGame' ? screen.into : undefined) };
    const next = [...custom, p];
    setCustom(next);
    await saveLibrary(next);
    swap({ name: 'editor', problem: p });
  };

  const addMany = async (items: Problem[]) => {
    const next = [...custom, ...items];
    setCustom(next);
    await saveLibrary(next);
    back();
  };

  /** Create Lessons saved: the puzzles join the library and the links the other collections. Stays on the screen. */
  const saveLesson = async (made: Problem[], links: CollectionLink[]) => {
    const ids = new Set(made.map((p) => p.id));
    const next = [...custom.filter((c) => !ids.has(c.id)), ...made];
    setCustom(next);
    await saveLibrary(next);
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
    const next = { ...settings, hiddenCollections };
    setSettings(next);
    void saveSettings(next);
  };

  const changeCollections = async (names: string[]) => {
    setCollections(names);
    await saveCollections(names);
  };

  const changeQuizCategories = async (next: QuizCategory[]) => {
    setCategories(next);
    await saveCategories(next);
  };

  const changeLinks = async (next: CollectionLink[]) => {
    setCollectionLinks(next);
    await saveCollectionLinks(next);
  };

  const renameCollection = async (from: string, to: string) => {
    const next = renameCollectionIn(custom, from, to);
    setCustom(next);
    if (to.trim() !== from) await changeLinks(renameLinks(collectionLinks, from, to.trim(), linkStamp()));
    saveHidden(renameHidden(settings.hiddenCollections, problems, from, to, collections));
    await saveLibrary(next);
    await changeCollections(renameName(collections, from, to));
  };

  const moveToCollection = async (id: string, to: Placement) => {
    const next = movePuzzles(custom, [id], to);
    setCustom(next);
    await saveLibrary(next);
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
    setCustom(next);
    const hidden = pruneHidden(settings.hiddenCollections, [...SAMPLES, ...next], collections);
    if (hidden.length !== settings.hiddenCollections.length) saveHidden(hidden);
    await saveLibrary(next);
    const now = stamp();
    const marks = { ...deleted, ...Object.fromEntries(ids.map((id) => [id, now])) };
    setDeleted(marks);
    await saveDeleted(marks);
    const pruned = removePuzzles(categories, ids);
    if (pruned !== categories) await changeQuizCategories(pruned);
    const unlinked = removePuzzleLinks(collectionLinks, ids);
    if (unlinked !== collectionLinks) await changeLinks(unlinked);
  };

  // Keep the player's data in step with their Google Drive (web only; see src/sync and src/ui/useSync.ts).
  const customRef = useRef(custom);
  const progressRef = useRef(progress);
  const josekiRef = useRef(joseki);
  const settingsRef = useRef(settings);
  const collectionsRef = useRef(collections);
  const deletedRef = useRef(deleted);
  const categoriesRef = useRef(categories);
  const linksRef = useRef(collectionLinks);
  useEffect(() => {
    linksRef.current = collectionLinks;
    customRef.current = custom;
    progressRef.current = progress;
    josekiRef.current = joseki;
    settingsRef.current = settings;
    deletedRef.current = deleted;
    collectionsRef.current = collections;
    categoriesRef.current = categories;
  }, [custom, progress, joseki, settings, deleted, collections, categories, collectionLinks]);
  const sync = useSync({
    ready,
    busy: screen.name === 'study' || screen.name === 'skillbuilder' || screen.name === 'quiz',
    getContent: () => ({
      version: 1,
      library: customRef.current,
      deleted: deletedRef.current,
      progress: progressRef.current,
      joseki: josekiRef.current,
      collections: collectionsRef.current,
      categories: categoriesRef.current,
      collectionLinks: linksRef.current,
      learning: learningRef.current,
      settings: settingsRef.current,
    }),
    apply: (m: Snapshot) => {
      setCustom(m.library);
      void saveLibrary(m.library);
      setProgress(m.progress);
      void saveProgress(m.progress);
      setJoseki(m.joseki);
      void saveJoseki(m.joseki);
      void changeCollections(m.collections ?? []);
      void changeQuizCategories(m.categories ?? []);
      void changeLinks(m.collectionLinks ?? []);
      setDeleted(m.deleted);
      void saveDeleted(m.deleted);
      setSettings(m.settings);
      void saveSettings(m.settings);
      learningRef.current = m.learning;
      setLearning(m.learning);
      void learningStore.save(m.learning);
    },
    version: [custom, progress, joseki, learning, settings, deleted, collections, categories, collectionLinks],
  });

  /** Mark or unmark a puzzle as joseki; the app remembers it. */
  const setJosekiMode = (id: string, on: boolean) => {
    const next = on ? (joseki.includes(id) ? joseki : [...joseki, id]) : joseki.filter((x) => x !== id);
    setJoseki(next);
    void saveJoseki(next);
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

  return (
    <LookContext.Provider value={look}>
      <SafeAreaView style={styles.root}>
        <StatusBar style={colors.light ? 'dark' : 'light'} />
        <SharedDefs />
        <Fragment key={shownTheme}>
          {screen.name === 'home' && (
            <Home
              dueCount={problems.filter((p) => isDueNow(learning, p.id, progress[p.id])).length}
              spacedCount={spacedMembers.length}
              puzzleCount={problems.length}
              onSkillbuilder={() => go({ name: 'skillbuilder' })}
              onSpaced={() => go({ name: 'session' })}
              onBrowse={() => go({ name: 'browse' })}
              onSettings={() => go({ name: 'settings' })}
              sync={sync}
            />
          )}

          {screen.name === 'browse' && (
            <Browse
              addTo={screen.addTo}
              onToggleMany={(ids, category, on) => toggleCategoryMany(ids, category, on)}
              problems={problems}
              progress={progress}
              learning={learning}
              joseki={joseki}
              onJosekiChange={setJosekiMode}
              onBack={back}
              onPlay={(problem) =>
                go(isQuestion(problem) ? { name: 'quiz', problem } : { name: 'study', problem, mode: 'unguided' })
              }
              onToggleCategory={toggleCategory}
              created={collections}
              place={screen.place}
              onPlaceChange={(place) => swap({ ...screen, place })}
              onNew={(into) => go({ name: 'editor', into })}
              onNewQuestion={(into) => go({ name: 'questionEditor', into })}
              onImport={(into) => go({ name: 'import', into })}
              onFromGame={(into) => go({ name: 'fromGame', into })}
              onCreateCollection={(name) => void changeCollections(addName(collections, name))}
              onMove={(id, to) => void moveToCollection(id, to)}
              onDeleteCollection={(name, deleteOrphans) => void deleteCollection(name, deleteOrphans)}
              links={collectionLinks}
              onLink={(name, ids) => void changeLinks(addLinks(collectionLinks, name, ids, linkStamp()))}
              onUnlink={(name, ids) => void changeLinks(removeLinks(collectionLinks, name, ids, linkStamp()))}
              onEdit={(problem) => go({ name: isQuestion(problem) ? 'questionEditor' : 'editor', problem })}
              onCreateLessons={settings.teacherMode ? openLessons : undefined}
              onDelete={(p) => void removeMany([p.id])}
              onBroken={(p) => void setBroken(p.id, true)}
              onOgs={
                ogsAvailable
                  ? (p) => {
                      if (ogsSession()) setSending(p);
                      else void startOgsLogin();
                    }
                  : undefined
              }
              onShareOgs={
                ogsAvailable
                  ? (name, ids) => {
                      if (ogsSession()) setSharing({ name, ids });
                      else void startOgsLogin();
                    }
                  : undefined
              }
              onRenameCollection={(from, to) => void renameCollection(from, to)}
              hidden={settings.hiddenCollections}
              onHideCollection={(c, hide) => saveHidden(setHidden(settings.hiddenCollections, c, hide))}
            />
          )}

          {screen.name === 'skillbuilder' && (
            <SkillbuilderScreen
              problems={problems}
              links={collectionLinks}
              created={collections}
              settings={settings}
              learning={learning}
              getLearning={() => learningRef.current}
              onLearning={updateLearning}
              onDone={back}
            />
          )}

          {screen.name === 'session' && (
            <SessionScreen
              problems={problems}
              learning={learning}
              progress={progress}
              settings={settings}
              record={record}
              joseki={joseki}
              onJosekiChange={setJosekiMode}
              onBroken={(id) => void setBroken(id, true)}
              // from the end screen, Add/Prune replace the session so that Back returns home, not to a new session
              onAddPuzzles={() => swap({ name: 'browse', addTo: 'spaced' })}
              onPrune={() => swap({ name: 'prune' })}
              onDone={back}
            />
          )}

          {screen.name === 'prune' && (
            <Prune
              problems={spacedMembers}
              links={collectionLinks}
              progress={progress}
              onRemove={(p) => toggleCategory(p.id, 'spaced', false)}
              onRemoveMany={(ids) => updateLearning((s) => setCategoryMany(s, 'spaced', ids, false))}
              onBack={back}
            />
          )}

          {screen.name === 'study' && (
            <Study
              key={`${screen.problem.id}-${screen.mode}`}
              problem={screen.problem}
              mode={screen.mode}
              settings={settings}
              skill={computeSkill(progress[screen.problem.id]).level}
              onModeChange={(mode) => swap({ ...screen, mode })}
              onSplit={desktop ? (problem) => go({ name: 'editor', problem }) : undefined}
              flipLock={screen.flipped}
              onFlipLock={(flipped) => {
                if (screen.flipped !== flipped) swap({ ...screen, flipped });
              }}
              joseki={joseki.includes(screen.problem.id)}
              onJosekiChange={(on) => setJosekiMode(screen.problem.id, on)}
              onBroken={
                screen.problem.builtin
                  ? undefined
                  : () => {
                      void setBroken(screen.problem.id, true);
                      back();
                    }
              }
              onExit={back}
            />
          )}

          {screen.name === 'settings' && (
            <SettingsScreen
              settings={settings}
              onChange={(s) => {
                setSettings(s);
                void saveSettings(s);
              }}
              onBack={back}
              onAbout={() => go({ name: 'about' })}
              onBroken={() => go({ name: 'broken' })}
              brokenCount={broken.length}
              ogs={
                ogsAvailable
                  ? {
                      user: ogsUser,
                      error: ogsError,
                      onSignIn: () => void startOgsLogin(),
                      onSignOut: () => {
                        void signOutOgs();
                        setOgsUser(null);
                      },
                    }
                  : undefined
              }
              sync={sync}
            />
          )}

          {screen.name === 'about' && <AboutScreen onBack={back} />}

          {screen.name === 'broken' && (
            <BrokenScreen
              problems={broken}
              onEdit={(problem) => go({ name: isQuestion(problem) ? 'questionEditor' : 'editor', problem })}
              onFixed={(p) => void setBroken(p.id, false)}
              onDelete={(p) => void removeMany([p.id])}
              onBack={back}
            />
          )}

          {screen.name === 'editor' && (
            <Editor
              initial={screen.problem}
              problems={problems}
              categories={categories}
              onCancel={back}
              onSave={saveProblem}
            />
          )}

          {screen.name === 'questionEditor' && (
            <QuestionEditor
              initial={screen.problem}
              problems={problems}
              categories={categories}
              onCancel={back}
              onSave={saveProblem}
            />
          )}

          {screen.name === 'createLessons' &&
            (() => {
              const flow = lesson.flow;
              const stage = lesson.stage === 'edit' && flow && isDone(flow) ? 'place' : lesson.stage;
              const item = flow ? currentItem(flow) : null;
              if (stage === 'edit' && flow && item) {
                const { number, total } = position(flow);
                const initial: Problem = { id: `lesson-${item.id}`, title: item.title, sgf: item.sgf };
                const set = (f: LessonFlow) => setLesson({ stage: 'edit', flow: f });
                return (
                  <View style={styles.lessonWrap}>
                    <View style={styles.strip}>
                      <Text style={styles.stripText}>
                        Section {number} of {total}
                      </Text>
                      <Btn
                        label="Back"
                        kind="ghost"
                        disabled={!flowCanGoBack(flow)}
                        onPress={() => set(flowBack(flow))}
                      />
                      <Btn label="Skip" kind="ghost" onPress={() => set(flowSkip(flow))} />
                      <Btn
                        label="Chop this section further"
                        kind="ghost"
                        onPress={() => setLesson({ stage: 'chop', flow })}
                      />
                    </View>
                    <Editor
                      key={`${item.id}-${flow.index}`}
                      initial={initial}
                      problems={[...problems, initial]}
                      onCancel={() => setLesson({ stage: 'place', flow })}
                      onSave={(p) => set(saveAndNext(flow, p.sgf, p.title))}
                    />
                  </View>
                );
              }
              if (stage === 'chop' && flow && item) {
                return (
                  <CreateLessons
                    key={`chop-${item.id}`}
                    problem={{ id: `lesson-${item.id}`, title: item.title, sgf: item.sgf }}
                    collections={collections}
                    soundOn
                    onChop={(pieces) => setLesson({ stage: 'edit', flow: replaceSection(flow, flow.index, pieces) })}
                    onSave={() => {}}
                    onBack={() => setLesson({ stage: 'edit', flow })}
                  />
                );
              }
              return (
                <CreateLessons
                  key={stage}
                  problem={screen.problem}
                  collections={collectionsOf(problems, [
                    ...collections,
                    ...collectionLinks.filter((l) => l.ids.length).map((l) => l.name),
                  ]).map(([c]) => c)}
                  soundOn
                  linkStamp={linkStamp}
                  resume={stage === 'place' && flow ? flow : undefined}
                  onEditSections={(f) => setLesson({ stage: 'edit', flow: f })}
                  onSave={(made, links) => void saveLesson(made, links)}
                  onDone={back}
                  onBack={back}
                />
              );
            })()}

          {screen.name === 'quiz' && <QuizScreen problem={screen.problem} onExit={back} />}

          {screen.name === 'fromGame' && <FromGame onCancel={back} onSave={saveAndEdit} />}

          {screen.name === 'import' && (
            <ImportScreen
              existing={problems.filter((p) => !isQuestion(p)).map((p) => p.sgf)}
              collectionNames={collectionsOf(problems, collections).map(([c]) => c)}
              into={screen.into?.collection}
              onCancel={back}
              onImport={addMany}
            />
          )}
        </Fragment>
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
  lessonWrap: { flex: 1 },
  strip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    backgroundColor: theme.card,
  },
  stripText: { color: theme.text, fontSize: 14, fontWeight: '700' },
}));
