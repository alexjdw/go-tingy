import { memo } from 'react';
import { View } from 'react-native';
import { cachedPreview } from '../../core/go/thumbnail';
import { type LessonFlow, flatten, moveItem, restart, updateItem } from '../../core/sgf/lessonFlow';
import type { Section } from '../../core/sgf/lesson';
import { Text, TextInput } from '../components/AppText';
import { BoardView } from '../components/Board';
import { Btn, theme, themed } from '../components/theme';

const noop = () => {};

/** A small picture of a section's starting position. */
const SectionThumb = memo(function SectionThumb({ sgf }: { sgf: string }) {
  const p = cachedPreview(sgf);
  return (
    <BoardView
      board={p.board}
      view={p.view}
      width={72}
      last={null}
      hints={[]}
      markup={[]}
      onPlay={noop}
      open={p.open}
      disabled
      seed={sgf}
      small
    />
  );
});

interface Props {
  flow: LessonFlow;
  onFlow: (f: LessonFlow) => void;
  /** chopping a section from the Editor: the pieces replace it */
  onChop?: (pieces: Section[]) => void;
  /** open the Editor on each section in turn */
  onEditSections?: (flow: LessonFlow) => void;
  /** on to choosing where the lessons go */
  onNext: () => void;
}

/** Create Lessons, step 2: rename, leave out or reorder the sections the cuts made. */
export function LessonSectionsPanel({ flow, onFlow, onChop, onEditSections, onNext }: Props) {
  const included = flatten(flow);
  return (
    <>
      <Text style={styles.hint}>
        {onChop
          ? 'These pieces replace the section. Rename, leave out or reorder them.'
          : 'Rename, leave out or reorder the sections. Edit them one by one next, or go straight on.'}
      </Text>
      {flow.items.map((it, i) => (
        <View key={it.id} style={[styles.card, !it.include && { opacity: 0.55 }]}>
          <SectionThumb sgf={it.sgf} />
          <View style={styles.grow}>
            <TextInput
              style={styles.input}
              value={it.title}
              onChangeText={(t) => onFlow(updateItem(flow, i, { title: t }))}
              accessibilityLabel={`Title of section ${i + 1}`}
            />
            <View style={styles.row}>
              <Btn
                label={it.include ? 'Included' : 'Left out'}
                kind={it.include ? 'solid' : 'ghost'}
                onPress={() => onFlow(updateItem(flow, i, { include: !it.include }))}
                accessibilityLabel={`${it.include ? 'Leave out' : 'Include'} section ${i + 1}`}
              />
              <Btn
                label="▲"
                kind="ghost"
                onPress={() => onFlow(moveItem(flow, i, -1))}
                disabled={i === 0}
                accessibilityLabel={`Move section ${i + 1} up`}
              />
              <Btn
                label="▼"
                kind="ghost"
                onPress={() => onFlow(moveItem(flow, i, 1))}
                disabled={i === flow.items.length - 1}
                accessibilityLabel={`Move section ${i + 1} down`}
              />
            </View>
          </View>
        </View>
      ))}
      {onChop ? (
        <Btn label="Use these pieces" onPress={() => onChop(included)} disabled={included.length === 0} />
      ) : (
        <>
          {onEditSections ? (
            <Btn label="Edit sections" onPress={() => onEditSections(restart(flow))} disabled={included.length === 0} />
          ) : null}
          <Btn
            label="Next: choose where they go"
            kind={onEditSections ? 'ghost' : 'solid'}
            onPress={onNext}
            disabled={included.length === 0}
          />
        </>
      )}
    </>
  );
}

const styles = themed(() => ({
  hint: { color: theme.muted, fontSize: 13, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  grow: { flex: 1 },
  card: { flexDirection: 'row', gap: 10, backgroundColor: theme.card, borderRadius: 8, padding: 8 },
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
