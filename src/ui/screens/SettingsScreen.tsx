import { ScrollView, View } from 'react-native';
import { Text } from '../components/AppText';
import { PAPER_FROM, type PaperFrom } from '../../progress/skill';
import type { Settings, Tri } from '../../storage/settings';
import { Board } from '../../go/board';
import { SURFACES, type SurfaceId } from '../../go/look';
import { BoardView } from '../components/Board';
import { THEMES, THEME_IDS } from '../palettes';
import { Btn, theme, themed } from '../components/theme';
import type { SyncApi } from '../useSync';

type TriKey = 'markChoices' | 'flipColors' | 'paper';

const ROWS: { key: TriKey; title: string; desc: string }[] = [
  {
    key: 'markChoices',
    title: 'Mark the correct choices',
    desc: 'Unguided only. Replays the problem up to a point with several good moves and asks you to mark all of them before you play one. On: always. Random: sometimes. Off: never.',
  },
  {
    key: 'flipColors',
    title: 'Flip colors',
    desc: 'Swaps black and white so you learn the shape, not the colors. On: always. Random: each attempt. Off: never.',
  },
  {
    key: 'paper',
    title: 'Paper mode',
    desc: 'Solving only. Shows the puzzle as a still diagram: solve it in your head, tap Done, then say how it went. Your answer counts toward spaced repetition scores. On: always. Random: sometimes. Off: never.',
  },
];

const OPTIONS: Tri[] = ['on', 'random', 'off'];

export function SettingsScreen({
  settings,
  onChange,
  onBack,
  onAbout,
  onBroken,
  brokenCount = 0,
  ogs,
  sync,
}: {
  settings: Settings;
  onChange: (s: Settings) => void;
  onBack: () => void;
  onAbout?: () => void;
  /** open the list of puzzles marked as broken */
  onBroken?: () => void;
  brokenCount?: number;
  /** OGS (online-go.com) sign-in; leave out where it is not offered */
  ogs?: { user: string | null; error?: string; onSignIn: () => void; onSignOut: () => void };
  sync?: SyncApi;
}) {
  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.top}>
        <Btn label="‹ Back" kind="ghost" onPress={onBack} />
        <Text style={styles.h1}>Settings</Text>
      </View>
      <AppearanceCard settings={settings} onChange={onChange} />
      {ROWS.map((r) => (
        <View key={r.key} style={styles.card}>
          <Text style={styles.title}>{r.title}</Text>
          <Text style={styles.desc}>{r.desc}</Text>
          <View style={styles.seg}>
            {OPTIONS.map((o) => (
              <Btn
                key={o}
                label={o[0].toUpperCase() + o.slice(1)}
                kind={settings[r.key] === o ? 'solid' : 'ghost'}
                onPress={() => onChange({ ...settings, [r.key]: o })}
              />
            ))}
          </View>
        </View>
      ))}
      <View style={styles.card}>
        <Text style={styles.title}>Paper mode from skill</Text>
        <Text style={styles.desc}>
          Paper mode is used only for puzzles you know well in spaced repetition: those whose level has reached this
          one. Any: no limit. Green, Silver or Gold: only once the puzzle is that strong. Puzzles below it are played on
          the board as usual. It has no effect while Paper mode is off.
        </Text>
        <View style={styles.seg}>
          {PAPER_FROM.map((o: PaperFrom) => (
            <Btn
              key={o}
              label={o[0].toUpperCase() + o.slice(1)}
              accessibilityLabel={`Paper mode from ${o}`}
              kind={(settings.paperFrom ?? 'any') === o ? 'solid' : 'ghost'}
              onPress={() => onChange({ ...settings, paperFrom: o })}
            />
          ))}
        </View>
      </View>
      <View style={styles.card}>
        <Text style={styles.title}>Teacher mode</Text>
        <Text style={styles.desc}>
          Turns on the tools for teachers, such as Create Lessons, which cuts a demonstration into sections and labels
          its branches. Off: the app shows none of them.
        </Text>
        <View style={styles.seg}>
          {([true, false] as const).map((on) => (
            <Btn
              key={String(on)}
              label={on ? 'On' : 'Off'}
              accessibilityLabel={`Teacher mode ${on ? 'on' : 'off'}`}
              kind={settings.teacherMode === on ? 'solid' : 'ghost'}
              onPress={() => onChange({ ...settings, teacherMode: on })}
            />
          ))}
        </View>
      </View>
      {sync?.available ? <SyncCard sync={sync} /> : null}
      {ogs ? (
        <View style={styles.card}>
          <Text style={styles.title}>OGS (online-go.com)</Text>
          <Text style={styles.desc}>
            Importing puzzles from OGS needs no account: paste a link in Import SGF. Sign in with your OGS account (the
            one you already use there) to send your puzzles to your own OGS collections. Graphics OGS has no place for
            are kept in a block at the end of the description.
          </Text>
          {ogs.error ? <Text style={styles.desc}>{ogs.error}</Text> : null}
          {ogs.user ? <Text style={styles.desc}>Signed in as {ogs.user}</Text> : null}
          <View style={styles.seg}>
            {ogs.user ? (
              <Btn label="Sign out of OGS" kind="ghost" onPress={ogs.onSignOut} />
            ) : (
              <Btn label="Sign in to OGS" onPress={ogs.onSignIn} />
            )}
          </View>
        </View>
      ) : null}
      {onBroken ? (
        <Btn
          label={`Review broken (${brokenCount})`}
          accessibilityLabel="Review broken puzzles"
          kind="ghost"
          onPress={onBroken}
        />
      ) : null}
      {onAbout ? <Btn label="About and licenses" kind="ghost" onPress={onAbout} /> : null}
    </ScrollView>
  );
}

