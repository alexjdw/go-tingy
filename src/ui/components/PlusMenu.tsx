import { Modal, Pressable, View } from 'react-native';
import { Text } from './AppText';
import type { Category } from '../../progress/learning';
import { Btn, theme, themed } from './theme';

/** What the greyed-out Edit button says on hover. */
export const BUILT_IN_HINT = 'This puzzle is built in and cannot be edited.';

interface Props {
  /** the puzzle's name; the menu is closed when null */
  title: string | null;
  spaced: boolean;
  learning: boolean;
  /** joseki mode: the puzzle is played from both sides, wherever it is studied */
  joseki?: boolean;
  onJosekiChange?: (on: boolean) => void;
  onToggle: (category: Category, on: boolean) => void;
  /** opens the Editor; shown greyed out, with the reason on hover, when `canEdit` is false */
  onEdit?: () => void;
  /** false for the built-in puzzles, which cannot be edited */
  canEdit?: boolean;
  onDelete?: () => void;
  /** save the puzzle to a file (any puzzle, built-in ones too) */
  onExport?: () => void;
  /** put the puzzle in one more collection (a link; the puzzle is not copied) */
  onLink?: () => void;
  /** shown on a puzzle seen in a collection it is only linked into: take it out of that collection */
  onUnlink?: () => void;
  /** teacher mode: cut the puzzle into lessons (never shown for a question) */
  onCreateLessons?: () => void;
  /** a multiple choice question: no guided learning (not built yet), joseki mode or SGF export */
  question?: boolean;
  onClose: () => void;
}

/** The "+" menu: add the puzzle to (or remove it from) spaced repetition and learning. */
export function PlusMenu({
  title,
  spaced,
  learning,
  joseki,
  onJosekiChange,
  onToggle,
  onEdit,
  canEdit = true,
  onDelete,
  onExport,
  onLink,
  onUnlink,
  onCreateLessons,
  question = false,
  onClose,
}: Props) {
  const noun = question ? 'question' : 'puzzle';
  return (
    <Modal transparent visible={title !== null} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close menu">
        <Pressable style={styles.sheet} onPress={() => {}} accessibilityViewIsModal>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.sub}>Study this {noun} in:</Text>
          <Btn
            label={spaced ? '✓ Spaced repetition (tap to remove)' : 'Add to spaced repetition'}
            kind={spaced ? 'solid' : 'ghost'}
            onPress={() => onToggle('spaced', !spaced)}
          />
          {!question || learning ? (
            <Btn
              label={learning ? '✓ Guided learning (tap to remove)' : 'Add to guided learning'}
              kind={learning ? 'solid' : 'ghost'}
              onPress={() => onToggle('learning', !learning)}
            />
          ) : null}
          {onJosekiChange && !question ? (
            <Btn
              label={joseki ? '✓ Joseki mode (tap to turn off)' : 'Joseki mode: play both sides'}
              kind={joseki ? 'solid' : 'ghost'}
              onPress={() => onJosekiChange(!joseki)}
            />
          ) : null}
          {onEdit || onDelete || onExport || onLink || onUnlink || onCreateLessons ? (
            <View style={styles.more}>
              {onLink ? <Btn label="Add to another collection…" kind="ghost" onPress={onLink} /> : null}
              {onUnlink ? <Btn label="Remove from this collection" kind="ghost" onPress={onUnlink} /> : null}
              {onExport && !question ? <Btn label="Export SGF" kind="ghost" onPress={onExport} /> : null}
              {onCreateLessons && !question ? (
                <Btn label="Create Lessons" kind="ghost" onPress={onCreateLessons} />
              ) : null}
              {onEdit ? (
                <Btn
                  label={`Edit ${noun}`}
                  kind="ghost"
                  onPress={onEdit}
                  disabled={!canEdit}
                  hint={canEdit ? undefined : BUILT_IN_HINT}
                />
              ) : null}
              {onDelete ? <Btn label={`Delete ${noun}`} kind="ghost" onPress={onDelete} /> : null}
            </View>
          ) : null}
          <Btn label="Close" kind="ghost" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = themed(() => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: { backgroundColor: theme.card, borderRadius: 14, padding: 18, gap: 10, width: '100%', maxWidth: 420 },
  title: { color: theme.text, fontSize: 18, fontWeight: '700' },
  sub: { color: theme.muted, fontSize: 13 },
  more: { gap: 10, marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.line },
}));
