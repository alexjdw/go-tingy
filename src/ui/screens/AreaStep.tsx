import { View } from 'react-native';
import { Text, TextInput } from '../components/AppText';
import {
  type Crop,
  type CropSide,
  type Game,
  type checkCrop,
  type extractPuzzle,
  cropDims,
  fitCrop,
  fullCrop,
  moveSide,
} from '../../core/sgf/fromGame';
import { Btn, theme } from '../components/theme';
import { stepStyles as styles } from './fromGameStyles';

interface Props {
  game: Game;
  start: number;
  end: number;
  crop: Crop;
  onCrop: (c: Crop) => void;
  /** the board shows the position after the last move, not the start */
  showEnd: boolean;
  onShowEnd: (on: boolean) => void;
  /** what is wrong with the area, if anything */
  check: ReturnType<typeof checkCrop> | null;
  made: ReturnType<typeof extractPuzzle> | null;
  title: string;
  onTitle: (t: string) => void;
  /** the puzzle cannot be saved yet */
  blocked: boolean;
  onSave: () => void;
  onBack: () => void;
}

const SIDES: CropSide[] = ['top', 'bottom', 'left', 'right'];

/** "New from game", step 3: choose the part of the board to keep, name the puzzle and save it. */
export function AreaStep({
  game,
  start,
  end,
  crop,
  onCrop,
  showEnd,
  onShowEnd,
  check,
  made,
  title,
  onTitle,
  blocked,
  onSave,
  onBack,
}: Props) {
  const size = cropDims(crop);
  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <Btn label="Start position" kind={showEnd ? 'ghost' : 'solid'} onPress={() => onShowEnd(false)} />
        <Btn label="After the last move" kind={showEnd ? 'solid' : 'ghost'} onPress={() => onShowEnd(true)} />
      </View>
      <Text style={styles.big}>
        Area: {size.cols}×{size.rows}
      </Text>
      {SIDES.map((side) => (
        <View key={side} style={styles.row}>
          <Text style={[styles.hint, styles.sideName]}>{side[0].toUpperCase() + side.slice(1)}</Text>
          <Btn
            label="−"
            kind="ghost"
            accessibilityLabel={`Move ${side} side in`}
            onPress={() => onCrop(moveSide(crop, side, -1, game.dims))}
          />
          <Btn
            label="+"
            kind="ghost"
            accessibilityLabel={`Move ${side} side out`}
            onPress={() => onCrop(moveSide(crop, side, 1, game.dims))}
          />
        </View>
      ))}
      <View style={styles.row}>
        <Btn label="Fit to the moves" kind="ghost" onPress={() => onCrop(fitCrop(game, start, end))} />
        <Btn label="Whole board" kind="ghost" onPress={() => onCrop(fullCrop(game.dims))} />
      </View>

      {check?.outside.length ? (
        <Text style={styles.warn}>
          {check.outside.length === 1 ? 'Move' : 'Moves'} {check.outside.slice(0, 6).join(', ')}
          {check.outside.length > 6 ? '…' : ''} {check.outside.length === 1 ? 'is' : 'are'} outside this area. Make the
          area bigger, or go back and choose other moves.
        </Text>
      ) : check?.differs != null ? (
        <Text style={styles.warn}>
          With this area, move {check.differs} does not play out as in the game, because the cut edge is treated as the
          edge of the board. Make the area bigger on that side.
        </Text>
      ) : null}
      {made?.validation.errors.map((e) => (
        <Text key={e} style={styles.warn}>
          {e}
        </Text>
      ))}

      <TextInput
        value={title}
        onChangeText={onTitle}
        placeholder="Title"
        placeholderTextColor={theme.muted}
        style={styles.input}
      />
      <Btn label="Save puzzle" onPress={onSave} disabled={blocked} />
      <View style={styles.row}>
        <Btn label="‹ Back" kind="ghost" onPress={onBack} />
      </View>
    </View>
  );
}