const BOARDS: { id: Settings['board']; label: string }[] = [
  { id: 'theme', label: 'Match theme' },
  ...(Object.keys(SURFACES) as SurfaceId[]).map((id) => ({
    id,
    label: id === 'flat' ? 'Flat board' : SURFACES[id].name,
  })),
];

const STONES: { id: Settings['stones']; label: string }[] = [
  { id: 'shell', label: 'Shell and slate' },
  { id: 'flat', label: 'Flat stones' },
];

/** A few stones to show what the chosen board and stones look like. */
const SAMPLE = [
  [1, 1, 'B'],
  [2, 1, 'W'],
  [3, 1, 'B'],
  [2, 2, 'B'],
  [3, 2, 'W'],
  [4, 2, 'W'],
] as const;
const sampleBoard = SAMPLE.reduce((b, [x, y, c]) => b.withStone({ x, y }, c), new Board(6, 4));
const sampleView = { x0: 0, y0: 0, x1: 5, y1: 3 };
const noop = () => {};

/** Colors, board and stones. */
function AppearanceCard({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  const choices = <K extends 'theme' | 'board' | 'stones'>(
    key: K,
    title: string,
    options: { id: Settings[K]; label: string }[],
  ) => (
    <>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.seg}>
        {options.map((o) => (
          <Btn
            key={o.id}
            label={o.label}
            kind={settings[key] === o.id ? 'solid' : 'ghost'}
            onPress={() => onChange({ ...settings, [key]: o.id })}
          />
        ))}
      </View>
    </>
  );
  return (
    <View style={styles.card}>
      {choices(
        'theme',
        'Theme',
        THEME_IDS.map((id) => ({ id, label: THEMES[id].name })),
      )}
      {choices('board', 'Board', BOARDS)}
      {choices('stones', 'Stones', STONES)}
      <Text style={styles.desc}>Paper mode keeps its own flat diagram.</Text>
      <View style={styles.preview} accessibilityLabel="Board preview">
        <BoardView
          board={sampleBoard}
          view={sampleView}
          width={260}
          last={null}
          hints={[]}
          markup={[]}
          onPlay={noop}
          disabled
          seed="preview30" // one whose three white stones are turned well apart
        />
      </View>
    </View>
  );
}

const when = (t: number | null) => (t ? new Date(t).toLocaleString() : 'not yet');

/** Keep puzzles and progress in the player's own Google Drive, so every device they sign in on has them. */
function SyncCard({ sync }: { sync: SyncApi }) {
  const busy = sync.status === 'syncing';
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Sync with Google Drive</Text>
      <Text style={styles.desc}>
        Keeps your puzzles, progress and settings in a private, hidden folder of your own Google Drive, so every device
        you sign in on has them. The app can see only that folder, nothing else in your Drive.
      </Text>
      {sync.connected ? (
        <Text style={styles.desc}>
          {busy ? 'Syncing…' : `Last synced: ${when(sync.lastSyncedAt)}`}
          {sync.message ? `\n${sync.message}` : ''}
        </Text>
      ) : sync.message ? (
        <Text style={styles.desc}>{sync.message}</Text>
      ) : null}
      <View style={styles.seg}>
        {!sync.connected ? (
          <Btn label="Sign in with Google" onPress={() => void sync.connect()} />
        ) : (
          <>
            {sync.status === 'signin' ? (
              <Btn label="Sign in again" onPress={() => void sync.connect()} />
            ) : sync.status === 'damaged' ? (
              <Btn label="Replace the damaged copy" onPress={() => void sync.syncNow({ replaceDamaged: true })} />
            ) : (
              <Btn label={busy ? 'Syncing…' : 'Sync now'} kind="solid" onPress={() => void sync.syncNow()} />
            )}
            <Btn label="Sign out" kind="ghost" onPress={() => void sync.disconnect()} />
          </>
        )}
      </View>
    </View>
  );
}

const styles = themed(() => ({
  wrap: { padding: 16, gap: 12, width: '100%', maxWidth: 640, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  h1: { color: theme.text, fontSize: 22, fontWeight: '800' },
  card: { backgroundColor: theme.card, borderRadius: 10, padding: 14, gap: 8 },
  title: { color: theme.text, fontSize: 16, fontWeight: '700' },
  desc: { color: theme.muted, fontSize: 13 },
  seg: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  preview: { alignSelf: 'center', marginTop: 4 },
}));
