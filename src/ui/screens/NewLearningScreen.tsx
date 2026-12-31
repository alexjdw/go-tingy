import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { Problem } from '../../data/samples';
import { isQuestion } from '../../core/quiz/quiz';
import type { LearningState, NewRank } from '../../domain/progress/learning';
import type { Settings } from '../../domain/settings/types';
import {
  failNew,
  learningNow,
  markNewSeen,
  newLimit,
  newMembers,
  newStep,
  pickNew,
  readyAt,
  readyIds,
  solveNew,
} from '../../domain/study/newLearning';
import { Text } from '../components/AppText';
import { ScreenHeader } from '../components/ScreenHeader';
import { Btn, theme, themed } from '../components/theme';
import { EditableStudy, type EditorAccess } from './EditableStudy';

interface Props {
  problems: Problem[];
  settings: Settings;
  learning: LearningState;
  getLearning: () => LearningState;
  onLearning: (fn: (s: LearningState) => LearningState) => void;
  onBroken: (id: string) => void;
  editor: EditorAccess;
  onAddPuzzles: () => void;
  onDone: () => void;
}

/** The attempt on screen, as the puzzle stood when it came up. */
interface Round {
  id: string;
  n: number;
  hints: number | null;
  rank: NewRank;
}

const wait = (ms: number) => {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(minutes / 60);
  return h ? `${h} h ${minutes % 60} min` : `${minutes} min`;
};

const dots = (n: number) => `${n} green dot${n === 1 ? '' : 's'}`;

/** What a solve did, in a line. */
function outcome(before: Round, after: LearningState, clean: boolean) {
  const { hints, rank } = newStep(after, before.id);
  if (!clean)
    return hints === null
      ? 'Solved, with a mistake or hint: every move keeps its dot.'
      : 'Solved, with a mistake or hint: one more dot next time.';
  if (before.hints === 0) return rank === before.rank ? 'Solved, but over the time.' : `You earned ${rank}!`;
  return hints === 0 ? 'Next time: a time trial.' : `Next time: ${dots(hints ?? 0)}.`;
}

/**
 * New Learning: the puzzles in it that are ready, one after another in random order (see
 * `src/domain/study/newLearning.ts`). It starts as soon as the screen opens.
 */
export function NewLearningScreen({
  problems,
  settings,
  learning,
  getLearning,
  onLearning,
  onBroken,
  editor,
  onAddPuzzles,
  onDone,
}: Props) {
  const ids = useMemo(() => problems.filter((p) => !isQuestion(p)).map((p) => p.id), [problems]);
  const [round, setRound] = useState<Round | null>(null);
  const [message, setMessage] = useState('');
  const failed = useRef(false);
  const [now, setNow] = useState(() => Date.now());

  const next = () => {
    const t = Date.now();
    const id = pickNew(getLearning(), ids, t, Math.random);
    setNow(t);
    setMessage('');
    failed.current = false;
    if (!id) return setRound(null);
    const { hints, rank } = newStep(getLearning(), id);
    onLearning((s) => markNewSeen(s, id, t));
    setRound((r) => ({ id, hints, rank, n: (r?.n ?? 0) + 1 }));
  };

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    next();
  });

  const problem = round && problems.find((p) => p.id === round.id);
  if (round && problem) {
    const fail = () => {
      if (failed.current) return;
      failed.current = true;
      onLearning((s) => failNew(s, round.id, Date.now()));
    };
    return (
      <View style={styles.fill}>
        <View style={styles.bar}>
          <Text style={styles.name}>New Learning</Text>
          <Text style={styles.message} accessibilityLiveRegion="polite">
            {message}
          </Text>
        </View>
        <EditableStudy
          key={`${round.n}-${round.id}`}
          editor={editor}
          problem={problem}
          mode="unguided"
          settings={settings}
          onExit={onDone}
          context={{
            kind: 'newLearning',
            hints: round.hints,
            rank: round.rank,
            onFail: fail,
            onSolved: ({ mistakes, ...r }) => {
              const clean = mistakes === 0 && !failed.current;
              if (clean) onLearning((s) => solveNew(s, round.id, round.hints, r, Date.now()));
              else fail();
              setMessage(outcome(round, getLearning(), clean));
              setNow(Date.now());
            },
            isLast: readyIds(learning, ids, now).length === 0,
            onNext: next,
            onSkip: next,
            onBroken: problem.builtin
              ? undefined
              : () => {
                  onBroken(round.id);
                  next();
                },
          }}
        />
      </View>
    );
  }

  const limit = newLimit(settings.newLimit);
  const learningIds = learningNow(learning, ids);
  const diamonds = newMembers(learning, ids).length - learningIds.length;
  const soonest = Math.min(...learningIds.map((id) => readyAt(learning, id)));
  const ready = readyIds(learning, ids, now).length;
  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <ScreenHeader
        title={ready ? 'Puzzles are ready' : learningIds.length ? 'Nothing ready right now' : 'New Learning'}
        subtitle={
          ready
            ? `${ready} to do.`
            : learningIds.length
              ? `Next puzzle in ${wait(soonest - now)}.`
              : 'Add puzzles to start learning them.'
        }
      />
      <Text style={styles.text}>
        {learningIds.length} of {limit} places used{diamonds ? ` · ${diamonds} at diamond` : ''}
      </Text>
      <View style={styles.actions}>
        {ready ? <Btn label="Continue" onPress={next} /> : null}
        <Btn label="Add puzzles" kind={ready ? 'ghost' : 'solid'} onPress={onAddPuzzles} />
        <Btn label="Done" kind="ghost" onPress={onDone} />
      </View>
    </ScrollView>
  );
}

const styles = themed(() => ({
  fill: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingTop: 8, flexWrap: 'wrap' },
  name: { color: theme.text, fontSize: 18, fontWeight: '800' },
  message: { color: theme.muted, fontSize: 15, fontWeight: '600', flex: 1 },
  wrap: { padding: 16, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  text: { color: theme.text, fontSize: 15 },
  actions: { gap: 10 },
}));
