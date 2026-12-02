import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { type Update, checkForUpdate, parseCache } from '../../update/check';
import { Text } from './AppText';
import { theme } from './theme';

/**
 * "owner/repo" whose releases hold newer APKs. Only the APK build on GitHub sets it (release.yml): store builds must
 * leave it empty, since the stores do not allow an app to update itself from elsewhere.
 */
const REPO = process.env.EXPO_PUBLIC_UPDATE_REPO ?? '';
const KEY = 'update.v1';

async function findUpdate(): Promise<Update | null> {
  const r = await checkForUpdate({
    repo: REPO,
    current: Constants.expoConfig?.version ?? '',
    cache: parseCache(await AsyncStorage.getItem(KEY)),
    now: Date.now(),
    fetch: (url) => fetch(url, { headers: { Accept: 'application/vnd.github+json' } }),
  });
  if (r.cache) await AsyncStorage.setItem(KEY, JSON.stringify(r.cache));
  return r.update;
}

/** On a sideloaded Android install, offers the newer APK; tapping opens its download in the browser. */
export function UpdateBanner() {
  const [update, setUpdate] = useState<Update | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'android' || !REPO) return;
    let alive = true;
    findUpdate()
      .then((u) => alive && setUpdate(u))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!update) return null;
  return (
    <Pressable
      onPress={() => void Linking.openURL(update.url)}
      accessibilityRole="button"
      accessibilityLabel={`Update available: version ${update.version}. Download`}
      style={({ pressed }) => [styles.banner, pressed && { opacity: 0.8 }]}
    >
      <Text style={styles.title}>Update available: {update.version}</Text>
      <Text style={styles.text}>Tap to download, then open the file to install it.</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: theme.card,
    borderRadius: 14,
    padding: 14,
    gap: 4,
    borderWidth: 2,
    borderColor: theme.accent,
  },
  title: { color: theme.text, fontSize: 16, fontWeight: '800' },
  text: { color: theme.muted, fontSize: 14 },
});
