import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import type { Problem } from '../../data/samples';
import { type LearningState, puzzleTimedLevel, recordTimedResult } from '../../domain/progress/learning';
import { type CollectionLink, membersOf } from '../../domain/progress/collectionLinks';
import { collectionsOf } from '../../core/sgf/folders';
import { isQuestion } from '../../core/quiz/quiz';
import type { Settings } from '../../domain/settings/types';
import { markSeen, pickNext, resetSet, sessionMs, setStatus, solveResult } from '../../domain/study/skillbuilder';
import { Text } from '../components/AppText';
import { Btn, theme, themed } from '../components/theme';
import { EditableStudy, type EditorAccess } from './EditableStudy';
import { LEVEL_NAME, type Done } from './skillbuilderLabels';
import { SkillbuilderSetup } from './SkillbuilderSetup';
import { SkillbuilderSummary } from './SkillbuilderSummary';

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
  /** for editing the puzzle on screen without leaving the run */
  editor: EditorAccess;
  onDone: () => void;
}

/** After a solve, the next puzzle comes up once this has been seen. */
const SOLVED_PAUSE_MS = 700;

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
  editor,
  onDone,
}: Props) {
  const playable = useMemo(() => problems.filter((p) => !isQuestion(p)), [problems]);
  const names = useMemo(() => collectionsOf(playable, created).filter(([, n]) => n > 0), [playable, created]);
  const [collection, setCollection] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<number>(2);
  const [phase, setPhase] = useState<Phase>('setup');
  const [current, setCurrent] = useState<Problem | null>(null);
  const [round, setRound] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const [flash, setFlash] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [deadline, setDeadline] = useState(0);
  const last = useRef<string | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** the puzzle is being edited: the clock stands still */
  const [paused, setPaused] = useState(false);
  const pausedAt = useRef(0);

  const setIds = useMemo(
    () => (collection ? membersOf(playable, links, collection) : playable).map((p) => p.id),
    [collection, playable, links],
  );
  const byId = useMemo(() => new Map(playable.map((p) => [p.id, p])), [playable]);
  /** the puzzle on screen, as last edited */
  const shown = current && (byId.get(current.id) ?? current);
  const status = setStatus(setIds, learning, now);

  // the clock; when it runs out the puzzle on screen shows its answer, unless one was just solved (then it is over)
  useEffect(() => {
    if (phase !== 'run' || paused) return;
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
  }, [phase, deadline, flash, paused]);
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

  /** Editing stops the clock. After a solve the next puzzle waits for the Editor to close. */
  const onEditing = (on: boolean) => {
    const t = Date.now();
    setPaused(on);
    if (on) {
      pausedAt.current = t;
      if (timer.current) clearTimeout(timer.current);
      return;
    }
    setDeadline((d) => d + t - pausedAt.current);
    setNow(t);
    if (timer.current) {
      timer.current = null;
      next();
    }
  };

  if (phase === 'run' && current && shown) {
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
        <EditableStudy
          editor={editor}
          key={`${round}-${current.id}`}
          onEditing={onEditing}
          problem={shown}
          mode="unguided"
          settings={settings}
          context={{ kind: 'skillbuilder', onSolved: (r) => solved(current, r) }}
          onExit={() => setPhase('summary')}
        />
      </View>
    );
  }

  if (phase === 'answer' && current && shown) {
    return (
      <View style={styles.fill}>
        <View style={styles.bar}>
          <Text style={styles.clock}>Time&apos;s up</Text>
          <Text style={styles.count}>Here is the answer. It does not count against the puzzle.</Text>
          <Btn label="Finish" onPress={() => setPhase('summary')} />
        </View>
        <EditableStudy
          editor={editor}
          key={`answer-${current.id}`}
          problem={shown}
          mode="guided"
          settings={settings}
          context={{ kind: 'answer' }}
          onExit={() => setPhase('summary')}
        />
      </View>
    );
  }

  if (phase === 'summary') {
    return (
      <SkillbuilderSummary
        {...{ collection, minutes, done }}
        exhausted={current === null}
        onAgain={start}
        onSettings={() => setPhase('setup')}
        onDone={onDone}
      />
    );
  }

  return (
    <SkillbuilderSetup
      {...{ names, collection, minutes, status, onDone }}
      total={playable.length}
      onCollection={setCollection}
      onMinutes={setMinutes}
      onStart={start}
      onReset={() => onLearning((s) => resetSet(s, setIds))}
    />
  );
}

const styles = themed(() => ({
  fill: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingTop: 8, flexWrap: 'wrap' },
  clock: { color: theme.text, fontSize: 24, fontWeight: '800' },
  count: { color: theme.muted, fontSize: 15, fontWeight: '600', flex: 1 },
}));
