import type { Dispatch, SetStateAction } from 'react';
import { View } from 'react-native';
import {
  type PlaceChoice,
  collectionsFor,
  isChosen,
  toggleName,
  toggleNone,
  toggleRoot,
} from '../../core/sgf/lessonPlace';
import { Text, TextInput } from '../components/AppText';
import { ChipRow } from '../components/ChipRow';
import { Btn, theme, themed } from '../components/theme';

/** The step where the lessons are put in collections: one or more, or none. */
export function LessonPlacePanel(P: {
  collections: string[];
  choice: PlaceChoice;
  setChoice: Dispatch<SetStateAction<PlaceChoice>>;
  newName: string;
  setNewName: (t: string) => void;
  count: number;
  onSave: () => void;
}) {
  const { collections, choice, setChoice, newName, setNewName, count, onSave } = P;
  return (
    <>
      <Text style={styles.hint}>
        Pick one or more collections. A puzzle is not copied: the same puzzle shows in each. The first one you pick is
        its home.
      </Text>
      <ChipRow>
        {[...collections, ...choice.names.filter((n) => !collections.includes(n))].map((name) => (
          <Btn
            key={name}
            label={name}
            kind={choice.names.includes(name) ? 'solid' : 'ghost'}
            onPress={() => setChoice((c) => toggleName(c, name))}
          />
        ))}
        <Btn
          label="All puzzles (no collection)"
          kind={choice.root ? 'solid' : 'ghost'}
          onPress={() => setChoice(toggleRoot)}
        />
        <Btn label="None: do not save" kind={choice.none ? 'solid' : 'ghost'} onPress={() => setChoice(toggleNone)} />
      </ChipRow>
      <View style={styles.row}>
        <TextInput
          style={[styles.input, styles.grow]}
          value={newName}
          onChangeText={setNewName}
          placeholder="New collection…"
          placeholderTextColor={theme.muted}
          accessibilityLabel="New collection name"
        />
        <Btn
          label="Add"
          kind="ghost"
          disabled={!newName.trim()}
          onPress={() => {
            setChoice((c) => (c.names.includes(newName.trim()) ? c : toggleName(c, newName)));
            setNewName('');
          }}
        />
      </View>
      <Btn
        label={choice.none ? 'Next: export' : `Save ${count} puzzle${count === 1 ? '' : 's'}`}
        onPress={onSave}
        disabled={!isChosen(choice) || count === 0}
      />
    </>
  );
}

/** The last step: what was saved, and exporting the lesson as one SGF file. */
export function LessonExportPanel(P: {
  choice: PlaceChoice;
  saved: number;
  message: string;
  onExport: () => void;
  onDone: () => void;
}) {
  const { choice, saved, message, onExport, onDone } = P;
  return (
    <>
      <Text style={styles.hint}>
        {collectionsFor(choice).length
          ? `Saved ${saved} puzzle${saved === 1 ? '' : 's'}.`
          : 'Nothing was saved to the library.'}{' '}
        You can also send the lesson as one SGF file.
      </Text>
      <Btn label="Export as SGF" onPress={onExport} />
      {message ? <Text style={styles.hint}>{message}</Text> : null}
      <Btn label="Done" kind="ghost" onPress={onDone} />
    </>
  );
}

const styles = themed(() => ({
  hint: { color: theme.muted, fontSize: 13, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  grow: { flex: 1 },
  input: {
    color: theme.text,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.muted,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 15,
  },
}));
