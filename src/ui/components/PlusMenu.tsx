import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Text } from './AppText';
import type { Problem } from '../../data/samples';
import { isQuestion } from '../../core/quiz/quiz';
import type { Category } from '../../domain/progress/learning';
import { IconButton } from './IconButton';
import { Btn, theme, themed } from './theme';

/** What the greyed-out Edit button says on hover. */
const BUILT_IN_HINT = 'This puzzle is built in and cannot be edited.';

/**
 * What the menu can do with its puzzle. Each action gets the puzzle; the menu shows an item only where it makes sense for
 * that puzzle (no Delete or Mark as broken for a built-in one, no joseki mode or SGF export for a question) and for the
 * actions the screen offers (leave an optional one out to hide its item).
 */
export interface PuzzleMenuActions {
  /** add the puzzle to a study mode or take it out; the menu stays open */
  toggle: (p: Problem, category: Category, on: boolean) => void;
  /** joseki mode: the puzzle is played from both sides, wherever it is studied; the menu stays open */
  josekiChange?: (p: Problem, on: boolean) => void;
  /** open the Editor; greyed out, with the reason on hover, for a built-in puzzle */
  edit: (p: Problem) => void;
  remove: (p: Problem) => void;
  /** mark the puzzle as broken (not correct): it leaves every mode until it is fixed */
  broken: (p: Problem) => void;
  /** save the puzzle to a file (any puzzle, built-in ones too); the menu stays open */
  export?: (p: Problem) => void;
  /** put the puzzle in one more collection (a link; the puzzle is not copied) */
  link?: (p: Problem) => void;
  /** shown on a puzzle seen in a collection it is only linked into: take it out of that collection */
  unlink?: (p: Problem) => void;
  /** teacher mode: cut the puzzle into lessons */
  createLessons?: (p: Problem) => void;
  /** send the puzzle to OGS (online-go.com); shown where that is possible */
  ogs?: (p: Problem) => void;
}

interface Props {
  /** the puzzle the menu is for; the menu is closed when null */
  puzzle: Problem | null;
  spaced: boolean;
  joseki: boolean;
  /** the puzzle is in New Learning; `newFull`: there is no room there for another */
  learningNew: boolean;
  newFull: boolean;
  actions: PuzzleMenuActions;
  onClose: () => void;
}

/** The "+" menu: add the puzzle to (or remove it from) spaced repetition, and what else can be done with it. */
export function PlusMenu({ puzzle, spaced, joseki, learningNew, newFull, actions, onClose }: Props) {
  const title = puzzle?.title ?? null;
  const question = !!puzzle && isQuestion(puzzle);
  const builtin = !!puzzle?.builtin;
  const noun = question ? 'question' : 'puzzle';
  /** an action run on the puzzle after the menu closes, or on the open menu (`keep`) */
  const close = (f?: (p: Problem) => void) =>
    f && puzzle
      ? () => {
          onClose();
          f(puzzle);
        }
      : undefined;
  const keep = (f?: (p: Problem) => void) => (f && puzzle ? () => f(puzzle) : undefined);
  const onToggle = (category: Category, on: boolean) => puzzle && actions.toggle(puzzle, category, on);
  const josekiChange = actions.josekiChange;
  const onJosekiChange = josekiChange && puzzle ? (on: boolean) => josekiChange(puzzle, on) : undefined;
  const onEdit = close(actions.edit);
  const canEdit = !builtin;
  const onDelete = builtin ? undefined : close(actions.remove);
  const onBroken = builtin ? undefined : close(actions.broken);
  const onExport = keep(actions.export);
  const onLink = close(actions.link);
  const onUnlink = close(actions.unlink);
  const onCreateLessons = close(actions.createLessons);
  const onOgs = question ? undefined : close(actions.ogs);
  const onOgsSent = puzzle?.ogsId !== undefined;
  const showJoseki = !!onJosekiChange && !question;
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
            {question ? null : (
              <IconButton
                icon="new"
                large
                on={learningNew}
                disabled={!learningNew && newFull}
                label={learningNew ? '✓ New Learning (tap to remove)' : 'Add to New Learning'}
                hint={!learningNew && newFull ? 'New Learning is full.' : undefined}
                onPress={() => onToggle('new', !learningNew)}
                onHover={setCaption}
              />
            )}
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
