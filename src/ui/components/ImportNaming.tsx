import { View } from 'react-native';
import { Text, TextInput } from './AppText';
import { Btn, theme, themed } from './theme';

interface Props {
  /** how many puzzles are about to be imported */
  count: number;
  keepsFolders: boolean;
  /** collections that exist, to say when the import adds to one */
  collectionNames: string[];
  name: string;
  onName: (name: string) => void;
  /** the folder of the collection they go in; left out when the import makes a collection of its own */
  folder?: string;
  onFolder: (folder: string) => void;
  onBack: () => void;
  /** null: in no collection */
  onImport: (name: string | null) => void;
}

/** The last step of an import of several puzzles: what to call the collection, and the folder when one was open. */
export function ImportNaming(p: Props) {
  const input = { placeholderTextColor: theme.muted, style: styles.input };
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Name this collection</Text>
      <Text style={styles.hint}>
        {p.count} puzzles will go into one collection
        {p.keepsFolders ? ', keeping their folders' : ''}.
        {p.collectionNames.includes(p.name.trim()) ? ' A collection with this name exists: they are added to it.' : ''}
      </Text>
      <TextInput
        value={p.name}
        onChangeText={p.onName}
        autoFocus
        accessibilityLabel="Collection name"
        placeholder="Collection name"
        {...input}
      />
      {p.folder !== undefined ? (
        <TextInput
          value={p.folder}
          onChangeText={p.onFolder}
          accessibilityLabel="Folder name"
          placeholder="Folder (none)"
          {...input}
        />
      ) : null}
      <View style={styles.footer}>
        <Btn label="Back" kind="ghost" onPress={p.onBack} />
        <Btn label="No collection" kind="ghost" onPress={() => p.onImport(null)} />
        <Btn label={`Import ${p.count}`} disabled={!p.name.trim()} onPress={() => p.onImport(p.name)} />
      </View>
    </View>
  );
}

const styles = themed(() => ({
  wrap: { gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.card },
  title: { color: theme.text, fontSize: 15, fontWeight: '600' },
  hint: { color: theme.muted, fontSize: 13 },
  input: { backgroundColor: theme.card, color: theme.text, borderRadius: 8, padding: 12, fontSize: 14 },
  footer: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end', paddingTop: 10 },
}));
