import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { ADDED_LABEL, type AddedOrder, nextAddedOrder, sortByAdded } from '../../data/added';
import type { Problem } from '../../data/samples';
import { isQuestion } from '../../core/quiz/quiz';
import { type Category, type LearningState, inCategory } from '../../domain/progress/learning';
import { newRoom } from '../../domain/study/newLearning';
import type { ProgressMap } from '../../domain/progress/skill';
import { CollectionBar } from '../components/CollectionBar';
import { useCollectionFilter } from '../components/useCollectionFilter';
import { BulkMenu } from '../components/BulkMenu';
import { HereButtons } from '../components/HereButtons';
import { BrowseActions } from '../components/BrowseActions';
import { idsIn } from './browseIds';
import type { BrowseActs, BrowseNav } from './browseActions';
import { exportPuzzle, exportPuzzles } from '../exportSgf';
import { loadBrowseOrder, saveBrowseOrder } from '../../storage/persistence';
import { PlusMenu, type PuzzleMenuActions } from '../components/PlusMenu';
import { LinkPuzzleMenu } from '../components/LinkPuzzleMenu';
import { MovingHeader } from '../components/MovingHeader';
import { QuestionsToggle } from '../components/QuestionsToggle';
import { NewCollectionRow } from '../components/NewCollectionRow';
import { AddAllRow } from '../components/AddAllRow';
import { type CollectionLink, orphansOf } from '../../domain/progress/collectionLinks';
import { PuzzleGrid } from '../components/PuzzleGrid';
import { type Placement, inFolder, collectionsOf } from '../../core/sgf/folders';
import { BrowseTile, type TileMode } from '../components/BrowseTile';
import { ScreenHeader } from '../components/ScreenHeader';

const NO_LINKS: CollectionLink[] = [];
const NAMES: Record<Category, string> = { spaced: 'Spaced repetition', new: 'New Learning' };

interface Props {
  /** set when opened from "Add puzzles": each tile then has an Add button for this study mode */
  addTo?: Category;
  problems: Problem[];
  progress: ProgressMap;
  learning: LearningState;
  /** ids of the puzzles in joseki mode */
  joseki: string[];
  /** names of the collections the player made, listed even while empty */
  created: string[];
  /** the collection and folder to open on */
  place?: Placement;
  links?: CollectionLink[];
  /** names of the collections left out unless "Hidden collections" is chosen */
  hidden: string[];
  /** teacher mode: the "+" menu offers Create Lessons */
  teacherMode?: boolean;
  /** the most non-diamond puzzles New Learning holds */
  newLimit: number;
  nav: BrowseNav;
  act: BrowseActs;
}

/**
 * Every puzzle as a tile, with Play and "+" under each. New and Import live here too. Opened from "Add puzzles"
 * (`addTo`), the same screen puts an Add button on each tile instead of Play, and can add a whole collection at once.
 */
