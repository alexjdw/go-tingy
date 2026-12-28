import { useMemo, useReducer, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Text } from '../components/AppText';
import type { Problem } from '../../data/samples';
import { type LearningState, inCategory, isDueNow } from '../../domain/progress/learning';
import type { Attempt, ProgressMap } from '../../domain/progress/skill';
import { SESSION_SIZE, SessionQueue, pickSessionIds } from '../../domain/study/session';
import { isQuestion } from '../../core/quiz/quiz';
import type { Settings } from '../../domain/settings/types';
import { TimeTrialPrompt } from '../components/TimeTrialPrompt';
import { ScreenHeader } from '../components/ScreenHeader';
import { Btn, theme, themed } from '../components/theme';
import { QuizScreen } from './QuizScreen';
import { EditableStudy, type EditorAccess } from './EditableStudy';

interface Props {
  problems: Problem[];
  learning: LearningState;
  progress: ProgressMap;
  settings: Settings;
  /** save an attempt (this is what schedules the puzzle's next review) */
  record: (id: string, attempt: Attempt) => Promise<void>;
  /** ids of the puzzles in joseki mode, and a way to change that */
  joseki: string[];
  onJosekiChange: (id: string, on: boolean) => void;
  /** mark a puzzle as broken: it leaves the session */
  onBroken: (id: string) => void;
  /** for editing the puzzle on screen without leaving the session */
  editor: EditorAccess;
  onAddPuzzles: () => void;
  onPrune: () => void;
  /** open Skillbuilder, offered when no reviews are left */
  onTimeTrial: () => void;
  onDone: () => void;
}

/**
 * A spaced-repetition session. It starts as soon as the screen opens: the due puzzles one after another, each
 * once. When it's over, the end screen offers Add puzzles and Prune puzzles.
 */
export function SessionScreen({
  problems,
  learning,
  progress,
  settings,
  record,
  joseki,
  onJosekiChange,
  onBroken,
  editor,
  onAddPuzzles,
  onPrune,
  onTimeTrial,
  onDone,
}: Props) {
  const byId = useMemo(() => new Map(problems.map((p) => [p.id, p])), [problems]);
  const dueIds = () => problems.filter((p) => isDueNow(learning, p.id, progress[p.id])).map((p) => p.id);
  const pickIds = () => pickSessionIds(dueIds(), Math.random, SESSION_SIZE);
  const [queue, setQueue] = useState(() => new SessionQueue(pickIds()));
  const [batch, setBatch] = useState(0);
  const [declined, setDeclined] = useState(false);
  const [, force] = useReducer((n: number) => n + 1, 0);

  const current = queue.current;
  const problem = current ? byId.get(current) : undefined;

  if (current && problem) {
    // a puzzle and a question are shown by different screens, with the same session controls
    const key = `${batch}-${queue.position}-${problem.id}`;
    const controls = {
      problem,
      session: { position: queue.position, total: queue.total, isLast: queue.position === queue.total },
      onResult: (a: Attempt) => {
        if (queue.isAnswered) return; // edited after it was solved, and solved again: one showing counts once
        queue.complete(a.correct);
        force();
        return record(problem.id, a);
      },
      onNext: () => {
        queue.next();
        force();
      },
      onSkip: () => {
        if (!queue.isAnswered) queue.skip();
        queue.next();
        force();
      },
      onExit: () => {
        queue.finish();
        force();
      },
    };
    if (isQuestion(problem)) return <QuizScreen key={key} {...controls} />;
    return (
      <EditableStudy
        key={key}
        editor={editor}
        problem={problem}
        mode="unguided"
        settings={settings}
        onExit={controls.onExit}
        context={{
          kind: 'session',
          ...controls.session,
          onResult: controls.onResult,
          onNext: controls.onNext,
          onSkip: controls.onSkip,
          joseki: joseki.includes(problem.id),
          onJosekiChange: (on) => onJosekiChange(problem.id, on),
          onBroken: problem.builtin
            ? undefined
            : () => {
                queue.skip();
                queue.next();
                force();
                onBroken(problem.id);
              },
        }}
      />
    );
  }

  const stats = queue.stats();
  const dueNow = dueIds().length;
  const spacedCount = problems.filter((p) => inCategory(learning, 'spaced', p.id)).length;
  const nothing = queue.results.length === 0;
  // with nothing in spaced repetition yet, the screen's own advice (add puzzles) comes first
  const offerTrial = !declined && dueNow === 0 && spacedCount > 0 && problems.some((p) => !isQuestion(p));

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <TimeTrialPrompt visible={offerTrial} onStart={onTimeTrial} onClose={() => setDeclined(true)} />
      <ScreenHeader
        title={nothing ? (dueNow > 0 ? 'Session ended' : 'Nothing due right now') : 'Session complete'}
        subtitle={
          nothing
            ? dueNow > 0
              ? `${dueNow} still due.`
              : spacedCount
                ? 'Come back later, or change what is in spaced repetition.'
                : 'Add puzzles to spaced repetition to start reviewing.'
            : undefined
        }
      />
      {nothing ? null : (
        <View style={styles.card}>
          <Text style={styles.big}>
            {stats.reviewed} reviewed · {stats.firstTry} right first time
          </Text>
          {stats.missed ? (
            <Text style={styles.text}>{stats.missed} to practise again later.</Text>
          ) : (
            <Text style={styles.text}>Clean sweep.</Text>
          )}
          {stats.skipped ? <Text style={styles.text}>{stats.skipped} skipped.</Text> : null}
        </View>
      )}
      <View style={styles.actions}>
        {dueNow > 0 ? (
          <Btn
            label={`Review ${Math.min(dueNow, 20)} more`}
            onPress={() => {
              setQueue(new SessionQueue(pickIds()));
              setBatch((b) => b + 1);
              setDeclined(false);
            }}
          />
        ) : null}
        <Btn label="Add puzzles" kind={dueNow > 0 ? 'ghost' : 'solid'} onPress={onAddPuzzles} />
        <Btn label="Prune puzzles" kind="ghost" disabled={spacedCount === 0} onPress={onPrune} />
        <Btn label="Done" kind="ghost" onPress={onDone} />
      </View>
    </ScrollView>
  );
}

const styles = themed(() => ({
  wrap: { padding: 16, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  card: { backgroundColor: theme.card, borderRadius: 12, padding: 16, gap: 6 },
  big: { color: theme.text, fontSize: 18, fontWeight: '700' },
  text: { color: theme.text, fontSize: 15 },
  actions: { gap: 10 },
}));
