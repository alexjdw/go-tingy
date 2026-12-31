import type { ReactNode } from 'react';
import { readStudyMode } from '../../core/sgf/studyMode';
import { type Screen } from '../../domain/nav/routes';
import { computeSkill } from '../../domain/progress/skill';
import { isDueNow } from '../../domain/progress/learning';
import { collectionsOf } from '../../core/sgf/folders';
import { learningNow, newLimit, readyIds } from '../../domain/study/newLearning';
import { isQuestion } from '../../core/quiz/quiz';
import { AboutScreen } from './AboutScreen';
import { Browse } from './Browse';
import { BrokenScreen } from './BrokenScreen';
import { EditableStudy, type EditorAccess } from './EditableStudy';
import { Editor } from './Editor';
import { FromGame } from './FromGame';
import { Home } from './Home';
import { ImportScreen } from './ImportScreen';
import { NewLearningScreen } from './NewLearningScreen';
import { Prune } from './Prune';
import { QuestionEditor } from './QuestionEditor';
import { QuizScreen } from './QuizScreen';
import { SessionScreen } from './SessionScreen';
import { SettingsScreen } from './SettingsScreen';
import { SkillbuilderScreen } from './SkillbuilderScreen';
import type { AppCtx } from './context';
import { lessonScreen } from './lessonScreen';

/** What editing a puzzle in the middle of studying it needs. */
const editorAccess = ({ data, act }: Pick<AppCtx, 'data' | 'act'>): EditorAccess => ({
  problems: data.problems,
  categories: data.categories,
  joseki: data.joseki,
  onSave: act.storeProblem,
});

/** What Home says about New Learning. */
function newSummary(data: AppCtx['data']) {
  const ids = data.problems.filter((p) => !isQuestion(p)).map((p) => p.id);
  return {
    count: learningNow(data.learning, ids).length,
    ready: readyIds(data.learning, ids, Date.now()).length,
    limit: newLimit(data.settings.newLimit),
  };
}

type Named<N extends Screen['name']> = Extract<Screen, { name: N }>;

/**
 * What each screen draws. Every screen the app can show (see `Screen` in `src/nav/routes.ts`) has one entry here, and the
 * type checker fails until it does. A screen gets what it needs from `ctx`: the data (`ctx.data`), moving about
 * (`ctx.nav`) and what it may change (`ctx.act`), so none of them know about `App`.
 */
