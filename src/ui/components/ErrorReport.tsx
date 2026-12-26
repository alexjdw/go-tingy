import { Linking, ScrollView, View } from 'react-native';
import { issueUrl, reportBody, reportTitle } from '../../domain/report/report';
import { REPORT_REPO, appInfo, useReporting } from '../reporting';
import { Text } from './AppText';
import { InfoTitle } from './InfoTitle';
import { Btn, theme, themed } from './theme';

/**
 * The report of an error, for the player to read before anything is sent: the cleaned text, and a button that opens a
 * GitHub issue with it filled in (the player submits it; the app sends nothing). Shows nothing when Settings > Error
 * reports is off.
 */
export function ErrorReport({ where, error }: { where: string; error: unknown }) {
  const on = useReporting();
  if (!on) return null;
  const input = { where, error, ...appInfo() };
  const body = reportBody(input);
  return (
    <View style={styles.box}>
      <InfoTitle
        title="Report this error"
        tip="This is everything a report holds: what went wrong and where. Sign-in codes, emails and your name in file paths are taken out. Nothing is sent until you press the button and submit the issue on GitHub (which needs a GitHub account). Turn this off in Settings > Error reports."
        titleStyle={styles.title}
      />
      <ScrollView style={styles.text} nestedScrollEnabled>
        <Text style={styles.code} selectable accessibilityLabel="Error report text">
          {body}
        </Text>
      </ScrollView>
      <Btn
        label="Report on GitHub"
        onPress={() => void Linking.openURL(issueUrl(REPORT_REPO, reportTitle(input), body))}
      />
    </View>
  );
}

const styles = themed(() => ({
  box: { gap: 8, width: '100%' },
  title: { color: theme.text, fontSize: 15, fontWeight: '600' },
  text: { maxHeight: 140, borderWidth: 1, borderColor: theme.muted, borderRadius: 8, padding: 8 },
  code: { color: theme.muted, fontSize: 12 },
}));
