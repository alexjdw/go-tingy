import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './AppText';
import { Btn, theme, themed } from './theme';

export interface DropdownOption {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
}

interface Props {
  /** the button's text; a down caret is added */
  label: string;
  options: DropdownOption[];
  kind?: 'solid' | 'ghost';
}

/** A button that opens a short list of choices under it. Choosing one, or pressing outside the list, closes it. */
export function DropdownButton({ label, options, kind = 'ghost' }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ zIndex: open ? 20 : 0 }}>
      <Btn label={`${label} ▾`} accessibilityLabel={label} kind={kind} onPress={() => setOpen((o) => !o)} />
      {open && (
        <>
          {/* a huge invisible layer behind the list, so that pressing anywhere else closes it */}
          <Pressable style={styles.outside} onPress={() => setOpen(false)} accessibilityLabel="Close list" />
          <View style={styles.list}>
            {options.map((o) => (
              <Pressable
                key={o.label}
                style={styles.item}
                accessibilityRole="button"
                accessibilityLabel={o.accessibilityLabel ?? o.label}
                onPress={() => {
                  setOpen(false);
                  o.onPress();
                }}
              >
                <Text style={styles.text}>{o.label}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const styles = themed(() => ({
  outside: { position: 'absolute', top: -3000, left: -3000, width: 6000, height: 6000 },
  list: {
    position: 'absolute',
    top: '100%',
    left: 0,
    marginTop: 4,
    minWidth: 170,
    backgroundColor: theme.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.line,
    paddingVertical: 4,
  },
  item: { paddingVertical: 10, paddingHorizontal: 14 },
  text: { color: theme.text, fontSize: 15 },
}));
