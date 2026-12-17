import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { Problem } from '../../data/samples';
import {
  type LearningState,
  type SkillMark,
  type TimedLevel,
  puzzleTimedLevel,
  recordTimedResult,
} from '../../domain/progress/learning';
import { type CollectionLink, membersOf } from '../../domain/progress/collectionLinks';
import { collectionsOf } from '../../core/sgf/folders';
import { isQuestion } from '../../core/quiz/quiz';
import type { Settings } from '../../domain/settings/types';
import {
  SESSION_MINUTES,
  markSeen,
  pickNext,
  resetSet,
  sessionMs,
  setStatus,
  solveResult,
} from '../../domain/study/skillbuilder';
import { Text } from '../components/AppText';
import { LearningBadge } from '../components/LearningBadge';
import { ChipRow } from '../components/ChipRow';
import { NumberField } from '../components/NumberField';
import { ScreenHeader } from '../components/ScreenHeader';
import { Btn, theme, themed } from '../components/theme';
import { Study } from './Study';

interface Props {
  problems: Problem[];
  links: CollectionLink[];
  /** names of collections that exist even when empty */
  created: string[];
  settings: Settings;
  learning: LearningState;
  /** the latest learning state, read when a puzzle is picked so that results just recorded count */
  getLearning: () => LearningState;
  /** change the learning state (saved by the app) */
  onLearning: (fn: (s: LearningState) => LearningState) => void;
  onDone: () => void;
}

const MARK: Record<TimedLevel, SkillMark> = { none: 'red', green: 'green', gold: 'sparkle', diamond: 'diamond' };
const LEVEL_NAME: Record<TimedLevel, string> = {
  none: 'keep practising',
  green: 'green',
  gold: 'gold',
  diamond: 'diamond',
};
/** After a solve, the next puzzle comes up once this has been seen. */
const SOLVED_PAUSE_MS = 700;

interface Done {
  id: string;
  title: string;
  level: TimedLevel;
  before: TimedLevel;
  seconds: number;
}

type Phase = 'setup' | 'run' | 'answer' | 'summary';

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Skillbuilder: pick a collection (or all puzzles) and a practice time, then solve as many puzzles as you can before the
 * time is up. Each solve is scored by speed; when the time runs out the puzzle on screen shows its answer, which does
 * not count against it. See `src/study/skillbuilder.ts` for how puzzles are picked.
 */
