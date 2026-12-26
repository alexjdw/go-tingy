import { useState } from 'react';
import { View } from 'react-native';
import { Text, TextInput } from '../components/AppText';
import { Btn, theme } from '../components/theme';
import { stepStyles as styles } from './fromGameStyles';

interface Props {
  notice: string;
  onPick: () => void;
  /** the pasted SGF text */
  onOpen: (text: string) => void;
}

/** "New from game", step 1: a game file, or its SGF pasted in. */
export function GameStep({ notice, onPick, onOpen }: Props) {
  const [paste, setPaste] = useState('');
  return (
    <View style={styles.panel}>
      <Text style={styles.hint}>
        Pick a game (.sgf, .sgf.gz or .zip), or paste its SGF text. You then choose the moves and the part of the board
        to turn into a puzzle.
      </Text>
      <Btn label="Choose a game file…" onPress={onPick} />
      <TextInput
        value={paste}
        onChangeText={setPaste}
        placeholder="…or paste SGF text here"
        placeholderTextColor={theme.muted}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.input, { height: 110, textAlignVertical: 'top' }]}
      />
      <Btn label="Use pasted game" kind="ghost" disabled={!paste.trim()} onPress={() => onOpen(paste)} />
      {notice ? <Text style={styles.warn}>{notice}</Text> : null}
    </View>
  );
}
