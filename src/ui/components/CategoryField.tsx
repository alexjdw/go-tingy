import { useState } from 'react';
import { View } from 'react-native';
import type { Problem } from '../../data/samples';
import { type QuizCategory, categoriesOf, categoryPuzzles, moveItem } from '../../quiz/categories';
import { joinCategory, toggleMembership } from '../../quiz/draft';
import { Text, TextInput } from './AppText';
import { ChipRow } from './ChipRow';
import { Btn, theme, themed } from './theme';

/** How many neighbors on each side of this puzzle a category's list shows. */
const AROUND = 3;

interface Props {
  puzzleId: string;
  /** what this puzzle is called right now */
  title: string;
  /** the library, for the names of a category's other puzzles */
  problems: Problem[];
  categories: QuizCategory[];
  onChange: (next: QuizCategory[]) => void;
}

/**
 * The optional categories of the puzzle being edited: which it is in, new ones by name, and its place by difficulty in
 * each (easiest first). Closed until asked for.
 */
export function CategoryField({ puzzleId, title, problems, categories, onChange }: Props) {
  const [shown, setShown] = useState(false);
  const [name, setName] = useState('');
  const mine = categoriesOf(categories, puzzleId);
  const summary = mine.length ? mine.map((c) => c.name).join(', ') : 'none';

  const add = () => {
    onChange(joinCategory(categories, name, puzzleId));
    setName('');
  };

  return (
    <View style={styles.box}>
      <Btn
        label={`Categories (optional): ${summary}`}
        kind="ghost"
        accessibilityLabel="Categories"
        onPress={() => setShown((v) => !v)}
      />
      {shown ? (
        <>
          {categories.length ? (
            <ChipRow>
              {categories.map((c) => (
                <Btn
                  key={c.id}
                  label={c.name}
                  accessibilityLabel={`Category ${c.name}`}
                  kind={c.items.includes(puzzleId) ? 'solid' : 'ghost'}
                  onPress={() => onChange(toggleMembership(categories, c.id, puzzleId))}
                />
              ))}
            </ChipRow>
          ) : null}
          <View style={styles.row}>
            <TextInput
              value={name}
              onChangeText={setName}
              onSubmitEditing={add}
              placeholder="New category name"
              placeholderTextColor={theme.muted}
              accessibilityLabel="New category name"
              style={styles.input}
            />
            <Btn label="Add category" kind="ghost" disabled={!name.trim()} onPress={add} />
          </View>
          {mine.map((c) => (
            <Order
              key={c.id}
              category={c}
              puzzleId={puzzleId}
              title={title}
              problems={problems}
              onMove={(step, alive) => onChange(moveItem(categories, c.id, puzzleId, step, alive))}
            />
          ))}
        </>
      ) : null}
    </View>
  );
}

/** One category's puzzles around this one, easiest first, with the buttons that move this one. */
function Order({
  category,
  puzzleId,
  title,
  problems,
  onMove,
}: {
  category: QuizCategory;
  puzzleId: string;
  title: string;
  problems: Problem[];
  onMove: (step: -1 | 1, alive: (id: string) => boolean) => void;
}) {
  const name = title.trim() || 'Untitled';
  const others = problems.filter((p) => p.id !== puzzleId);
  const items = categoryPuzzles<{ id: string; title: string }>(category, [...others, { id: puzzleId, title: name }]);
  const at = items.findIndex((p) => p.id === puzzleId);
  const from = Math.max(0, at - AROUND);
  const alive = new Set(items.map((p) => p.id));
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>
        {category.name}: number {at + 1} of {items.length}, easiest first
      </Text>
      {items.slice(from, at + AROUND + 1).map((p, i) => (
        <Text key={p.id} style={p.id === puzzleId ? styles.me : styles.hint} numberOfLines={1}>
          {from + i + 1}. {p.title}
          {p.id === puzzleId ? ' (this one)' : ''}
        </Text>
      ))}
      <View style={styles.row}>
        <Btn
          label="Easier"
          accessibilityLabel={`Easier in ${category.name}`}
          kind="ghost"
          disabled={at <= 0}
          onPress={() => onMove(-1, (id) => alive.has(id))}
        />
        <Btn
          label="Harder"
          accessibilityLabel={`Harder in ${category.name}`}
          kind="ghost"
          disabled={at >= items.length - 1}
          onPress={() => onMove(1, (id) => alive.has(id))}
        />
      </View>
    </View>
  );
}

const styles = themed(() => ({
  box: { width: '100%', maxWidth: 560, gap: 8 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  card: { backgroundColor: theme.card, borderRadius: 12, padding: 12, gap: 6 },
  heading: { color: theme.text, fontSize: 14, fontWeight: '700' },
  hint: { color: theme.muted, fontSize: 14 },
  me: { color: theme.text, fontSize: 14, fontWeight: '700' },
  input: {
    flex: 1,
    minWidth: 160,
    backgroundColor: theme.card,
    color: theme.text,
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
  },
}));
