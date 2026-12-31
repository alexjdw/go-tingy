import { Linking, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../components/AppText';
import { SyncIndicator } from '../components/SyncIndicator';
import { Btn, theme, themed } from '../components/theme';
import { UpdateBanner } from '../components/UpdateBanner';
import { VersionText } from '../components/VersionText';
import type { SyncApi } from '../useSync';

interface Props {
  /** spaced-repetition puzzles due right now */
  dueCount: number;
  /** puzzles in spaced repetition, due or not */
  spacedCount: number;
  puzzleCount: number;
  /** New Learning: puzzles being learned, those that can be done now, and the most it holds */
  newLearning: { count: number; ready: number; limit: number };
  onNewLearning: () => void;
  onSkillbuilder: () => void;
  onSpaced: () => void;
  onBrowse: () => void;
  onSettings: () => void;
  /** Google Drive sync, to show whether the player is signed in */
  sync?: SyncApi;
}

/** Another site's directory of professional games; it opens in the browser. */
const PRO_GAMES_URL = 'https://kifubara.app/games';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The first screen: choose how to study. */
export function Home({
  dueCount,
  spacedCount,
  puzzleCount,
  newLearning,
  onNewLearning,
  onSkillbuilder,
  onSpaced,
  onBrowse,
  onSettings,
  sync,
}: Props) {
  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text style={styles.h1} accessibilityRole="header">
            Go Flashcards
          </Text>
          <Text style={styles.sub}>How do you want to study?</Text>
        </View>
        <SyncIndicator sync={sync} onPress={sync?.status === 'signin' ? () => void sync.connect() : onSettings} />
        <Btn label="Settings" kind="ghost" onPress={onSettings} />
      </View>

      <UpdateBanner />

      <ModeCard
        title="Spaced repetition"
        status={
          dueCount
            ? `${dueCount} due now`
            : spacedCount
              ? `Nothing due right now · ${plural(spacedCount, 'puzzle')}`
              : 'No puzzles yet. Add some at the end of a session.'
        }
        highlight={dueCount > 0}
        onPress={onSpaced}
      />
      <ModeCard
        title="New Learning"
        status={
          newLearning.count
            ? `${newLearning.ready} ready now · ${newLearning.count} of ${newLearning.limit} puzzles`
            : 'Learn a few puzzles by heart, one move at a time.'
        }
        highlight={newLearning.ready > 0}
        onPress={onNewLearning}
      />
      <ModeCard
        title="Skillbuilder"
        status="Solve as many puzzles as you can in 1, 2 or 5 minutes."
        onPress={onSkillbuilder}
      />
      <ModeCard title="Browse" status={plural(puzzleCount, 'puzzle')} onPress={onBrowse} />

      <Pressable
        onPress={() => void Linking.openURL(PRO_GAMES_URL)}
        accessibilityRole="link"
        accessibilityLabel="Study pro games on kifubara.app (opens in your browser)"
        style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}
      >
        <Text style={styles.linkText}>Study pro games ↗</Text>
        <Text style={styles.linkSite}>kifubara.app</Text>
      </Pressable>

      <View style={styles.foot}>
        <VersionText />
      </View>
    </ScrollView>
  );
}

function ModeCard({
  title,
  status,
  highlight,
  onPress,
}: {
  title: string;
  status: string;
  highlight?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${status}`}
      style={({ pressed }) => [styles.card, highlight && styles.cardHot, pressed && { opacity: 0.8 }]}
    >
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={[styles.status, highlight && { color: theme.highlight }]}>{status}</Text>
    </Pressable>
  );
}

const styles = themed(() => ({
  wrap: { flexGrow: 1, padding: 16, gap: 14, width: '100%', maxWidth: 640, alignSelf: 'center' },
  // at the bottom of the screen, also when the content is shorter than it
  foot: { marginTop: 'auto' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  h1: { color: theme.text, fontSize: 28, fontWeight: '800' },
  sub: { color: theme.muted, fontSize: 15, marginTop: 2 },
  card: {
    backgroundColor: theme.card,
    borderRadius: 14,
    padding: 18,
    gap: 6,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  // quieter than the study modes: an outline, small muted text
  link: { alignItems: 'center', borderRadius: 14, paddingVertical: 12, borderWidth: 1, borderColor: theme.line },
  linkText: { color: theme.muted, fontSize: 15, fontWeight: '600' },
  linkSite: { color: theme.muted, fontSize: 12, marginTop: 2 },
  cardHot: { borderColor: theme.highlight },
  cardTitle: { color: theme.text, fontSize: 22, fontWeight: '800' },
  status: { color: theme.muted, fontSize: 14, marginTop: 4, fontWeight: '600' },
}));
