import { View } from 'react-native';
import { Text } from '../components/AppText';
import type { Game } from '../../core/sgf/fromGame';
import { coordName } from '../../core/sgf/parser';
import { InfoTitle } from '../components/InfoTitle';
import { Btn } from '../components/theme';
import { Scrubber } from './Scrubber';
import { stepStyles as styles } from './fromGameStyles';

interface Props {
  game: Game;
  /** the move shown, 1-based */
  cursor: number;
  /** the solution is moves `start + 1` to `end` */
  start: number;
  end: number;
  onCursor: (n: number) => void;
  /** go forward (or back, negative) by this many moves */
  onStep: (by: number) => void;
  onFirst: () => void;
  onLast: () => void;
  onBack: () => void;
  onNext: () => void;
}

const who = (c: 'B' | 'W') => (c === 'B' ? 'Black' : 'White');

/** "New from game", step 2: scrub through the game and choose the first and the last move of the solution. */
export function MovesStep({ game, cursor, start, end, onCursor, onStep, onFirst, onLast, onBack, onNext }: Props) {
  const total = game.moves.length;
  const move = cursor >= 1 ? game.moves[cursor - 1] : null;
  const range = `moves ${start + 1}–${end}`;
  return (
    <View style={styles.panel}>
      <Text style={styles.big}>
        Move {cursor} of {total}
        {move ? ` · ${who(move.color)} ${move.point ? coordName(move.point, game.dims) : 'passes'}` : ''}
      </Text>
      <Scrubber total={total} value={cursor} first={start + 1} last={end} onChange={onCursor} />
      <View style={styles.row}>
        <Btn label="‹‹" kind="ghost" accessibilityLabel="Back 10 moves" onPress={() => onStep(-10)} />
        <Btn label="‹" kind="ghost" accessibilityLabel="Back one move" onPress={() => onStep(-1)} />
        <Btn label="›" kind="ghost" accessibilityLabel="Forward one move" onPress={() => onStep(1)} />
        <Btn label="››" kind="ghost" accessibilityLabel="Forward 10 moves" onPress={() => onStep(10)} />
      </View>
      <View style={styles.row}>
        <Btn label="First move here" onPress={onFirst} />
        <Btn label="Last move here" onPress={onLast} />
      </View>
      <InfoTitle
        title={`Solution: ${range} (${end - start} move${end - start === 1 ? '' : 's'})`}
        titleStyle={styles.hint}
        tip={`The puzzle starts with the board as it is just before move ${start + 1}, and its solution is ${range}.`}
      />
      <View style={styles.row}>
        <Btn label="‹ Back" kind="ghost" onPress={onBack} />
        <Btn label="Next ›" onPress={onNext} />
      </View>
    </View>
  );
}
