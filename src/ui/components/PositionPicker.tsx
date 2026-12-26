import { View } from 'react-native';
import { useMemo, useState } from 'react';
import type { Problem } from '../../data/samples';
import { copyPosition } from '../../core/quiz/position';
import { isQuestion } from '../../core/quiz/quiz';
import { CollectionBar } from './CollectionBar';
import { useCollectionFilter } from './useCollectionFilter';
import { PuzzleGrid } from './PuzzleGrid';
import { PuzzleTile } from './PuzzleTile';
import { Btn } from './theme';
import { ScreenHeader } from './ScreenHeader';

/**
 * "Copy from a puzzle": choose a puzzle whose starting position is taken (without its moves): the part of the board it
 * shows, or the whole board.
 */
export function PositionPicker({
  problems,
  onPick,
  onCancel,
}: {
  problems: Problem[];
  onPick: (sgf: string) => void;
  onCancel: () => void;
}) {
  const [whole, setWhole] = useState(false);
  const puzzles = useMemo(() => problems.filter((p) => !isQuestion(p) && p.sgf), [problems]);
  const { collections, active, setSelected, folders, folder, setFolder, shown } = useCollectionFilter(puzzles);
  return (
    <PuzzleGrid
      key={`${active ?? ''}/${folder ?? ''}`}
      data={shown}
      keyExtractor={(p) => p.id}
      empty="No puzzles to copy from."
      header={
        <View style={{ gap: 12 }}>
          <ScreenHeader title="Copy from a puzzle" subtitle="Its starting position is copied." onBack={onCancel} />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn label="Only the part shown" kind={whole ? 'ghost' : 'solid'} onPress={() => setWhole(false)} />
            <Btn label="Whole board" kind={whole ? 'solid' : 'ghost'} onPress={() => setWhole(true)} />
          </View>
          <CollectionBar
            collections={collections}
            active={active}
            onSelect={setSelected}
            folders={folders}
            folder={folder}
            onFolder={setFolder}
          />
        </View>
      }
      renderTile={(p, width) => (
        <PuzzleTile
          problem={p}
          width={width}
          actions={[
            {
              label: 'Copy',
              onPress: () => {
                const sgf = copyPosition(p.sgf, !whole);
                if (sgf) onPick(sgf);
              },
            },
          ]}
        />
      )}
    />
  );
}
