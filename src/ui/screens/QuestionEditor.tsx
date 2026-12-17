import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import type { Problem } from '../../data/samples';
import { addBackStep } from '../../domain/nav/backSteps';
import type { QuizCategory } from '../../core/quiz/categories';
import { buildQuestion, changedCategories, duplicatePosition, moveChoice, newChoiceId } from '../../core/quiz/draft';
import { type Choice, MIN_CHOICES, type Quiz, quizErrors, quizOf } from '../../core/quiz/quiz';
import { fingerprint } from '../../core/sgf/fingerprint';
import { Text, TextInput } from '../components/AppText';
import { CategoryField } from '../components/CategoryField';
import { CorrectSwitch } from '../components/CorrectSwitch';
import { DiscardPrompt } from '../components/DiscardPrompt';
import { useDiscardGuard } from '../useDiscardGuard';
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

/**
 * Writing a "select all that apply" question on one page: what it asks, a main position, the choices (text, a position
 * or both; any number correct), an explanation and the categories. Nothing is labelled optional: what is required is
 * said by the form, which marks the missing fields when Save is pressed.
 */
export function QuestionEditor({ initial, problems, categories, onCancel, onSave }: QuestionEditorProps) {
  const { width } = useWindowDimensions();
  const boardW = Math.min(width - 48, 320);
  const smallW = Math.min(width - 48, 200);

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
  // Save was pressed: the fields that are required show what is missing
  const [tried, setTried] = useState(false);
  const [preview, setPreview] = useState(false);
  // the form is gone while a position is edited: come back to the same place
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const restore = useRef(false);

  const quiz: Quiz = { prompt, explanation, choices };
  // unsaved changes are asked about before leaving
  const content = fingerprint({ title, main, quiz });
  const [contentBefore] = useState(content);
  const dirty = content !== contentBefore || !!changedCategories(before, draft);
  const guard = useDiscardGuard(dirty, onCancel);

  const missing = {
    prompt: tried && !prompt.trim(),
    choices: tried ? choices.filter((c) => !c.text?.trim() && !c.position) : [],
    count: tried && choices.length < MIN_CHOICES,
    correct: tried && !choices.some((c) => c.correct),
  };

  const change = (choiceId: string, over: Partial<Choice>) => {
    setChoices((list) => list.map((c) => (c.id === choiceId ? { ...c, ...over } : c)));
  };

  const open = (kind: 'edit' | 'copy', target: Target) => setView({ kind, target });
  const close = useCallback(() => {
    restore.current = true;
    setView(null);
  }, []);
  // Back (Android, the browser) leaves the position editor or the picker, not the whole question
  const away = view !== null;
  useEffect(() => (away ? addBackStep(close) : undefined), [away, close]);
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

  const save = () => {
    setTried(true);
    if (quizErrors(quiz).length) return;
    guard.release();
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

  return (
    <ScrollView
      ref={scroll}
      contentContainerStyle={styles.wrap}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={100}
      onScroll={(e) => {
        offset.current = e.nativeEvent.contentOffset.y;
      }}
      onContentSizeChange={() => {
        if (!restore.current) return;
        restore.current = false;
        scroll.current?.scrollTo({ y: offset.current, animated: false });
      }}
    >
      <DiscardPrompt what="question" {...guard.prompt} />
      <View style={styles.header}>
        <Btn label="‹ Cancel" kind="ghost" onPress={guard.cancel} />
        <Text style={styles.title} accessibilityRole="header">
          {initial ? 'Edit question' : 'New question'}
        </Text>
      </View>

      <View style={styles.section}>
        <TextInput
          value={prompt}
          onChangeText={setPrompt}
          placeholder="The question, such as: Which of these shows a deep invasion?"
          placeholderTextColor={theme.muted}
          accessibilityLabel="Question"
          style={[styles.input, missing.prompt && styles.invalid]}
          multiline
        />
        {missing.prompt ? <Text style={styles.error}>Write the question.</Text> : null}
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Title"
          placeholderTextColor={theme.muted}
          accessibilityLabel="Title"
          style={styles.input}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Main position</Text>
        {main ? <PositionBoard sgf={main} width={boardW} /> : null}
        <View style={styles.row}>{positionButtons('main', !!main, 'the question')}</View>
      </View>

      <Text style={[styles.hint, styles.section]}>
        Give each choice text, a position or both, and mark every one that is correct.
      </Text>
      {choices.map((c, i) => {
        const of = `choice ${i + 1}`;
        return (
          <View key={c.id} style={[styles.card, missing.choices.includes(c) && styles.invalid]}>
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
          </View>
        );
      })}

      <View style={styles.section}>
        <Btn label="Add choice" kind="ghost" onPress={() => setChoices((list) => [...list, { id: newChoiceId() }])} />
        <TextInput
          value={explanation}
          onChangeText={setExplanation}
          placeholder="Explanation, shown with the answer"
          placeholderTextColor={theme.muted}
          accessibilityLabel="Explanation"
          style={styles.input}
          multiline
        />
      </View>

      <CategoryField puzzleId={id} title={title || prompt} problems={problems} categories={draft} onChange={setDraft} />

      <View style={styles.section}>
        <Btn label={preview ? 'Hide preview' : 'Preview'} kind="ghost" onPress={() => setPreview((v) => !v)} />
      </View>
      {preview ? (
        <View style={styles.card}>
          <Text style={styles.heading}>{prompt.trim() || '(no question yet)'}</Text>
          {main ? <PositionBoard sgf={main} width={boardW} /> : null}
          <View style={styles.row}>
            {choices.map((c) => (
              <View
                key={c.id}
                // as wide as its picture, so that a long text wraps under it
                style={[styles.answer, c.position && { width: Math.min(boardW, 140) + 20 }, c.correct && styles.right]}
              >
                {c.position ? <PositionBoard sgf={c.position} width={Math.min(boardW, 140)} small /> : null}
                {c.text?.trim() ? <Text style={styles.text}>{c.text.trim()}</Text> : null}
              </View>
            ))}
          </View>
          {explanation.trim() ? <Text style={styles.hint}>{explanation.trim()}</Text> : null}
        </View>
      ) : null}

      <View style={styles.section}>
        {missing.count ? <Text style={styles.error}>Add at least {MIN_CHOICES} choices.</Text> : null}
        {missing.choices.map((c) => (
          <Text key={c.id} style={styles.error}>
            Choice {choices.indexOf(c) + 1} needs text or a position.
          </Text>
        ))}
        {missing.correct ? <Text style={styles.error}>Mark at least one choice as correct.</Text> : null}
        <Btn label="Save question" onPress={save} />
      </View>
    </ScrollView>
  );
}

const styles = themed(() => ({
  wrap: { padding: 12, alignItems: 'center', gap: 12, paddingBottom: 48 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%', maxWidth: 560 },
  title: { flex: 1, color: theme.text, fontSize: 18, fontWeight: '700' },
  section: { width: '100%', maxWidth: 560, gap: 10 },
  card: { width: '100%', maxWidth: 560, backgroundColor: theme.card, borderRadius: 12, padding: 12, gap: 10 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  heading: { color: theme.text, fontSize: 15, fontWeight: '700' },
  text: { color: theme.text, fontSize: 15 },
  hint: { color: theme.muted, fontSize: 14 },
  invalid: { borderWidth: 1, borderColor: '#e5484d' },
  error: { color: '#e5484d', fontSize: 14 },
  input: { backgroundColor: theme.card, color: theme.text, borderRadius: 8, padding: 12, fontSize: 15 },
  // inside a card the field needs an edge to be seen
  inset: { borderWidth: 1, borderColor: theme.muted },
  answer: { maxWidth: '100%', borderWidth: 2, borderColor: theme.muted, borderRadius: 8, padding: 8, gap: 6 },
  right: { borderColor: '#30a46c' },
}));
