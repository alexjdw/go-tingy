import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Text } from '../components/AppText';
import type { Problem } from '../../data/samples';
import { type Attempt, LEVEL_COLORS } from '../../domain/progress/skill';
import { type Choice, type ChoiceResult, QUIZ_PAR_MS, choiceResult, isRightAnswer, quizOf } from '../../core/quiz/quiz';
import { PositionBoard } from '../components/PositionBoard';
import { Btn, theme, themed } from '../components/theme';

export interface QuizScreenProps {
  /** a puzzle with a `quiz` */
  problem: Problem;
  /** in a spaced-repetition session: where we are in it */
  session?: { position: number; total: number; isLast: boolean };
  /** called once, when the answer is submitted (sessions record it; Browse passes nothing) */
  onResult?: (attempt: Attempt) => void | Promise<void>;
  /** session: go on to the next puzzle */
  onNext?: () => void;
  /** session: leave this one for now */
  onSkip?: () => void;
  onExit: () => void;
}

/** The time, read only from effects and presses. */
const clock = () => Date.now();

const GAP = 8;
/** A choice's border and padding on each side, around its board. */
const EDGE = 8;

const VERDICT: Record<ChoiceResult, string> = {
  right: '✓ Correct pick',
  missed: '! Missed',
  wrong: '✗ Wrong pick',
  left: '',
};

/**
 * A multiple choice question, "select all that apply": pick the choices, submit, then every choice says how it turned
 * out. Only a spaced-repetition session times and records the answer. Positions are never color flipped.
 */
export function QuizScreen({ problem, session, onResult, onNext, onSkip, onExit }: QuizScreenProps) {
  const { width } = useWindowDimensions();
  // only questions that fit the format reach the screens (see `fitsFormat`)
  const quiz = quizOf(problem)!;
  const full = Math.min(width - 24, 560);
  const half = Math.floor((full - GAP) / 2);
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const [submitted, setSubmitted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(0);
  const sent = useRef(false);

  // the clock runs from when the question opens until it is submitted
  useEffect(() => {
    if (submitted) return;
    startRef.current ||= Date.now();
    if (!session) return;
    const t = setInterval(() => setElapsed(Date.now() - startRef.current), 250);
    return () => clearInterval(t);
  }, [session, submitted]);

  const toggle = (id: string) =>
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const submit = () => {
    if (sent.current) return;
    sent.current = true;
    const at = clock();
    const ms = at - startRef.current;
    setElapsed(ms);
    setSubmitted(true);
    void onResult?.({ correct: isRightAnswer(quiz, picked), ms, parMs: QUIZ_PAR_MS, at });
  };

  const restart = () => {
    sent.current = false;
    startRef.current = 0;
    setPicked(new Set());
    setElapsed(0);
    setSubmitted(false);
  };

  const right = submitted && isRightAnswer(quiz, picked);

  const choice = (c: Choice, i: number) => {
    const on = picked.has(c.id);
    const result = submitted ? choiceResult(c, picked) : null;
    const verdict = result ? VERDICT[result] : '';
    const board = !!c.position;
    return (
      <Pressable
        key={c.id}
        onPress={() => toggle(c.id)}
        disabled={submitted}
        accessibilityRole="checkbox"
        aria-checked={on}
        accessibilityLabel={[`Choice ${i + 1}`, c.text, verdict.slice(2)].filter(Boolean).join(', ')}
        style={({ pressed }) => [
          styles.choice,
          { width: board ? half : full },
          on && styles.picked,
          result === 'right' && styles.right,
          result === 'wrong' && styles.wrong,
          result === 'missed' && styles.missed,
          pressed && { opacity: 0.7 },
        ]}
      >
        {board ? (
          // the picture takes no touches of its own: a tap anywhere on the card picks the choice
          <View style={styles.picture}>
            <PositionBoard sgf={c.position!} width={half - EDGE * 2} small />
          </View>
        ) : null}
        <View style={styles.label}>
          <Text style={styles.box}>{on ? '☑' : '☐'}</Text>
          <Text style={styles.choiceText}>{c.text ?? `Choice ${i + 1}`}</Text>
        </View>
        {verdict ? <Text style={styles.verdict}>{verdict}</Text> : null}
      </Pressable>
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.header}>
        <Btn label={session ? '‹ End' : '‹ Back'} onPress={onExit} kind="ghost" />
        <View style={styles.heading}>
          <Text style={styles.title} numberOfLines={1}>
            {problem.title}
          </Text>
          <Text style={styles.sub}>
            {session ? `Review ${session.position} of ${session.total} · ${(elapsed / 1000).toFixed(0)}s` : 'Question'}
          </Text>
        </View>
      </View>

      <Text style={styles.prompt}>{quiz.prompt}</Text>
      {problem.sgf ? <PositionBoard sgf={problem.sgf} width={Math.min(full, 420)} /> : null}
      <Text style={styles.sub}>Select all that apply.</Text>
      <View style={[styles.grid, { width: full }]}>{quiz.choices.map(choice)}</View>
      {submitted ? (
        <Text style={[styles.status, { color: right ? LEVEL_COLORS.green : LEVEL_COLORS.red }]}>
          {right ? 'Right!' : 'Not quite.'}
        </Text>
      ) : null}
      {submitted && quiz.explanation ? <Text style={styles.explanation}>{quiz.explanation}</Text> : null}

      <View style={styles.actions}>
        {!submitted ? <Btn label="Submit" onPress={submit} disabled={picked.size === 0} /> : null}
        {submitted && !session ? <Btn label="Restart" onPress={restart} /> : null}
        {session ? (
          submitted ? (
            <Btn label={session.isLast ? 'Finish' : 'Next ›'} onPress={() => onNext?.()} />
          ) : (
            <Btn label="Skip" kind="ghost" onPress={() => onSkip?.()} />
          )
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = themed(() => ({
  wrap: { padding: 12, alignItems: 'center', gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 560 },
  heading: { flex: 1, marginLeft: 8 },
  title: { color: theme.text, fontSize: 18, fontWeight: '700' },
  sub: { color: theme.muted, fontSize: 13 },
  prompt: { color: theme.text, fontSize: 18, fontWeight: '600', maxWidth: 560, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, alignItems: 'stretch' },
  choice: {
    backgroundColor: theme.card,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: 'transparent',
    padding: EDGE - 3,
    gap: 6,
    minHeight: 48,
    justifyContent: 'center',
  },
  picked: { borderColor: theme.accent },
  right: { borderColor: LEVEL_COLORS.green },
  wrong: { borderColor: LEVEL_COLORS.red },
  missed: { borderColor: LEVEL_COLORS.yellow, borderStyle: 'dashed' },
  picture: { pointerEvents: 'none', alignItems: 'center' },
  label: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  box: { color: theme.text, fontSize: 18 },
  choiceText: { color: theme.text, fontSize: 15, flex: 1 },
  verdict: { color: theme.text, fontSize: 13, fontWeight: '700', paddingHorizontal: 4 },
  status: { color: theme.text, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  explanation: { color: theme.text, fontSize: 15, maxWidth: 560, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
}));
