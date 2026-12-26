import type { Problem } from '../../data/samples';
import type { Placement } from '../../core/sgf/folders';
import type { AppActions } from './context';

/** Where Browse can go, and how it tells the history which collection it is showing. */
export interface BrowseNav {
  onBack: () => void;
  onPlay: (p: Problem) => void;
  /** open the Editor (or the question editor) on a puzzle */
  onEdit: (p: Problem) => void;
  /** told when the player picks another collection or folder, so that Back returns to it */
  onPlaceChange: (place: Placement) => void;
  /** `into`: the collection being looked at, where the new puzzles go */
  onNew: (into?: Placement) => void;
  onNewQuestion: (into?: Placement) => void;
  onImport: (into?: Placement, ogs?: boolean) => void;
  onFromGame: (into?: Placement) => void;
}

/**
 * What Browse may change: the app's own actions, so that it needs no copy of each one. `sendToOgs` and `shareToOgs` are left
 * out where OGS is not offered, and the button for them is not shown.
 */
export type BrowseActs = Pick<
  AppActions,
  | 'toggleCategory'
  | 'toggleCategoryMany'
  | 'setJosekiMode'
  | 'removeMany'
  | 'setBroken'
  | 'openLessons'
  | 'sendToOgs'
  | 'shareToOgs'
  | 'createCollection'
  | 'moveToCollection'
  | 'deleteCollection'
  | 'renameCollection'
  | 'hideCollection'
  | 'addLinks'
  | 'removeLinks'
>;
