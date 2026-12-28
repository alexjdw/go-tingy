import Constants from 'expo-constants';
import { Text } from './AppText';
import { theme, themed } from './theme';

/** The app's version in small muted text; nothing if the build does not say what it is. */
export function VersionText() {
  const version = Constants.expoConfig?.version;
  return version ? <Text style={styles.version}>Version {version}</Text> : null;
}

const styles = themed(() => ({
  version: { color: theme.muted, fontSize: 12, textAlign: 'center' },
}));
