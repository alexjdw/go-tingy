import { View } from 'react-native';
import { Btn } from './theme';

interface Props {
  /** the study mode, as named to the player ("Spaced repetition") */
  name: string;
  /** "this collection" or "this folder" */
  scope: string;
  /** ids of the puzzles shown that are not in the study mode yet */
  missing: string[];
  /** ids of every puzzle shown */
  all: string[];
  onToggleMany: (ids: string[], on: boolean) => void;
}

/** One button that adds everything shown to a study mode, or (once it is all in) takes it all out again. */
export function AddAllRow({ name, scope, missing, all, onToggleMany }: Props) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {missing.length > 0 ? (
        <Btn
          label={`Add all ${missing.length} from ${scope}`}
          accessibilityLabel={`Add all puzzles from ${scope} to ${name}`}
          onPress={() => onToggleMany(missing, true)}
        />
      ) : (
        <Btn
          kind="ghost"
          label={`✓ All added · Remove all from ${scope}`}
          accessibilityLabel={`Remove all puzzles of ${scope} from ${name}`}
          onPress={() => onToggleMany(all, false)}
        />
      )}
    </View>
  );
}
