import { View } from 'react-native';
import { Btn } from './theme';

interface Props {
  count: number;
  /** only the questions are shown */
  only: boolean;
  onToggle: () => void;
}

/** Browse's button that narrows the list to the multiple choice questions, and back. */
export function QuestionsToggle({ count, only, onToggle }: Props) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <Btn
        label={`Questions (${count})`}
        kind={only ? 'solid' : 'ghost'}
        accessibilityLabel={only ? 'Show everything, not only questions' : 'Show only questions'}
        onPress={onToggle}
      />
    </View>
  );
}
