import { View } from 'react-native';
import type { Problem } from '../../core/sgf/problem';
import {
  type LessonFlow,
  back as flowBack,
  canGoBack as flowCanGoBack,
  currentItem,
  isDone,
  position,
  replaceSection,
  saveAndNext,
  skip as flowSkip,
} from '../../core/sgf/lessonFlow';
import { collectionsOf } from '../../core/sgf/folders';
import { Text } from '../components/AppText';
import { Btn, theme, themed } from '../components/theme';
import { CreateLessons } from './CreateLessons';
import { Editor } from './Editor';
import type { AppCtx } from './context';

/**
 * Create Lessons: the steps the player goes through (the tree, each section in the Editor, chopping a section further,
 * the collections). Which step is showing lives in `data.lesson`, because Create Lessons unmounts while the Editor is
 * open on a section or while a section is chopped further.
 */
export function lessonScreen(screen: { problem: Problem }, { data, nav, act }: AppCtx) {
  const { lesson, problems, collections, collectionLinks } = data;
  const flow = lesson.flow;
  const stage = lesson.stage === 'edit' && flow && isDone(flow) ? 'place' : lesson.stage;
  const item = flow ? currentItem(flow) : null;
  if (stage === 'edit' && flow && item) {
    const { number, total } = position(flow);
    const initial: Problem = { id: `lesson-${item.id}`, title: item.title, sgf: item.sgf };
    const set = (f: LessonFlow) => act.setLesson({ stage: 'edit', flow: f });
    return (
      <View style={styles.lessonWrap}>
        <View style={styles.strip}>
          <Text style={styles.stripText}>
            Section {number} of {total}
          </Text>
          <Btn label="Back" kind="ghost" disabled={!flowCanGoBack(flow)} onPress={() => set(flowBack(flow))} />
          <Btn label="Skip" kind="ghost" onPress={() => set(flowSkip(flow))} />
          <Btn label="Chop this section further" kind="ghost" onPress={() => act.setLesson({ stage: 'chop', flow })} />
        </View>
        <Editor
          key={`${item.id}-${flow.index}`}
          initial={initial}
          problems={[...problems, initial]}
          onCancel={() => act.setLesson({ stage: 'place', flow })}
          onSave={(p) => set(saveAndNext(flow, p.sgf, p.title))}
        />
      </View>
    );
  }
  if (stage === 'chop' && flow && item) {
    return (
      <CreateLessons
        key={`chop-${item.id}`}
        problem={{ id: `lesson-${item.id}`, title: item.title, sgf: item.sgf }}
        collections={collections}
        soundOn
        onChop={(pieces) => act.setLesson({ stage: 'edit', flow: replaceSection(flow, flow.index, pieces) })}
        onSave={() => {}}
        onBack={() => act.setLesson({ stage: 'edit', flow })}
      />
    );
  }
  return (
    <CreateLessons
      key={stage}
      problem={screen.problem}
      collections={collectionsOf(problems, [
        ...collections,
        ...collectionLinks.filter((l) => l.ids.length).map((l) => l.name),
      ]).map(([c]) => c)}
      soundOn
      linkStamp={act.linkStamp}
      resume={stage === 'place' && flow ? flow : undefined}
      onEditSections={(f) => act.setLesson({ stage: 'edit', flow: f })}
      // lessons cut from the player's own puzzle are theirs too; ones cut from a downloaded puzzle are not
      onSave={(made, links) =>
        void act.saveLesson(screen.problem.mine ? made.map((p) => ({ ...p, mine: true })) : made, links)
      }
      onDone={nav.back}
      onBack={nav.back}
    />
  );
}

const styles = themed(() => ({
  lessonWrap: { flex: 1 },
  strip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    backgroundColor: theme.card,
  },
  stripText: { color: theme.text, fontSize: 14, fontWeight: '700' },
}));