export const SCREENS: { [N in Screen['name']]: (screen: Named<N>, ctx: AppCtx) => ReactNode } = {
  home: (_s, { data, nav, sync }) => (
    <Home
      dueCount={data.problems.filter((p) => isDueNow(data.learning, p.id, data.progress[p.id])).length}
      spacedCount={data.spaced.length}
      puzzleCount={data.problems.length}
      newLearning={newSummary(data)}
      onNewLearning={() => nav.go({ name: 'newLearning' })}
      onSkillbuilder={() => nav.go({ name: 'skillbuilder' })}
      onSpaced={() => nav.go({ name: 'session' })}
      onBrowse={() => nav.go({ name: 'browse' })}
      onSettings={() => nav.go({ name: 'settings' })}
      sync={sync}
    />
  ),

  browse: (screen, { data, nav, act }) => (
    <Browse
      addTo={screen.addTo}
      problems={data.problems}
      progress={data.progress}
      learning={data.learning}
      joseki={data.joseki}
      created={data.collections}
      place={screen.place}
      links={data.collectionLinks}
      hidden={data.settings.hiddenCollections}
      teacherMode={data.settings.teacherMode}
      newLimit={newLimit(data.settings.newLimit)}
      nav={{
        onBack: nav.back,
        onPlay: (problem) =>
          nav.go(
            isQuestion(problem)
              ? { name: 'quiz', problem }
              : // a puzzle made for exploring (a tutorial) opens in free exploration
                { name: 'study', problem, mode: readStudyMode(problem.sgf) === 'explore' ? 'explore' : 'unguided' },
          ),
        onEdit: (problem) => nav.go({ name: isQuestion(problem) ? 'questionEditor' : 'editor', problem }),
        onPlaceChange: (place) => nav.swap({ ...screen, place }),
        onNew: (into) => nav.go({ name: 'editor', into }),
        onNewQuestion: (into) => nav.go({ name: 'questionEditor', into }),
        onImport: (into, ogs) => nav.go({ name: 'import', into, ...(ogs && { ogs }) }),
        onFromGame: (into) => nav.go({ name: 'fromGame', into }),
      }}
      act={act}
    />
  ),

  skillbuilder: (_s, { data, nav, act }) => (
    <SkillbuilderScreen
      problems={data.problems}
      links={data.collectionLinks}
      created={data.collections}
      settings={data.settings}
      learning={data.learning}
      getLearning={act.getLearning}
      onLearning={act.updateLearning}
      editor={editorAccess({ data, act })}
      onDone={nav.back}
    />
  ),

  session: (_s, { data, nav, act }) => (
    <SessionScreen
      problems={data.problems}
      learning={data.learning}
      progress={data.progress}
      settings={data.settings}
      record={act.record}
      joseki={data.joseki}
      onJosekiChange={act.setJosekiMode}
      onBroken={(id) => void act.setBroken(id, true)}
      editor={editorAccess({ data, act })}
      // from the end screen, Add/Prune and the time trial replace the session so that Back returns home, not to a new session
      onAddPuzzles={() => nav.swap({ name: 'browse', addTo: 'spaced' })}
      onPrune={() => nav.swap({ name: 'prune' })}
      onTimeTrial={() => nav.swap({ name: 'skillbuilder' })}
      onDone={nav.back}
    />
  ),

  newLearning: (_s, { data, nav, act }) => (
    <NewLearningScreen
      problems={data.problems}
      settings={data.settings}
      learning={data.learning}
      getLearning={act.getLearning}
      onLearning={act.updateLearning}
      onBroken={(id) => void act.setBroken(id, true)}
      editor={editorAccess({ data, act })}
      onAddPuzzles={() => nav.swap({ name: 'browse', addTo: 'new' })}
      onDone={nav.back}
    />
  ),

  prune: (_s, { data, nav, act }) => (
    <Prune
      problems={data.spaced}
      links={data.collectionLinks}
      progress={data.progress}
      onRemove={(p) => act.toggleCategory(p.id, 'spaced', false)}
      onRemoveMany={(ids) => act.toggleCategoryMany(ids, 'spaced', false)}
      onBack={nav.back}
    />
  ),

  study: (screen, { data, nav, act }) => (
    <EditableStudy
      key={`${screen.problem.id}-${screen.mode}`}
      // the library's copy: it may have been edited since the screen opened
      problem={data.problems.find((p) => p.id === screen.problem.id) ?? screen.problem}
      editor={editorAccess({ data, act })}
      mode={screen.mode}
      settings={data.settings}
      onExit={nav.back}
      context={{
        kind: 'browse',
        skill: computeSkill(data.progress[screen.problem.id]).level,
        onModeChange: (mode) => nav.swap({ ...screen, mode }),
        // a split-off puzzle is a new one: it is not the puzzle that is on OGS
        onSplit: data.desktop
          ? (problem) => nav.go({ name: 'editor', problem: { ...problem, ogsId: undefined, ogsHash: undefined } })
          : undefined,
        flipLock: screen.flipped,
        onFlipLock: (flipped) => {
          if (screen.flipped !== flipped) nav.swap({ ...screen, flipped });
        },
        joseki: data.joseki.includes(screen.problem.id),
        onJosekiChange: (on) => act.setJosekiMode(screen.problem.id, on),
        onBroken: screen.problem.builtin
          ? undefined
          : () => {
              void act.setBroken(screen.problem.id, true);
              nav.back();
            },
      }}
    />
  ),

  settings: (_s, { data, nav, act, sync }) => (
    <SettingsScreen
      settings={data.settings}
      onChange={act.setSettings}
      onBack={nav.back}
      onAbout={() => nav.go({ name: 'about' })}
      onBroken={() => nav.go({ name: 'broken' })}
      brokenCount={data.broken.length}
      ogs={
        act.ogs && {
          user: act.ogs.user,
          error: act.ogs.error,
          onSignIn: act.ogs.signIn,
          onSignOut: act.ogs.signOut,
        }
      }
      sync={sync}
    />
  ),

  about: (_s, { nav }) => <AboutScreen onBack={nav.back} />,

  broken: (_s, { data, nav, act }) => (
    <BrokenScreen
      problems={data.broken}
      onEdit={(problem) => nav.go({ name: isQuestion(problem) ? 'questionEditor' : 'editor', problem })}
      onFixed={(p) => void act.setBroken(p.id, false)}
      onDelete={(p) => void act.removeMany([p.id])}
      onBack={nav.back}
    />
  ),

  editor: (screen, { data, nav, act }) => (
    <Editor
      initial={screen.problem}
      problems={data.problems}
      categories={data.categories}
      joseki={data.joseki}
      onCancel={nav.back}
      onSave={act.saveProblem}
    />
  ),

  questionEditor: (screen, { data, nav, act }) => (
    <QuestionEditor
      initial={screen.problem}
      problems={data.problems}
      categories={data.categories}
      onCancel={nav.back}
      onSave={act.saveProblem}
    />
  ),

  createLessons: lessonScreen,

  quiz: (screen, { nav }) => <QuizScreen problem={screen.problem} onExit={nav.back} />,

  fromGame: (_s, { nav, act }) => <FromGame onCancel={nav.back} onSave={act.saveAndEdit} />,

  import: (screen, { data, nav, act }) => (
    <ImportScreen
      existing={data.problems.filter((p) => !isQuestion(p)).map((p) => p.sgf)}
      collectionNames={collectionsOf(data.problems, data.collections).map(([c]) => c)}
      into={screen.into?.collection ? screen.into : undefined}
      focusOgs={screen.ogs}
      onCancel={nav.back}
      onImport={act.addMany}
      onOgs={act.importFromOgs}
    />
  ),
};

/** The screen the app is on, drawn. */
export const renderScreen = (screen: Screen, ctx: AppCtx): ReactNode =>
  (SCREENS[screen.name] as (s: Screen, c: AppCtx) => ReactNode)(screen, ctx);