export function SkillbuilderScreen({
  problems,
  links,
  created,
  settings,
  learning,
  getLearning,
  onLearning,
  onDone,
}: Props) {
  const playable = useMemo(() => problems.filter((p) => !isQuestion(p)), [problems]);
  const names = useMemo(() => collectionsOf(playable, created).filter(([, n]) => n > 0), [playable, created]);
  const [collection, setCollection] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<number>(2);
  /** the Custom button is chosen: the minutes are typed instead of picked from the presets */
  const [custom, setCustom] = useState(false);
  const [phase, setPhase] = useState<Phase>('setup');
  const [current, setCurrent] = useState<Problem | null>(null);
  const [round, setRound] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const [flash, setFlash] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [deadline, setDeadline] = useState(0);
  const last = useRef<string | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setIds = useMemo(
    () => (collection ? membersOf(playable, links, collection) : playable).map((p) => p.id),
    [collection, playable, links],
  );
  const byId = useMemo(() => new Map(playable.map((p) => [p.id, p])), [playable]);
  const status = setStatus(setIds, learning, now);

  // the clock; when it runs out the puzzle on screen shows its answer, unless one was just solved (then it is over)
  useEffect(() => {
    if (phase !== 'run') return;
    const tick = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= deadline) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        setPhase(flash ? 'summary' : 'answer');
      }
    }, 250);
    return () => clearInterval(tick);
  }, [phase, deadline, flash]);
  const remaining = deadline - now;
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  /** Show the next puzzle of the set (it starts its cooldown), or end the session when there is none. */
  const next = () => {
    const t = Date.now();
    const id = pickNext(setIds, getLearning(), t, Math.random, last.current);
    const problem = id ? byId.get(id) : undefined;
    setFlash('');
    if (!id || !problem) {
      setCurrent(null);
      setPhase('summary');
      return;
    }
    last.current = id;
    onLearning((s) => markSeen(s, id, t));
    setCurrent(problem);
    setRound((r) => r + 1);
  };

  const start = () => {
    const t = Date.now();
    setDeadline(t + sessionMs(minutes));
    setNow(t);
    setDone([]);
    last.current = undefined;
    setPhase('run');
    next();
  };

  const solved = (problem: Problem, r: { ms: number; mistakes: number; moves: number }) => {
    const before = puzzleTimedLevel(getLearning(), problem.id);
    const result = solveResult(r, Date.now());
    onLearning((s) => recordTimedResult(s, problem.id, result));
    const level = puzzleTimedLevel(getLearning(), problem.id);
    setDone((d) => [...d, { id: problem.id, title: problem.title, level, before, seconds: Math.round(r.ms / 1000) }]);
    setFlash(level !== before ? `Solved: ${LEVEL_NAME[level]}!` : 'Solved!');
    timer.current = setTimeout(() => {
      timer.current = null;
      next();
    }, SOLVED_PAUSE_MS);
  };

  if (phase === 'run' && current) {
    return (
      <View style={styles.fill}>
        <View style={styles.bar}>
          <Text style={styles.clock} accessibilityLabel={`Time left ${clock(remaining)}`}>
            {clock(remaining)}
          </Text>
          <Text style={styles.count}>
            {done.length} solved{flash ? ` · ${flash}` : ''}
          </Text>
        </View>
        <Study
          key={`${round}-${current.id}`}
          problem={current}
          mode="unguided"
          settings={settings}
          context={{ kind: 'skillbuilder', onSolved: (r) => solved(current, r) }}
          onExit={() => setPhase('summary')}
        />
      </View>
    );
  }

  if (phase === 'answer' && current) {
    return (
      <View style={styles.fill}>
        <View style={styles.bar}>
          <Text style={styles.clock}>Time&apos;s up</Text>
          <Text style={styles.count}>Here is the answer. It does not count against the puzzle.</Text>
          <Btn label="Finish" onPress={() => setPhase('summary')} />
        </View>
        <Study
          key={`answer-${current.id}`}
          problem={current}
          mode="guided"
          settings={settings}
          context={{ kind: 'answer' }}
          onExit={() => setPhase('summary')}
        />
      </View>
    );
  }

  if (phase === 'summary') {
    const raised = done.filter((d) => d.level !== d.before).length;
    return (
      <ScrollView contentContainerStyle={styles.wrap}>
        <ScreenHeader title="Skillbuilder" subtitle={collection ?? 'All puzzles'} />
        <View style={styles.card}>
          <Text style={styles.big}>
            {done.length} puzzle{done.length === 1 ? '' : 's'} solved in {minutes} minute{minutes === 1 ? '' : 's'}
          </Text>
          {raised ? <Text style={styles.text}>{raised} moved up a level.</Text> : null}
          {current === null && done.length === 0 ? (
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
          <Btn label="Practice again" onPress={start} />
          <Btn label="Change settings" kind="ghost" onPress={() => setPhase('setup')} />
          <Btn label="Done" kind="ghost" onPress={onDone} />
        </View>
      </ScrollView>
    );
  }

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
          label={`All puzzles (${playable.length})`}
          kind={collection === null ? 'solid' : 'ghost'}
          onPress={() => setCollection(null)}
        />
        {names.map(([name, n]) => (
          <Btn
            key={name}
            label={`${name} (${n})`}
            kind={collection === name ? 'solid' : 'ghost'}
            onPress={() => setCollection(name)}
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
              setMinutes(m);
            }}
          />
        ))}
        <Btn label="Custom" kind={custom ? 'solid' : 'ghost'} onPress={() => setCustom(true)} />
      </View>
      {custom ? (
        <NumberField label="Whole minutes (1-60)" value={minutes} min={1} max={60} onChange={setMinutes} />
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
        <Btn label="Start" onPress={start} disabled={status.total === 0 || status.diamond === status.total} />
        {confirmReset ? (
          <>
            <Btn
              label={`Reset ${label}?`}
              onPress={() => {
                onLearning((s) => resetSet(s, setIds));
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
  fill: { flex: 1 },
  wrap: { padding: 16, gap: 12, width: '100%', maxWidth: 640, alignSelf: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingTop: 8, flexWrap: 'wrap' },
  clock: { color: theme.text, fontSize: 24, fontWeight: '800' },
  count: { color: theme.muted, fontSize: 15, fontWeight: '600', flex: 1 },
  heading: { color: theme.muted, fontSize: 13, fontWeight: '700', textTransform: 'uppercase' },
  card: { backgroundColor: theme.card, borderRadius: 14, padding: 16, gap: 8 },
  big: { color: theme.text, fontSize: 18, fontWeight: '800' },
  text: { color: theme.text, fontSize: 15, flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
}));