export function Browse({
  addTo,
  problems,
  progress,
  learning,
  joseki,
  created,
  place,
  links = NO_LINKS,
  hidden,
  teacherMode = false,
  newLimit,
  nav,
  act,
}: Props) {
  const { onBack, onPlay, onEdit, onPlaceChange, onNew, onNewQuestion, onImport, onFromGame } = nav;
  const { toggleCategory, toggleCategoryMany, moveToCollection, addLinks, removeLinks, sendToOgs, shareToOgs } = act;
  // New Learning takes no questions
  const offered = useMemo(
    () => (addTo === 'new' ? problems.filter((p) => !isQuestion(p)) : problems),
    [problems, addTo],
  );
  const {
    collections,
    active,
    setSelected,
    folders,
    folder,
    setFolder,
    shown: filtered,
    pool,
    hiddenCount,
    showHidden,
    setShowHidden,
  } = useCollectionFilter(offered, hidden, created, place, links);
  const [onlyQuestions, setOnlyQuestions] = useState(false);
  const questions = useMemo(() => filtered.filter((p) => isQuestion(p)), [filtered]);
  const anyQuestions = useMemo(() => pool.some((p) => isQuestion(p)), [pool]);
  /** the destination as new puzzles take it; undefined while all puzzles are shown */
  const here: Placement | undefined = active ? { collection: active, folder: folder ?? undefined } : undefined;
  useEffect(() => {
    if ((place?.collection ?? null) !== active || (place?.folder ?? null) !== folder)
      onPlaceChange({ collection: active ?? undefined, folder: folder ?? undefined });
  }, [active, folder, place, onPlaceChange]);
  /** the player is typing the name of a new collection */
  const [naming, setNaming] = useState(false);
  const create = (name: string) => {
    act.createCollection(name);
    // a name that is already a hidden collection is looked at among the hidden ones
    setShowHidden(hidden.includes(name) && collectionsOf(problems, created).some(([c]) => c === name));
    setSelected(name);
    setNaming(false);
  };
  /** While moving puzzles into a collection: where to, and where each one moved so far came from. */
  const [moving, setMoving] = useState<{ to: Placement; from: Record<string, Placement> } | null>(null);
  const isThere = (p: Problem) =>
    !!moving && p.collection === moving.to.collection && inFolder(p, moving.to.folder ?? null);
  const toggleMove = (p: Problem) => {
    if (!moving) return;
    if (!isThere(p)) {
      setMoving({ ...moving, from: { ...moving.from, [p.id]: { collection: p.collection, folder: p.folder } } });
      return moveToCollection(p.id, moving.to);
    }
    // taken out again: back where it came from, or out of the collection if it was here before
    moveToCollection(p.id, moving.from[p.id] ?? {});
  };
  const movingTo = moving ? [moving.to.collection, ...(moving.to.folder?.split('/') ?? [])].join(' / ') : '';
  const [order, setOrder] = useState<AddedOrder>('library');
  useEffect(() => {
    void loadBrowseOrder().then(setOrder);
  }, []);
  const changeOrder = () => {
    const next = nextAddedOrder(order);
    setOrder(next);
    void saveBrowseOrder(next);
  };
  const shown = useMemo(
    () => sortByAdded(onlyQuestions ? questions : filtered, order),
    [filtered, questions, onlyQuestions, order],
  );
  /** only the player's own puzzles can be moved; hidden ones stay out unless they are in the destination */
  const movable = useMemo(
    () =>
      sortByAdded(
        problems.filter(
          (p) => !p.builtin && (!hidden.includes(p.collection ?? '') || p.collection === moving?.to.collection),
        ),
        order,
      ),
    [problems, order, hidden, moving],
  );
  /** the puzzles shown that the player made or imported (not the built-in samples); questions have no SGF to export */
  const mine = useMemo(() => shown.filter((p) => !p.builtin && !isQuestion(p)), [shown]);
  const [menu, setMenu] = useState<Problem | null>(null);
  /** the puzzle being linked into another collection */
  const [linking, setLinking] = useState<Problem | null>(null);
  /** the puzzle in the menu is shown in the selected collection only through a link */
  const linkedHere =
    !!menu && !!active && menu.collection !== active && links.some((l) => l.name === active && l.ids.includes(menu.id));
  /** a collection or folder whose puzzles are added or removed together (long press or double tap on its chip) */
  const [bulk, setBulk] = useState<{ title: string; ids: string[]; collection?: string } | null>(null);
  const added = addTo ? problems.filter((p) => inCategory(learning, addTo, p.id)).length : 0;
  // with a collection (or a folder of it) selected, one button adds or removes everything shown
  const missing = addTo ? shown.filter((p) => !inCategory(learning, addTo, p.id)) : [];
  const puzzleIds = useMemo(() => problems.filter((p) => !isQuestion(p)).map((p) => p.id), [problems]);
  const room = newRoom(learning, puzzleIds, newLimit);
  const scope = folder ? 'this folder' : 'this collection';
  const sync = shareToOgs && active && !folder ? () => shareToOgs(active, idsIn(problems, links, active)) : undefined;

  const menuActions: PuzzleMenuActions = {
    toggle: (p, category, on) => toggleCategory(p.id, category, on),
    josekiChange: (p, on) => act.setJosekiMode(p.id, on),
    edit: onEdit,
    remove: (p) => void act.removeMany([p.id]),
    broken: (p) => void act.setBroken(p.id, true),
    export: (p) => void exportPuzzle(p, joseki),
    link: setLinking,
    unlink: linkedHere && active ? (p) => removeLinks(active, [p.id]) : undefined,
    createLessons: teacherMode ? act.openLessons : undefined,
    ogs: sendToOgs,
  };

  const tileMode: TileMode = moving
    ? { kind: 'move', isThere, to: movingTo, onToggle: toggleMove }
    : addTo
      ? {
          kind: 'add',
          category: addTo,
          name: NAMES[addTo],
          full: addTo === 'new' && room === 0,
          onToggle: toggleCategory,
        }
      : { kind: 'play', onPlay };

  const header = moving ? (
    <MovingHeader to={movingTo} count={problems.filter(isThere).length} onDone={() => setMoving(null)} />
  ) : (
    <View style={{ gap: 12 }}>
      <ScreenHeader
        title={addTo ? 'Add puzzles' : 'Browse'}
        subtitle={
          addTo === 'new'
            ? `to ${NAMES[addTo]} · ${newLimit - room} of ${newLimit} places used`
            : addTo
              ? `to ${NAMES[addTo]} · ${added} added so far`
              : `${pool.length} ${showHidden ? 'hidden ' : ''}puzzles`
        }
        onBack={onBack}
      />
      <BrowseActions
        onPuzzle={() => onNew(here)}
        onQuestion={() => onNewQuestion(here)}
        onFromGame={() => onFromGame(here)}
        onCollection={() => setNaming(true)}
        onImportSgf={() => onImport(here)}
        onMoveHere={here ? () => setMoving({ to: here, from: {} }) : undefined}
        onImportOgs={() => onImport(here, true)}
        orderLabel={ADDED_LABEL[order]}
        onOrder={changeOrder}
        mine={mine.length}
        onExport={() => void exportPuzzles(mine, active ?? 'My puzzles', joseki)}
      />
      {naming && <NewCollectionRow onCreate={create} onCancel={() => setNaming(false)} />}
      <CollectionBar
        collections={collections}
        active={active}
        onSelect={setSelected}
        folders={folders}
        folder={folder}
        onFolder={setFolder}
        onRenameCollection={act.renameCollection}
        hiddenCount={hiddenCount}
        showHidden={showHidden}
        onShowHidden={setShowHidden}
        onHide={act.hideCollection}
        onMenu={({ collection, folder: path }) =>
          setBulk({
            title: path ? `${collection} / ${path.split('/').join(' / ')}` : collection,
            collection: path ? undefined : collection,
            ids: idsIn(problems, links, collection, path),
          })
        }
        // deleting asks about the puzzles only in this collection, also those this list leaves out
        deleteCount={active ? orphansOf(problems, links, active).length : 0}
        onDeleteCollection={act.deleteCollection}
      />
      {onlyQuestions || anyQuestions ? (
        <QuestionsToggle count={questions.length} only={onlyQuestions} onToggle={() => setOnlyQuestions((on) => !on)} />
      ) : null}
      {sync && <HereButtons onSync={sync} />}
      {addTo && active && shown.length > 0 && (
        <AddAllRow
          name={NAMES[addTo]}
          scope={scope}
          missing={missing.map((p) => p.id).slice(0, addTo === 'new' ? room : undefined)}
          full={addTo === 'new' && room === 0 && missing.length > 0}
          all={shown.map((p) => p.id)}
          onToggleMany={(ids, on) => toggleCategoryMany(ids, addTo, on)}
        />
      )}
    </View>
  );

  return (
    <>
      <PuzzleGrid
        key={`${moving ? 'moving' : ''}/${onlyQuestions}/${showHidden}/${active ?? 'all'}/${folder ?? ''}/${order}`}
        data={moving ? movable : shown}
        keyExtractor={(p) => p.id}
        header={header}
        empty={
          moving
            ? 'You have no puzzles of your own yet (built-in ones cannot be moved). Create or import some first.'
            : onlyQuestions
              ? 'No questions here. Tap Questions again to see everything.'
              : active
                ? 'No puzzles here. Move some here, create one, or import SGF files.'
                : 'No puzzles here. Create one, or import SGF files.'
        }
        renderTile={(p, width) => (
          <BrowseTile
            problem={p}
            width={width}
            learning={learning}
            history={progress[p.id]}
            joseki={joseki.includes(p.id)}
            mode={tileMode}
            onMenu={moving ? undefined : setMenu}
          />
        )}
      />
      <BulkMenu
        title={bulk?.title ?? null}
        total={bulk?.ids.length ?? 0}
        have={{
          spaced: bulk ? bulk.ids.filter((id) => inCategory(learning, 'spaced', id)).length : 0,
          new: bulk ? bulk.ids.filter((id) => inCategory(learning, 'new', id)).length : 0,
        }}
        newRoom={room}
        questions={bulk ? bulk.ids.filter((id) => !puzzleIds.includes(id)).length : 0}
        onToggle={(category, on) => bulk && toggleCategoryMany(bulk.ids, category, on)}
        onShare={
          shareToOgs && bulk?.collection
            ? () => {
                shareToOgs(bulk.collection!, bulk.ids);
                setBulk(null);
              }
            : undefined
        }
        onClose={() => setBulk(null)}
      />
      <LinkPuzzleMenu
        puzzle={linking}
        {...{ problems, links, created }}
        onLink={addLinks}
        onCreate={act.createCollection}
        onClose={() => setLinking(null)}
      />
      <PlusMenu
        puzzle={menu}
        spaced={menu ? inCategory(learning, 'spaced', menu.id) : false}
        joseki={menu ? joseki.includes(menu.id) : false}
        learningNew={menu ? inCategory(learning, 'new', menu.id) : false}
        newFull={room === 0}
        actions={menuActions}
        onClose={() => setMenu(null)}
      />
    </>
  );
}
