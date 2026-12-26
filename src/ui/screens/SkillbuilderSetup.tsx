import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Text } from '../components/AppText';
import { ChipRow } from '../components/ChipRow';
import { NumberField } from '../components/NumberField';
import { ScreenHeader } from '../components/ScreenHeader';
import { Btn, theme, themed } from '../components/theme';
import { SESSION_MINUTES, type setStatus } from '../../domain/study/skillbuilder';

interface Props {
  /** how many puzzles there are in all, and the collections with at least one */
  total: number;
  names: [string, number][];
  collection: string | null;
  onCollection: (name: string | null) => void;
  minutes: number;
  onMinutes: (m: number) => void;
  /** how far along the chosen set is */
  status: ReturnType<typeof setStatus>;
  onStart: () => void;
  /** forget the progress of the chosen set */
  onReset: () => void;
  onDone: () => void;
}

/** Skillbuilder's first screen: choose the puzzles and the time, then start (or reset the set). */
export function SkillbuilderSetup({
  total,
  names,
  collection,
  onCollection,
  minutes,
  onMinutes,
  status,
  onStart,
  onReset,
  onDone,
}: Props) {
  /** the Custom button is chosen: the minutes are typed instead of picked from the presets */
  const [custom, setCustom] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const label = collection ?? 'All puzzles';
  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <ScreenHeader
        title="Skillbuilder"
        subtitle="Solve as many puzzles as you can before the time runs out."
        onBack={onDone}
      />
      <Text style={styles.heading}>Puzzles</Text>
      <ChipRow>
        <Btn
          label={`All puzzles (${total})`}
          kind={collection === null ? 'solid' : 'ghost'}
          onPress={() => onCollection(null)}
        />
        {names.map(([name, n]) => (
          <Btn
            key={name}
            label={`${name} (${n})`}
            kind={collection === name ? 'solid' : 'ghost'}
            onPress={() => onCollection(name)}
          />
        ))}
      </ChipRow>
      <Text style={styles.heading}>Time</Text>
      <View style={styles.actions}>
        {SESSION_MINUTES.map((m) => (
          <Btn
            key={m}
            label={`${m}m`}
            accessibilityLabel={`${m} minutes`}
            kind={!custom && minutes === m ? 'solid' : 'ghost'}
            onPress={() => {
              setCustom(false);
              onMinutes(m);
            }}
          />
        ))}
        <Btn label="Custom" kind={custom ? 'solid' : 'ghost'} onPress={() => setCustom(true)} />
      </View>
      {custom ? (
        <NumberField label="Whole minutes (1-60)" value={minutes} min={1} max={60} onChange={onMinutes} />
      ) : null}
      <View style={styles.card}>
        <Text style={styles.big}>{label}</Text>
        <Text style={styles.text}>
          {status.total} puzzle{status.total === 1 ? '' : 's'} · {status.diamond} diamond · {status.ready} ready now
        </Text>
        {status.total > 0 && status.diamond === status.total ? (
          <Text style={styles.text}>Every puzzle here is a diamond. Reset it to practise again.</Text>
        ) : null}
      </View>
      <View style={styles.actions}>
        <Btn label="Start" onPress={onStart} disabled={status.total === 0 || status.diamond === status.total} />
        {confirmReset ? (
          <>
            <Btn
              label={`Reset ${label}?`}
              onPress={() => {
                onReset();
                setConfirmReset(false);
              }}
            />
            <Btn label="Cancel" kind="ghost" onPress={() => setConfirmReset(false)} />
          </>
        ) : (
          <Btn
            label="Reset progress"
            kind="ghost"
            onPress={() => setConfirmReset(true)}
            disabled={status.tried === 0 && status.diamond === 0}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = themed(() => ({
  wrap: { padding: 16, gap: 12, width: '100%', maxWidth: 640, alignSelf: 'center' },
  heading: { color: theme.muted, fontSize: 13, fontWeight: '700', textTransform: 'uppercase' },
  card: { backgroundColor: theme.card, borderRadius: 14, padding: 16, gap: 8 },
  big: { color: theme.text, fontSize: 18, fontWeight: '800' },
  text: { color: theme.text, fontSize: 15, flexShrink: 1 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
}));
