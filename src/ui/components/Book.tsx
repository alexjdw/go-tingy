import { Pressable, View } from 'react-native';
import { Text } from './AppText';
import { theme, themed } from './theme';

/** Muted cover colors; a book's color comes from its name, so it is the same one every time. */
const COVERS = ['#9e3d3d', '#3d6e9e', '#3f8060', '#8a6a2c', '#6a4b8f', '#9a5a2e', '#2f7a7a', '#7a3e63'];
const coverOf = (name: string) =>
  COVERS[[...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % COVERS.length];

export const BOOK_W = 94;
export const BOOK_H = 118;
/** Everything one book takes: the room to be pulled out, the book and the shelf under it. */
export const BOOK_ROW = 10 + BOOK_H + 8;

interface Props {
  name: string;
  count: number;
  selected: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}

/**
 * A collection as a book standing on a shelf: a colored cover with its name and how many puzzles it holds, and the plank
 * it stands on. The open one is pulled out. The shelf is the bottom edge of the space around each book, so the books of a
 * row stand on one plank.
 */
export function Book({ name, count, selected, onPress, onLongPress }: Props) {
  const color = coverOf(name);
  return (
    <View style={styles.slot}>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={450}
        accessibilityRole="button"
        accessibilityLabel={`${name} (${count})`}
        accessibilityState={{ selected }}
        style={({ pressed }) => [
          styles.book,
          { backgroundColor: color },
          selected && styles.out,
          pressed && { opacity: 0.8 },
        ]}
      >
        <View style={styles.spine} />
        <Text style={styles.title} numberOfLines={5}>{`${name} (${count})`}</Text>
      </Pressable>
    </View>
  );
}

const styles = themed(() => ({
  slot: { paddingTop: 10, paddingHorizontal: 3, borderBottomWidth: 8, borderBottomColor: '#8a5a32' },
  book: {
    width: BOOK_W,
    height: BOOK_H,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 8,
    overflow: 'hidden',
    justifyContent: 'center',
    paddingLeft: 18,
    paddingRight: 8,
  },
  out: { transform: [{ translateY: -10 }], borderWidth: 3, borderColor: theme.text },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 10, backgroundColor: 'rgba(0,0,0,0.28)' },
  title: { color: '#fff', fontWeight: '700', fontSize: 13, lineHeight: 17 },
}));
