import { ScrollView, View } from 'react-native';
import { Text } from '../components/AppText';
import type { Problem } from '../../data/samples';
import { isQuestion } from '../../core/quiz/quiz';
import { ScreenHeader } from '../components/ScreenHeader';
import { Btn, theme, themed } from '../components/theme';

interface Props {
  /** the puzzles marked as broken */
  problems: Problem[];
  onEdit: (p: Problem) => void;
  /** it is correct after all, or has been fixed: put it back in every mode */
  onFixed: (p: Problem) => void;
  onDelete: (p: Problem) => void;
  onBack: () => void;
}

/** "Review broken": the puzzles marked as not correct, which are in no mode. Each can be edited, put back, or deleted. */
export function BrokenScreen({ problems, onEdit, onFixed, onDelete, onBack }: Props) {
  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <ScreenHeader
        title="Broken puzzles"
        subtitle={
          problems.length
            ? 'These are left out of every mode. Edit one to fix it, then mark it as fixed to put it back.'
            : 'Nothing is marked as broken. Use Mark as broken on a puzzle that does not look correct.'
        }
        onBack={onBack}
      />
      {problems.map((p) => (
        <View key={p.id} style={styles.card}>
          <Text style={styles.title} numberOfLines={2}>
            {p.title}
          </Text>
          {p.collection ? (
            <Text style={styles.sub} numberOfLines={1}>
              {p.collection}
              {p.folder ? ` / ${p.folder}` : ''}
            </Text>
          ) : null}
          <View style={styles.row}>
            <Btn
              label={isQuestion(p) ? 'Edit question' : 'Edit puzzle'}
              accessibilityLabel={`Edit ${p.title}`}
              onPress={() => onEdit(p)}
            />
            <Btn
              label="Mark as fixed"
              accessibilityLabel={`Mark ${p.title} as fixed`}
              kind="ghost"
              onPress={() => onFixed(p)}
            />
            <Btn label="Delete" accessibilityLabel={`Delete ${p.title}`} kind="ghost" onPress={() => onDelete(p)} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = themed(() => ({
  wrap: { padding: 16, gap: 12 },
  card: { backgroundColor: theme.card, borderRadius: 12, padding: 14, gap: 8 },
  title: { color: theme.text, fontSize: 16, fontWeight: '700' },
  sub: { color: theme.muted, fontSize: 13 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
}));
