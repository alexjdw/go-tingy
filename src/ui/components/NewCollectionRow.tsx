import { useState } from 'react';
import { View } from 'react-native';
import { TextInput } from './AppText';
import { Btn, theme, themed } from './theme';

interface Props {
  /** the name, trimmed and not empty */
  onCreate: (name: string) => void;
  onCancel: () => void;
}

/** The name of a new collection being typed, with Create and Cancel. */
export function NewCollectionRow({ onCreate, onCancel }: Props) {
  const [name, setName] = useState('');
  const create = () => {
    if (name.trim()) onCreate(name.trim());
  };
  return (
    <View style={styles.row}>
      <TextInput
        value={name}
        onChangeText={setName}
        onSubmitEditing={create}
        autoFocus
        accessibilityLabel="New collection name"
        placeholder="Collection name"
        placeholderTextColor={theme.muted}
        style={styles.input}
      />
      <Btn label="Create" disabled={!name.trim()} onPress={create} />
      <Btn label="Cancel" kind="ghost" onPress={onCancel} />
    </View>
  );
}

const styles = themed(() => ({
  row: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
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
