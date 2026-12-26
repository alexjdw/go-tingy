import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../components/AppText';
import type { Problem } from '../../data/samples';
import type { CollectionLink } from '../../domain/progress/collectionLinks';
import { easiestFirst, isEasy, zeroScore } from '../../domain/progress/practice';
import { type ProgressMap, computeSkill } from '../../domain/progress/skill';
import { CollectionBar } from '../components/CollectionBar';
import { useCollectionFilter } from '../components/useCollectionFilter';
import { PuzzleGrid } from '../components/PuzzleGrid';
import { PuzzleTile } from '../components/PuzzleTile';
import { ScreenHeader } from '../components/ScreenHeader';
import { Btn, theme, themed } from '../components/theme';

interface Props {
  /** the puzzles in spaced repetition */
  problems: Problem[];
  /** puzzles linked into a collection besides their home */
  links?: CollectionLink[];
  progress: ProgressMap;
  onRemove: (p: Problem) => void;
  onRemoveMany: (ids: string[]) => void;
  onBack: () => void;
}

/**
 * "Prune puzzles": the spaced-repetition puzzles, easiest first, each with a Remove button. A collection (or a folder
 * of it) can be chosen and removed whole, and so can every puzzle with a score of 0 among those shown; both ask twice.
 * Removing keeps a puzzle's scores, so it can be added back later.
 */
export function Prune({ problems, links, progress, onRemove, onRemoveMany, onBack }: Props) {
  const { collections, active, setSelected, folders, folder, setFolder, shown } = useCollectionFilter(
    problems,
    [],
    [],
    undefined,
    links,
  );
  const ordered = useMemo(() => {
    const byId = new Map(shown.map((p) => [p.id, p]));
    return easiestFirst(
      shown.map((p) => p.id),
      progress,
    ).map((id) => byId.get(id)!);
  }, [shown, progress]);
  const unscored = useMemo(
    () =>
      zeroScore(
        shown.map((p) => p.id),
        progress,
      ),
    [shown, progress],
  );
  /** which bulk button was tapped once, and for which list: another list asks afresh */
  const [confirm, setConfirm] = useState<string | null>(null);
  const scope = `${active ?? ''}/${folder ?? ''}`;
  const bulk = (name: string, label: string, ids: string[]) => {
    const key = `${name}:${scope}`;
    return (
      <Btn
        label={confirm === key ? `Tap again to remove ${ids.length}` : `${label} (${ids.length})`}
        kind="ghost"
        onPress={() => {
          if (confirm !== key) return setConfirm(key);
          setConfirm(null);
          onRemoveMany(ids);
        }}
      />
    );
  };
  const easy = ordered.filter((p) => isEasy(computeSkill(progress[p.id]).level)).length;

  const header = (
    <View style={{ gap: 12 }}>
      <ScreenHeader
        title="Prune puzzles"
        subtitle={
          easy
            ? `${easy} look easy now (silver or gold). Remove the ones you no longer need to review.`
            : 'Remove puzzles you no longer need to review. The easiest are listed first.'
        }
        onBack={onBack}
      />
      <CollectionBar
        collections={collections}
        active={active}
        onSelect={setSelected}
        folders={folders}
        folder={folder}
        onFolder={setFolder}
      />
      {active || unscored.length ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {active
            ? bulk(
                'all',
                folder ? 'Remove this folder' : 'Remove this collection',
                shown.map((p) => p.id),
              )
            : null}
          {unscored.length ? bulk('zero', 'Remove all with 0 score', unscored) : null}
        </View>
      ) : null}
      {unscored.length ? (
        <Text style={styles.note}>0 score: never attempted, or never solved. Removing keeps the scores.</Text>
      ) : null}
    </View>
  );

  return (
    <PuzzleGrid
      key={scope}
      data={ordered}
      keyExtractor={(p) => p.id}
      header={header}
      empty="No puzzles in spaced repetition."
      renderTile={(p, width) => {
        const skill = computeSkill(progress[p.id]);
        return (
          <PuzzleTile
            problem={p}
            width={width}
            caption={
              skill.attempts
                ? `${skill.level} · ${Math.round(skill.accuracy * 100)}% accurate (${skill.attempts})`
                : 'not attempted yet'
            }
            tags={isEasy(skill.level) ? ['looks easy'] : []}
            actions={[
              {
                label: 'Remove',
                kind: 'ghost',
                accessibilityLabel: `Remove ${p.title} from spaced repetition`,
                onPress: () => onRemove(p),
              },
            ]}
          />
        );
      }}
    />
  );
}

const styles = themed(() => ({
  note: { color: theme.muted, fontSize: 13 },
}));
