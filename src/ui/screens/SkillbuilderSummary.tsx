import { ScrollView, View } from 'react-native';
import { Text } from '../components/AppText';
import { LearningBadge } from '../components/LearningBadge';
import { ScreenHeader } from '../components/ScreenHeader';
import { Btn, theme, themed } from '../components/theme';
import { type Done, LEVEL_NAME, MARK } from './skillbuilderLabels';

interface Props {
  /** the collection practised, or null for all puzzles */
  collection: string | null;
  minutes: number;
  done: Done[];
  /** no puzzle was left to show: everything in the set is a diamond */
  exhausted: boolean;
  onAgain: () => void;
  onSettings: () => void;
  onDone: () => void;
}

/** Skillbuilder's last screen: what was solved, and which puzzles moved up a level. */
export function SkillbuilderSummary({ collection, minutes, done, exhausted, onAgain, onSettings, onDone }: Props) {
  const raised = done.filter((d) => d.level !== d.before).length;
  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <ScreenHeader title="Skillbuilder" subtitle={collection ?? 'All puzzles'} />
      <View style={styles.card}>
        <Text style={styles.big}>
          {done.length} puzzle{done.length === 1 ? '' : 's'} solved in {minutes} minute{minutes === 1 ? '' : 's'}
        </Text>
        {raised ? <Text style={styles.text}>{raised} moved up a level.</Text> : null}
        {exhausted && done.length === 0 ? (
          <Text style={styles.text}>Every puzzle here is a diamond. Reset the collection to practise it again.</Text>
        ) : null}
        {done.map((d, i) => (
          <View key={`${d.id}-${i}`} style={styles.line}>
            <LearningBadge mark={MARK[d.level]} />
            <Text style={styles.text} numberOfLines={1}>
              {d.title} · {d.seconds}s{d.level !== d.before ? ` · ${LEVEL_NAME[d.level]}` : ''}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.actions}>
        <Btn label="Practice again" onPress={onAgain} />
        <Btn label="Change settings" kind="ghost" onPress={onSettings} />
        <Btn label="Done" kind="ghost" onPress={onDone} />
      </View>
    </ScrollView>
  );
}

const styles = themed(() => ({
  wrap: { padding: 16, gap: 12, width: '100%', maxWidth: 640, alignSelf: 'center' },
  card: { backgroundColor: theme.card, borderRadius: 14, padding: 16, gap: 8 },
  big: { color: theme.text, fontSize: 18, fontWeight: '800' },
  text: { color: theme.text, fontSize: 15, flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
}));
