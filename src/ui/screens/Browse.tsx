import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { TextInput } from '../components/AppText';
import { ADDED_LABEL, type AddedOrder, nextAddedOrder, sortByAdded } from '../../data/added';
import type { Problem } from '../../data/samples';
import { isQuestion } from '../../core/quiz/quiz';
import { type Category, type LearningState, inCategory, skillMark } from '../../domain/progress/learning';
import type { ProgressMap } from '../../domain/progress/skill';
import { tileStats } from '../../domain/progress/stats';
import { LearningBadge } from '../components/LearningBadge';
import { CollectionBar, useCollectionFilter } from '../components/CollectionBar';
import { BulkMenu } from '../components/BulkMenu';
import { exportPuzzle, exportPuzzles } from '../exportSgf';
import { loadBrowseOrder, saveBrowseOrder } from '../../storage/persistence';
import { PlusMenu } from '../components/PlusMenu';
import { LinkMenu } from '../components/LinkMenu';
import { type CollectionLink, membersOf, orphansOf } from '../../domain/progress/collectionLinks';
import { PuzzleGrid } from '../components/PuzzleGrid';
import { type Placement, captionOf, inFolder, collectionsOf } from '../../core/sgf/folders';
import { PuzzleTile } from '../components/PuzzleTile';
import { ScreenHeader } from '../components/ScreenHeader';
import { Btn, theme, themed } from '../components/theme';

const NO_LINKS: CollectionLink[] = [];
const NAMES: Record<Category, string> = { spaced: 'Spaced repetition' };

interface Props {
  /** set when opened from "Add puzzles": each tile then has an Add button for this study mode */
  addTo?: Category;
  /** add or remove many puzzles at once (a whole collection or folder) */
  onToggleMany: (ids: string[], category: Category, on: boolean) => void;
  problems: Problem[];
  progress: ProgressMap;
  learning: LearningState;
  /** ids of the puzzles in joseki mode */
  joseki: string[];
  onJosekiChange: (id: string, on: boolean) => void;
  onBack: () => void;
  onPlay: (p: Problem) => void;
  onToggleCategory: (id: string, category: Category, on: boolean) => void;
  /** names of the collections the player made, listed even while empty */
  created: string[];
  /** the collection and folder to open on, and being told when the player picks another */
  place?: Placement;
  onPlaceChange: (place: Placement) => void;
  /** `into`: the collection being looked at, where the new puzzles go */
  onNew: (into?: Placement) => void;
  onNewQuestion: (into?: Placement) => void;
  onImport: (into?: Placement) => void;
  onFromGame: (into?: Placement) => void;
  onCreateCollection: (name: string) => void;
  /** put one of the player's own puzzles in a collection, or (an empty place) in none */
  onMove: (id: string, to: Placement) => void;
  /** `deleteOrphans`: also delete the puzzles that are in no other collection (others are never deleted) */
  onDeleteCollection: (collection: string, deleteOrphans: boolean) => void;
  /** puzzles linked into a collection besides their home (see src/progress/collectionLinks.ts) */
  links?: CollectionLink[];
  onLink?: (collection: string, ids: string[]) => void;
  onUnlink?: (collection: string, ids: string[]) => void;
  onEdit: (p: Problem) => void;
  /** teacher mode: open Create Lessons on a puzzle (leave out to hide the button) */
  onCreateLessons?: (p: Problem) => void;
  onDelete: (p: Problem) => void;
  /** mark a puzzle as broken: it leaves every mode (and this screen) until it is fixed */
  onBroken: (p: Problem) => void;
  /** send a puzzle to OGS (leave out where that is not offered) */
  onOgs?: (p: Problem) => void;
  onRenameCollection: (collection: string, name: string) => void;
  /** names of the collections left out unless "Hidden collections" is chosen */
  hidden: string[];
  onHideCollection: (collection: string, hide: boolean) => void;
  /** share a whole collection on OGS; left out where OGS is not offered */
  onShareOgs?: (collection: string, ids: string[]) => void;
}

/**
 * Every puzzle as a tile, with Play and "+" under each. New and Import live here too. Opened from "Add puzzles"
 * (`addTo`), the same screen puts an Add button on each tile instead of Play, and can add a whole collection at once.
 */
