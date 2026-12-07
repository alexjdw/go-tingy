import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, View, useWindowDimensions } from 'react-native';
import type { Problem } from '../../data/samples';
import { addBackStep } from '../../nav/backSteps';
import type { QuizCategory } from '../../quiz/categories';
import { buildQuestion, changedCategories, duplicatePosition, moveChoice, newChoiceId } from '../../quiz/draft';
import { type Choice, MIN_CHOICES, type Quiz, quizErrors, quizOf } from '../../quiz/quiz';
import { fingerprint } from '../../sgf/fingerprint';
import { Text, TextInput } from '../components/AppText';
import { CategoryField } from '../components/CategoryField';
import { CorrectSwitch } from '../components/CorrectSwitch';
import { DiscardPrompt, useDiscardGuard } from '../components/DiscardPrompt';
import { PositionBoard } from '../components/PositionBoard';
import { PositionEditor } from '../components/PositionEditor';
import { PositionPicker } from '../components/PositionPicker';
import { Btn, theme, themed } from '../components/theme';

export interface QuestionEditorProps {
  /** the question being edited; absent for a new one */
  initial?: Problem;
  /** the whole library, for "Copy from a puzzle" and for showing a category's items */
  problems: Problem[];
  categories: QuizCategory[];
  onCancel: () => void;
  /** the question, and the categories as the author left them (new ones, memberships, order) */
  onSave: (p: Problem, categories: QuizCategory[]) => void;
}

/** Which position is being edited or copied: the main one, or a choice's. */
type Target = 'main' | { choice: string };
type View_ = { kind: 'edit' | 'copy'; target: Target } | null;

const STEPS = ['Main position', 'Question', 'Choices', 'Explanation', 'Review'] as const;
const LAST = STEPS.length - 1;
/** The step that asks what the question is (the position comes first, then the words that go with it). */
const QUESTION_STEP = 1;

const filled = (s: string | undefined) => !!s?.trim();

/** What is wrong on a step, as messages for the field they belong to (the rest of the form is not asked about). */
function stepProblems(step: number, quiz: Quiz) {
  const out = { prompt: '', choices: {} as Record<string, string>, general: [] as string[] };
  if (step === QUESTION_STEP && !filled(quiz.prompt)) out.prompt = 'Write the question.';
  if (step === 2) {
    if (quiz.choices.length < MIN_CHOICES) out.general.push(`Add at least ${MIN_CHOICES} choices.`);
    quiz.choices.forEach((c, i) => {
      if (!filled(c.text) && !filled(c.position)) out.choices[c.id] = `Choice ${i + 1} needs text or a position.`;
    });
    if (!quiz.choices.some((c) => c.correct)) out.general.push('Mark at least one choice as correct.');
  }
  return out;
}
const hasProblems = (p: ReturnType<typeof stepProblems>) =>
  !!p.prompt || p.general.length > 0 || Object.keys(p.choices).length > 0;

/**
 * Writing a "select all that apply" question as a walkthrough in a modal, one step at a time: a main position first
 * (optional), then what it asks, the choices (text, a position or both; any number correct), an explanation with the
 * categories, and a review. What is required is said by the form itself: Next stays on a step and marks the fields that are missing.
 */
