import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Text } from './AppText';
import type { Category } from '../../domain/progress/learning';
import { IconButton } from './IconButton';
import { Btn, theme, themed } from './theme';

/** What the greyed-out Edit button says on hover. */
const BUILT_IN_HINT = 'This puzzle is built in and cannot be edited.';

interface Props {
  /** the puzzle's name; the menu is closed when null */
  title: string | null;
  spaced: boolean;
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
  /** mark the puzzle as broken (not correct): it leaves every mode until it is fixed */
  onBroken?: () => void;
  /** send the puzzle to OGS (online-go.com); shown where that is possible */
  onOgs?: () => void;
  /** the puzzle is already on OGS: sending updates it */
  onOgsSent?: boolean;
  /** a multiple choice question: no joseki mode or SGF export */
  question?: boolean;
  onClose: () => void;
}

/** The "+" menu: add the puzzle to (or remove it from) spaced repetition. */
export function PlusMenu({
  title,
  spaced,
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
  onBroken,
  onOgs,
  onOgsSent,
  question = false,
  onClose,
}: Props) {
  const showJoseki = !!onJosekiChange && !question;
  const noun = question ? 'question' : 'puzzle';
  const [caption, setCaption] = useState<string | null>(null);
  /** the "..." row, for what is easy to tap by mistake */
  const [more, setMore] = useState(false);
  return (
    <Modal transparent visible={title !== null} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close menu">
        <Pressable style={styles.sheet} onPress={() => {}} accessibilityViewIsModal>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <View style={styles.row}>
            <IconButton
              icon="spaced"
              large
              on={spaced}
              label={spaced ? '✓ Spaced repetition (tap to remove)' : 'Add to spaced repetition'}
              onPress={() => onToggle('spaced', !spaced)}
              onHover={setCaption}
            />
          </View>
          {showJoseki ||
          onEdit ||
          onDelete ||
          onExport ||
          onLink ||
          onUnlink ||
          onCreateLessons ||
          onBroken ||
          onOgs ? (
            <View style={[styles.row, styles.more]}>
              {onJosekiChange && !question ? (
                <IconButton
                  icon="joseki"
                  on={joseki}
                  label={joseki ? '✓ Joseki mode (tap to turn off)' : 'Joseki mode: play both sides'}
                  onPress={() => onJosekiChange(!joseki)}
                  onHover={setCaption}
                />
              ) : null}
              {onLink ? (
                <IconButton icon="link" label="Add to another collection…" onPress={onLink} onHover={setCaption} />
              ) : null}
              {onUnlink ? (
                <IconButton icon="unlink" label="Remove from this collection" onPress={onUnlink} onHover={setCaption} />
              ) : null}
              {onExport && !question ? (
                <IconButton icon="export" label="Export SGF" onPress={onExport} onHover={setCaption} />
              ) : null}
              {onCreateLessons && !question ? (
                <IconButton icon="lessons" label="Create Lessons" onPress={onCreateLessons} onHover={setCaption} />
              ) : null}
              {onEdit ? (
                <IconButton
                  icon="edit"
                  label={`Edit ${noun}`}
                  onPress={onEdit}
                  disabled={!canEdit}
                  hint={canEdit ? undefined : BUILT_IN_HINT}
                  onHover={setCaption}
                />
              ) : null}
              {onOgs ? (
                <IconButton
                  icon="ogs"
                  label={onOgsSent ? 'Update on OGS' : 'Send to OGS'}
                  onPress={onOgs}
                  onHover={setCaption}
                />
              ) : null}
              {onBroken ? (
                <IconButton
                  icon="more"
                  on={more}
                  label="More"
                  onPress={() => setMore((m) => !m)}
                  onHover={setCaption}
                />
              ) : null}
              {onDelete ? (
                <IconButton icon="delete" danger label={`Delete ${noun}`} onPress={onDelete} onHover={setCaption} />
              ) : null}
            </View>
          ) : null}
          {onBroken && more ? (
            <View style={styles.row}>
              <IconButton icon="broken" label={`Mark ${noun} as broken`} onPress={onBroken} onHover={setCaption} />
            </View>
          ) : null}
          <Text style={styles.sub} accessibilityLiveRegion="polite">
            {caption?.replace(/^✓ /, '') ?? 'Hover or long press an icon to see what it does.'}
          </Text>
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
  // a fixed height, so that a longer caption never moves the icons above it
  sub: { color: theme.muted, fontSize: 13, lineHeight: 18, height: 36 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  more: { gap: 10, marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.line },
}));