export function Browse({
  addTo,
  onToggleMany,
  problems,
  progress,
  learning,
  joseki,
  onJosekiChange,
  onBack,
  onPlay,
  onToggleCategory,
  created,
  place,
  onPlaceChange,
  onNew,
  onNewQuestion,
  onImport,
  onFromGame,
  onCreateCollection,
  onMove,
  onDeleteCollection,
  links = NO_LINKS,
  onLink,
  onUnlink,
  onEdit,
  onCreateLessons,
  onDelete,
  onBroken,
  onOgs,
  onRenameCollection,
  hidden,
  onHideCollection,
  onShareOgs,
}: Props) {
  const offered = problems;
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
  /** the name being typed for a new collection */
  const [naming, setNaming] = useState<string | null>(null);
  const create = () => {
    const name = naming?.trim();
    if (!name) return;
    onCreateCollection(name);
    // a name that is already a hidden collection is looked at among the hidden ones
    setShowHidden(hidden.includes(name) && collectionsOf(problems, created).some(([c]) => c === name));
    setSelected(name);
    setNaming(null);
  };
  /** While moving puzzles into a collection: where to, and where each one moved so far came from. */
  const [moving, setMoving] = useState<{ to: Placement; from: Record<string, Placement> } | null>(null);
  const isThere = (p: Problem) =>
    !!moving && p.collection === moving.to.collection && inFolder(p, moving.to.folder ?? null);
  const toggleMove = (p: Problem) => {
    if (!moving) return;
    if (!isThere(p)) {
      setMoving({ ...moving, from: { ...moving.from, [p.id]: { collection: p.collection, folder: p.folder } } });
      return onMove(p.id, moving.to);
    }
    // taken out again: back where it came from, or out of the collection if it was here before
    onMove(p.id, moving.from[p.id] ?? {});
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
  const linkTargets = useMemo(() => {
    if (!linking) return [];
    const into = new Set(links.filter((l) => l.ids.includes(linking.id)).map((l) => l.name));
    return collectionsOf(problems, created)
      .map(([c]) => c)
      .filter((c) => c !== linking.collection && !into.has(c));
  }, [linking, links, problems, created]);
  /** the puzzle in the menu is shown in the selected collection only through a link */
  const linkedHere =
    !!menu && !!active && menu.collection !== active && links.some((l) => l.name === active && l.ids.includes(menu.id));
  /** a collection or folder whose puzzles are added or removed together (long press or double tap on its chip) */
  const [bulk, setBulk] = useState<{ title: string; ids: string[]; collection?: string } | null>(null);
  const added = addTo ? problems.filter((p) => inCategory(learning, addTo, p.id)).length : 0;
  // with a collection (or a folder of it) selected, one button adds or removes everything shown
  const missing = addTo ? shown.filter((p) => !inCategory(learning, addTo, p.id)) : [];
  const scope = folder ? 'this folder' : 'this collection';

  const header = moving ? (
    <View style={{ gap: 12 }}>
      <ScreenHeader
        title="Move puzzles"
        subtitle={`to ${movingTo} · ${problems.filter(isThere).length} in it`}
        onBack={() => setMoving(null)}
      />
      <View style={{ flexDirection: 'row' }}>
        <Btn label="Done" onPress={() => setMoving(null)} />
      </View>
    </View>
  ) : (
    <View style={{ gap: 12 }}>
      <ScreenHeader
        title={addTo ? 'Add puzzles' : 'Browse'}
        subtitle={
          addTo ? `to ${NAMES[addTo]} · ${added} added so far` : `${pool.length} ${showHidden ? 'hidden ' : ''}puzzles`
        }
        onBack={onBack}
      />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Btn label="New puzzle" onPress={() => onNew(here)} />
        <Btn label="New question" kind="ghost" onPress={() => onNewQuestion(here)} />
        <Btn label="New from game" kind="ghost" onPress={() => onFromGame(here)} />
        <Btn label="+ SGF" kind="ghost" accessibilityLabel="Import SGF files" onPress={() => onImport(here)} />
        <Btn label="New collection" kind="ghost" onPress={() => setNaming('')} />
        <Btn label={ADDED_LABEL[order]} kind="ghost" onPress={changeOrder} />
        {mine.length > 0 && (
          <Btn
            label={`Export mine (${mine.length})`}
            kind="ghost"
            accessibilityLabel="Export my puzzles as SGF"
            onPress={() => void exportPuzzles(mine, active ?? 'My puzzles')}
          />
        )}
      </View>
      {naming !== null && (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextInput
            value={naming}
            onChangeText={setNaming}
            onSubmitEditing={create}
            autoFocus
            accessibilityLabel="New collection name"
            placeholder="Collection name"
            placeholderTextColor={theme.muted}
            style={styles.input}
          />
          <Btn label="Create" disabled={!naming.trim()} onPress={create} />
          <Btn label="Cancel" kind="ghost" onPress={() => setNaming(null)} />
        </View>
      )}
      <CollectionBar
        collections={collections}
        active={active}
        onSelect={setSelected}
        folders={folders}
        folder={folder}
        onFolder={setFolder}
        onRenameCollection={onRenameCollection}
        hiddenCount={hiddenCount}
        showHidden={showHidden}
        onShowHidden={setShowHidden}
        onHide={onHideCollection}
        onMenu={({ collection, folder: path }) =>
          setBulk({
            title: path ? `${collection} / ${path.split('/').join(' / ')}` : collection,
            collection: path ? undefined : collection,
            ids: (path
              ? problems.filter((p) => p.collection === collection && inFolder(p, path))
              : membersOf(problems, links, collection)
            ).map((p) => p.id),
          })
        }
        // deleting asks about the puzzles only in this collection, also those this list leaves out
        deleteCount={active ? orphansOf(problems, links, active).length : 0}
        onDeleteCollection={onDeleteCollection}
      />
      {onlyQuestions || anyQuestions ? (
        <View style={{ flexDirection: 'row' }}>
          <Btn
            label={`Questions (${questions.length})`}
            kind={onlyQuestions ? 'solid' : 'ghost'}
            accessibilityLabel={onlyQuestions ? 'Show everything, not only questions' : 'Show only questions'}
            onPress={() => setOnlyQuestions((on) => !on)}
          />
        </View>
      ) : null}
      {here && (
        <View style={{ flexDirection: 'row' }}>
          <Btn label="Move puzzles here" kind="ghost" onPress={() => setMoving({ to: here, from: {} })} />
        </View>
      )}
      {addTo && active && shown.length > 0 && (
        <View style={{ flexDirection: 'row' }}>
          {missing.length > 0 ? (
            <Btn
              label={`Add all ${missing.length} from ${scope}`}
              accessibilityLabel={`Add all puzzles from ${scope} to ${NAMES[addTo]}`}
              onPress={() =>
                onToggleMany(
                  missing.map((p) => p.id),
                  addTo,
                  true,
                )
              }
            />
          ) : (
            <Btn
              kind="ghost"
              label={`✓ All added · Remove all from ${scope}`}
              accessibilityLabel={`Remove all puzzles of ${scope} from ${NAMES[addTo]}`}
              onPress={() =>
                onToggleMany(
                  shown.map((p) => p.id),
                  addTo,
                  false,
                )
              }
            />
          )}
        </View>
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
        renderTile={(p, width) => {
          const spaced = inCategory(learning, 'spaced', p.id);
          const question = isQuestion(p);
          const mark = question ? null : skillMark(learning, p.id);
          const isJoseki = !question && joseki.includes(p.id);
          return (
            <PuzzleTile
              problem={p}
              width={width}
              caption={captionOf(p)}
              badge={mark ? <LearningBadge mark={mark} /> : undefined}
              stats={() =>
                tileStats({
                  id: p.id,
                  history: progress[p.id],
                  learning,
                  joseki: isJoseki,
                  question,
                })
              }
              tags={[spaced ? 'Spaced repetition' : '', isJoseki ? 'Joseki' : ''].filter(Boolean)}
              actions={
                moving
                  ? [
                      {
                        label: isThere(p) ? '✓ Here' : 'Move here',
                        kind: isThere(p) ? 'solid' : 'ghost',
                        accessibilityLabel: `${isThere(p) ? 'Take' : 'Move'} ${p.title} ${isThere(p) ? 'out of' : 'to'} ${movingTo}`,
                        onPress: () => toggleMove(p),
                      },
                    ]
                  : [
                      addTo
                        ? {
                            label: inCategory(learning, addTo, p.id) ? '✓ Added' : 'Add',
                            kind: inCategory(learning, addTo, p.id) ? 'solid' : 'ghost',
                            accessibilityLabel: `${inCategory(learning, addTo, p.id) ? 'Remove' : 'Add'} ${p.title} ${
                              inCategory(learning, addTo, p.id) ? 'from' : 'to'
                            } ${NAMES[addTo]}`,
                            onPress: () => onToggleCategory(p.id, addTo, !inCategory(learning, addTo, p.id)),
                          }
                        : { label: 'Play', onPress: () => onPlay(p) },
                      {
                        label: '+',
                        kind: 'ghost',
                        compact: true,
                        accessibilityLabel: `Add ${p.title} to a study mode`,
                        onPress: () => setMenu(p),
                      },
                    ]
              }
            />
          );
        }}
      />
      <BulkMenu
        title={bulk?.title ?? null}
        total={bulk?.ids.length ?? 0}
        have={{
          spaced: bulk ? bulk.ids.filter((id) => inCategory(learning, 'spaced', id)).length : 0,
        }}
        onToggle={(category, on) => bulk && onToggleMany(bulk.ids, category, on)}
        onShare={
          onShareOgs && bulk?.collection
            ? () => {
                onShareOgs(bulk.collection!, bulk.ids);
                setBulk(null);
              }
            : undefined
        }
        onClose={() => setBulk(null)}
      />
      <LinkMenu
        title={linking?.title ?? null}
        names={linkTargets}
        onPick={(name) => {
          if (linking) onLink?.(name, [linking.id]);
          setLinking(null);
        }}
        onCreate={(name) => {
          if (!linking) return;
          onCreateCollection(name);
          onLink?.(name, [linking.id]);
          setLinking(null);
        }}
        onClose={() => setLinking(null)}
      />
      <PlusMenu
        title={menu?.title ?? null}
        question={!!menu && isQuestion(menu)}
        spaced={menu ? inCategory(learning, 'spaced', menu.id) : false}
        joseki={menu ? joseki.includes(menu.id) : false}
        onJosekiChange={(on) => menu && onJosekiChange(menu.id, on)}
        onToggle={(category, on) => menu && onToggleCategory(menu.id, category, on)}
        onExport={menu ? () => void exportPuzzle(menu) : undefined}
        onLink={
          menu && onLink
            ? () => {
                setLinking(menu);
                setMenu(null);
              }
            : undefined
        }
        onUnlink={
          menu && onUnlink && linkedHere && active
            ? () => {
                const p = menu;
                setMenu(null);
                onUnlink(active, [p.id]);
              }
            : undefined
        }
        onCreateLessons={
          menu && onCreateLessons && !isQuestion(menu)
            ? () => {
                const p = menu;
                setMenu(null);
                onCreateLessons(p);
              }
            : undefined
        }
        onEdit={
          menu
            ? () => {
                const p = menu;
                setMenu(null);
                onEdit(p);
              }
            : undefined
        }
        canEdit={!menu?.builtin}
        onOgs={
          menu && onOgs && !isQuestion(menu)
            ? () => {
                const p = menu;
                setMenu(null);
                onOgs(p);
              }
            : undefined
        }
        onOgsSent={menu?.ogsId !== undefined}
        onBroken={
          menu && !menu.builtin
            ? () => {
                const p = menu;
                setMenu(null);
                onBroken(p);
              }
            : undefined
        }
        onDelete={
          menu && !menu.builtin
            ? () => {
                const p = menu;
                setMenu(null);
                onDelete(p);
              }
            : undefined
        }
        onClose={() => setMenu(null)}
      />
    </>
  );
}

const styles = themed(() => ({
  input: {
    flex: 1,
    minWidth: 160,
    backgroundColor: theme.card,
    color: theme.text,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
}));