export function QuestionEditor({ initial, problems, categories, onCancel, onSave }: QuestionEditorProps) {
  const { width } = useWindowDimensions();
  const boardW = Math.min(width - 72, 320);
  const smallW = Math.min(width - 72, 200);

  const [id] = useState(() => initial?.id ?? `c-${Date.now()}`);
  const [start] = useState(() => (initial ? quizOf(initial) : null));
  const [before] = useState(categories);
  const [draft, setDraft] = useState(categories);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [prompt, setPrompt] = useState(start?.prompt ?? '');
  const [explanation, setExplanation] = useState(start?.explanation ?? '');
  const [main, setMain] = useState(initial?.sgf ?? '');
  const [choices, setChoices] = useState<Choice[]>(
    () => start?.choices ?? [{ id: newChoiceId() }, { id: newChoiceId() }],
  );
  const [view, setView] = useState<View_>(null);
  const [step, setStep] = useState(0);
  // the step whose fields show what is missing, once Next was pressed on it
  const [tried, setTried] = useState<number | null>(null);

  const quiz: Quiz = { prompt, explanation, choices };
  // unsaved changes are asked about before leaving
  const content = fingerprint({ title, main, quiz });
  const [contentBefore] = useState(content);
  const dirty = content !== contentBefore || !!changedCategories(before, draft);
  // the step Back takes is dropped before leaving, or the way out would be taken for one more step back
  const stepBack = useRef<(() => void) | null>(null);
  const guard = useDiscardGuard(dirty, () => {
    stepBack.current?.();
    onCancel();
  });

  const problemsHere = tried === step ? stepProblems(step, quiz) : stepProblems(-1, quiz);

  const change = (choiceId: string, over: Partial<Choice>) => {
    setChoices((list) => list.map((c) => (c.id === choiceId ? { ...c, ...over } : c)));
  };

  const open = (kind: 'edit' | 'copy', target: Target) => setView({ kind, target });
  const close = useCallback(() => setView(null), []);
  // Back (Android, the browser) leaves the position editor or the picker, not the whole question
  const away = view !== null;
  useEffect(() => (away ? addBackStep(close) : undefined), [away, close]);
  // ...and, in the walkthrough, goes to the step before
  useEffect(() => {
    if (away || step === 0) return;
    const remove = addBackStep(() => setStep((n) => n - 1));
    stepBack.current = remove;
    return remove;
  }, [away, step, dirty]);
  const setPosition = (target: Target, sgf: string) => {
    if (target === 'main') setMain(sgf);
    else change(target.choice, { position: sgf });
    close();
  };

  if (view) {
    const { target } = view;
    const index = target === 'main' ? -1 : choices.findIndex((c) => c.id === target.choice);
    const name = index < 0 ? 'Main position' : `Position of choice ${index + 1}`;
    return view.kind === 'edit' ? (
      <PositionEditor
        title={name}
        initial={(index < 0 ? main : choices[index].position) || undefined}
        onDone={(sgf) => setPosition(target, sgf)}
        onCancel={close}
      />
    ) : (
      <PositionPicker problems={problems} onPick={(sgf) => setPosition(target, sgf)} onCancel={close} />
    );
  }

  const next = () => {
    if (hasProblems(stepProblems(step, quiz))) return setTried(step);
    setTried(null);
    setStep(step + 1);
  };

  const save = () => {
    // a question opened and changed as a whole: go to the first step that is not right
    for (let n = 0; n <= LAST; n++) {
      if (hasProblems(stepProblems(n, quiz))) {
        setTried(n);
        setStep(n);
        return;
      }
    }
    const found = quizErrors(quiz);
    if (found.length) {
      setTried(2);
      setStep(2);
      return;
    }
    guard.release();
    stepBack.current?.();
    onSave(buildQuestion(initial, id, { title, main, quiz }), changedCategories(before, draft) ?? before);
  };

  const positionButtons = (target: Target, has: boolean, of: string) => (
    <>
      <Btn
        label={has ? 'Edit position' : 'Create'}
        accessibilityLabel={has ? `Edit position of ${of}` : `Add position to ${of}`}
        kind="ghost"
        onPress={() => open('edit', target)}
      />
      <Btn
        label="Copy from a puzzle"
        accessibilityLabel={`Copy from a puzzle to ${of}`}
        kind="ghost"
        onPress={() => open('copy', target)}
      />
      {has ? (
        <Btn
          label="Remove position"
          accessibilityLabel={`Remove position of ${of}`}
          kind="ghost"
          onPress={() => (target === 'main' ? setMain('') : change(target.choice, { position: undefined }))}
        />
      ) : null}
    </>
  );

  const body = () => {
    switch (step) {
      case 0:
        return (
          <>
            <Text style={styles.hint}>Start with the board the question is about, if it needs one.</Text>
            {main ? <PositionBoard sgf={main} width={boardW} /> : null}
            <View style={styles.row}>{positionButtons('main', !!main, 'the question')}</View>
          </>
        );
      case 1:
        return (
          <>
            {main ? <PositionBoard sgf={main} width={smallW} small /> : null}
            <Text style={styles.hint}>What do you want to ask?</Text>
            <TextInput
              value={prompt}
              onChangeText={setPrompt}
              placeholder="The question, such as: Which of these shows a deep invasion?"
              placeholderTextColor={theme.muted}
              accessibilityLabel="Question"
              style={[styles.input, !!problemsHere.prompt && styles.invalid]}
              multiline
            />
            {problemsHere.prompt ? <Text style={styles.error}>{problemsHere.prompt}</Text> : null}
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Title"
              placeholderTextColor={theme.muted}
              accessibilityLabel="Title"
              style={styles.input}
            />
          </>
        );
      case 2:
        return (
          <>
            <Text style={styles.hint}>
              Give each choice text, a position or both, and mark every one that is correct.
            </Text>
            {choices.map((c, i) => {
              const of = `choice ${i + 1}`;
              const bad = problemsHere.choices[c.id];
              return (
                <View key={c.id} style={[styles.card, !!bad && styles.invalid]}>
                  <View style={styles.row}>
                    <Text style={[styles.heading, { flex: 1 }]}>Choice {i + 1}</Text>
                    <CorrectSwitch
                      n={i + 1}
                      correct={!!c.correct}
                      onChange={(v) => change(c.id, { correct: v ? true : undefined })}
                    />
                  </View>
                  <TextInput
                    value={c.text ?? ''}
                    onChangeText={(t) => change(c.id, { text: t })}
                    placeholder="Text"
                    placeholderTextColor={theme.muted}
                    accessibilityLabel={`Choice ${i + 1} text`}
                    style={[styles.input, styles.inset]}
                    multiline
                  />
                  {c.position ? <PositionBoard sgf={c.position} width={smallW} small /> : null}
                  <View style={styles.row}>
                    {positionButtons({ choice: c.id }, !!c.position, of)}
                    {c.position ? (
                      <Btn
                        label="Duplicate choice position"
                        accessibilityLabel={`Duplicate choice position of ${of}`}
                        kind="ghost"
                        onPress={() => setChoices((list) => duplicatePosition(list, c.id))}
                      />
                    ) : null}
                  </View>
                  <View style={styles.row}>
                    <Btn
                      label="Move up"
                      accessibilityLabel={`Move ${of} up`}
                      kind="ghost"
                      disabled={i === 0}
                      onPress={() => setChoices((list) => moveChoice(list, c.id, -1))}
                    />
                    <Btn
                      label="Move down"
                      accessibilityLabel={`Move ${of} down`}
                      kind="ghost"
                      disabled={i === choices.length - 1}
                      onPress={() => setChoices((list) => moveChoice(list, c.id, 1))}
                    />
                    <Btn
                      label="Remove"
                      accessibilityLabel={`Remove ${of}`}
                      kind="ghost"
                      onPress={() => setChoices((list) => list.filter((x) => x.id !== c.id))}
                    />
                  </View>
                  {bad ? <Text style={styles.error}>{bad}</Text> : null}
                </View>
              );
            })}
            <Btn
              label="Add choice"
              kind="ghost"
              onPress={() => setChoices((list) => [...list, { id: newChoiceId() }])}
            />
            {problemsHere.general.map((e) => (
              <Text key={e} style={styles.error}>
                {e}
              </Text>
            ))}
          </>
        );
      case 3:
        return (
          <>
            <TextInput
              value={explanation}
              onChangeText={setExplanation}
              placeholder="Explanation, shown with the answer"
              placeholderTextColor={theme.muted}
              accessibilityLabel="Explanation"
              style={styles.input}
              multiline
            />
            <CategoryField
              puzzleId={id}
              title={title || prompt}
              problems={problems}
              categories={draft}
              onChange={setDraft}
            />
          </>
        );
      default:
        return (
          <View style={styles.card}>
            <Text style={styles.heading}>{prompt.trim() || '(no question yet)'}</Text>
            {main ? <PositionBoard sgf={main} width={boardW} /> : null}
            <View style={styles.row}>
              {choices.map((c) => (
                <View
                  key={c.id}
                  // as wide as its picture, so that a long text wraps under it
                  style={[
                    styles.answer,
                    c.position && { width: Math.min(boardW, 140) + 20 },
                    c.correct && styles.right,
                  ]}
                >
                  {c.position ? <PositionBoard sgf={c.position} width={Math.min(boardW, 140)} small /> : null}
                  {c.text?.trim() ? <Text style={styles.text}>{c.text.trim()}</Text> : null}
                </View>
              ))}
            </View>
            {explanation.trim() ? <Text style={styles.hint}>{explanation.trim()}</Text> : null}
          </View>
        );
    }
  };

  return (
    <View style={styles.screen}>
      <DiscardPrompt what="question" {...guard.prompt} />
      {/* one modal at a time: the walkthrough steps aside while the discard question is asked */}
      <Modal transparent visible={!guard.prompt.visible} animationType="slide" onRequestClose={guard.cancel}>
        <View style={styles.backdrop}>
          <View style={styles.sheet} accessibilityViewIsModal>
            <View style={styles.header}>
              <Btn label="‹ Cancel" kind="ghost" onPress={guard.cancel} />
              <Text style={styles.title} accessibilityRole="header">
                {initial ? 'Edit question' : 'New question'}
              </Text>
            </View>
            <Text style={styles.hint} accessibilityLabel={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}>
              Step {step + 1} of {STEPS.length} · {STEPS[step]}
            </Text>
            <View style={styles.dots}>
              {STEPS.map((name, n) => (
                <View key={name} style={[styles.dot, n <= step && styles.dotOn]} />
              ))}
            </View>
            <ScrollView
              style={{ flexShrink: 1 }}
              contentContainerStyle={styles.body}
              keyboardShouldPersistTaps="handled"
            >
              {body()}
            </ScrollView>
            <View style={styles.row}>
              <Btn
                label="Back"
                kind="ghost"
                disabled={step === 0}
                onPress={() => {
                  setTried(null);
                  setStep(step - 1);
                }}
              />
              <View style={{ flex: 1 }} />
              {step === LAST ? <Btn label="Save question" onPress={save} /> : <Btn label="Next" onPress={next} />}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = themed(() => ({
  screen: { flex: 1, backgroundColor: theme.bg },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '100%',
    backgroundColor: theme.bg,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  body: { gap: 12, paddingBottom: 8 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: theme.line },
  dotOn: { backgroundColor: theme.accent },
  invalid: { borderWidth: 1, borderColor: '#e5484d' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, color: theme.text, fontSize: 18, fontWeight: '700' },
  section: { width: '100%', maxWidth: 560, gap: 10 },
  card: { width: '100%', maxWidth: 560, backgroundColor: theme.card, borderRadius: 12, padding: 12, gap: 10 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  heading: { color: theme.text, fontSize: 15, fontWeight: '700' },
  text: { color: theme.text, fontSize: 15 },
  hint: { color: theme.muted, fontSize: 14 },
  error: { color: '#e5484d', fontSize: 14 },
  input: { backgroundColor: theme.card, color: theme.text, borderRadius: 8, padding: 12, fontSize: 15 },
  // inside a card the field needs an edge to be seen
  inset: { borderWidth: 1, borderColor: theme.muted },
  answer: { maxWidth: '100%', borderWidth: 2, borderColor: theme.muted, borderRadius: 8, padding: 8, gap: 6 },
  right: { borderColor: '#30a46c' },
}));
