import { View } from 'react-native';
import type { Settings } from '../../domain/settings/types';
import { NEW_MAX, newLimit } from '../../domain/study/newLearning';
import { InfoTitle } from './InfoTitle';
import { NumberField } from './NumberField';
import { theme, themed } from './theme';

/** Settings: how many puzzles New Learning holds. */
export function NewLearningCard({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  return (
    <View style={styles.card}>
      <InfoTitle
        title="New Learning"
        tip={`The most puzzles you can be learning at once (1 to ${NEW_MAX}). Puzzles that reached diamond do not count.`}
      />
      <NumberField
        label="Puzzles at once"
        value={newLimit(settings.newLimit)}
        min={1}
        max={NEW_MAX}
        onChange={(n) => onChange({ ...settings, newLimit: n })}
      />
    </View>
  );
}

const styles = themed(() => ({
  card: { backgroundColor: theme.card, borderRadius: 10, padding: 14, gap: 8 },
}));
