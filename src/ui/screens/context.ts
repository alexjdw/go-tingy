import type { Problem } from '../../core/sgf/problem';
import type { QuizCategory } from '../../core/quiz/categories';
import type { Category, LearningState } from '../../domain/progress/learning';
import type { Attempt, ProgressMap } from '../../domain/progress/skill';
import type { CollectionLink, LinkStamp } from '../../domain/progress/collectionLinks';
import type { OgsLink } from '../../ogs/api';
import type { Placement } from '../../core/sgf/folders';
import type { LessonFlow } from '../../core/sgf/lessonFlow';
import type { Settings } from '../../domain/settings/types';
import type { Screen } from '../../domain/nav/routes';
import type { SyncApi } from '../useSync';

/** Create Lessons: which step is showing and the sections between steps (see `lessonScreen.tsx`). */
export interface LessonState {
  stage: 'tree' | 'edit' | 'chop' | 'place';
  flow: LessonFlow | null;
}

/** What a screen may read: the player's data and what is worked out from it. */
export interface AppData {
  /** what the modes and lists show: samples (unless hidden) and the library, without the broken ones */
  problems: Problem[];
  /** the puzzles marked as broken: in no mode, only in Settings > Review broken */
  broken: Problem[];
  /** the puzzles in spaced repetition */
  spaced: Problem[];
  progress: ProgressMap;
  learning: LearningState;
  settings: Settings;
  joseki: string[];
  /** names of the collections the player made (they exist even while empty) */
  collections: string[];
  categories: QuizCategory[];
  collectionLinks: CollectionLink[];
  /** the desktop app (it has the KataGo bridge): splitting a puzzle is offered there */
  desktop: boolean;
  lesson: LessonState;
}

/** Moving between screens. */
export interface AppNav {
  go(screen: Screen): void;
  back(): void;
  /** swap the current screen for another, so that Back goes where it went before */
  swap(screen: Screen): void;
}

/** What a screen may change. Every change is saved. */
export interface AppActions {
  record(id: string, attempt: Attempt): Promise<void>;
  updateLearning(fn: (s: LearningState) => LearningState): LearningState;
  getLearning(): LearningState;
  setSettings(next: Settings): void;
  setJosekiMode(id: string, on: boolean): void;
  toggleCategory(id: string, category: Category, on: boolean): void;
  toggleCategoryMany(ids: string[], category: Category, on: boolean): void;
  setBroken(id: string, on: boolean): Promise<void>;
  removeMany(ids: string[]): Promise<void>;
  /** save a puzzle and go back */
  saveProblem(p: Problem, draft?: QuizCategory[]): Promise<void>;
  /** save a puzzle and stay on the screen; a new one goes `into` a collection */
  storeProblem(p: Problem, draft?: QuizCategory[], into?: Placement): Promise<void>;
  saveAndEdit(made: Problem): Promise<void>;
  addMany(items: Problem[]): Promise<void>;
  saveLesson(made: Problem[], links: CollectionLink[]): Promise<void>;
  openLessons(problem: Problem): void;
  setLesson(next: LessonState): void;
  createCollection(name: string): void;
  moveToCollection(id: string, to: Placement): void;
  deleteCollection(name: string, deleteOrphans: boolean): void;
  renameCollection(from: string, to: string): void;
  hideCollection(name: string, hide: boolean): void;
  addLinks(name: string, ids: string[]): void;
  removeLinks(name: string, ids: string[]): void;
  linkStamp(): LinkStamp;
  /** Send one puzzle to OGS (signing in first if need be); undefined where OGS is not available. */
  sendToOgs?: (p: Problem) => void;
  shareToOgs?: (name: string, ids: string[]) => void;
  /** Take a puzzle or collection from OGS in the background; false when another OGS task is still running. */
  importFromOgs?: (link: OgsLink, into?: string) => boolean;
  ogs?: { user: string | null; error: string; signIn(): void; signOut(): void };
}

/** Everything the screens in `registry.tsx` get from `App`. */
export interface AppCtx {
  data: AppData;
  nav: AppNav;
  act: AppActions;
  sync: SyncApi;
}
