import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView } from 'react-native';
import type { Problem } from '../../data/samples';
import type { CollectionLink, LinkStamp } from '../../domain/progress/collectionLinks';
import { addBackStep } from '../../domain/nav/backSteps';
import { type Section, placeLesson, sectionsFor } from '../../core/sgf/lesson';
import { startHistory } from '../../core/sgf/lessonCuts';
import { type LessonFlow, flatten, startFlow } from '../../core/sgf/lessonFlow';
import { EMPTY_CHOICE, type PlaceChoice, collectionsFor, exportName } from '../../core/sgf/lessonPlace';
import { type SgfNode, boardDims, parseSgf } from '../../core/sgf/parser';
import { exportPuzzles } from '../exportSgf';
import { LessonExportPanel, LessonPlacePanel } from './LessonPlacePanels';
import { LessonSectionsPanel } from './LessonSectionsPanel';
import { LessonTreePanel } from './LessonTreePanel';
import { useLessonJump } from './useLessonJump';
import { ScreenHeader } from '../components/ScreenHeader';
import { themed } from '../components/theme';

export interface CreateLessonsProps {
  /** The puzzle to cut: the teacher's demonstration, or (with `onChop`) a section being chopped further. */
  problem: Problem;
  /** Names of the collections that exist, for the collection step. */
  collections: string[];
  /** Play the soft stone sounds of the jump (the sound setting; default on). They are also off with reduced motion. */
  soundOn?: boolean;
  /**
   * Chopping a section from the Editor: the sections step ends with "Use these pieces", which calls this with the
   * included sections in order (the parent replaces the section with `replaceSection`). Without it, the full flow runs.
   */
  onChop?: (pieces: Section[]) => void;
  /**
   * "Edit sections": the flow, at its first included section. The parent opens the Editor on `currentItem(flow)`,
   * advances it with `saveAndNext` / `skip` / `back` (`src/sgf/lessonFlow.ts`), may chop a section by opening this
   * screen again with `onChop` and calling `replaceSection`, and when `isDone(flow)` shows this screen again with
   * `resume={flow}`.
   */
  onEditSections?: (flow: LessonFlow) => void;
  /** Open at the collection step with these sections, after they were edited. */
  resume?: LessonFlow;
  /**
   * The teacher saved: the new puzzles (already in `collections`, first is the home) and the links for the other
   * collections. Called once, from the collection step; not called when "None" is chosen. The screen stays open for
   * the export step, so the parent must not navigate away here.
   */
  onSave: (problems: Problem[], links: CollectionLink[]) => void;
  /** Who and when for the links `onSave` gets (this device's id; defaults to now, no device). */
  linkStamp?: () => LinkStamp;
  /** The last step's Done. Defaults to `onBack`. */
  onDone?: () => void;
  /** Back from the first step. */
  onBack: () => void;
}

type Phase = 'tree' | 'sections' | 'place' | 'export';

function readRoot(sgf: string): SgfNode {
  try {
    return parseSgf(sgf);
  } catch {
    return parseSgf('(;GM[1]SZ[19])');
  }
}

export function CreateLessons({
  problem,
  collections,
  soundOn = true,
  onChop,
  onEditSections,
  resume,
  onSave,
  linkStamp,
  onDone,
  onBack,
}: CreateLessonsProps) {
  const root = useMemo(() => readRoot(problem.sgf), [problem.sgf]);
  const dims = useMemo(() => boardDims(root), [root]);

  const [phase, setPhase] = useState<Phase>(resume ? 'place' : 'tree');
  const [flow, setFlow] = useState<LessonFlow | null>(resume ?? null);

  // The tree is edited in place (labels), so a counter says when to draw again.
  const [, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const nav = useLessonJump(root, dims, soundOn);
  const [hist, setHist] = useState(startHistory);

  const base = problem.title.trim() || 'Lesson';
  const toSections = () => {
    const { cuts, branches } = hist.now;
    setFlow(startFlow(sectionsFor(root, cuts, branches, false, base)));
    setPhase('sections');
  };

  const [choice, setChoice] = useState<PlaceChoice>(EMPTY_CHOICE);
  const [newName, setNewName] = useState('');
  const [saved, setSaved] = useState<Problem[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (phase === 'sections') return addBackStep(() => setPhase('tree'));
    if (phase === 'place') return addBackStep(() => setPhase('sections'));
  }, [phase]);

  const included: Section[] = flow ? flatten(flow) : [];
  const save = () => {
    const cols = collectionsFor(choice);
    if (cols.length) {
      const r = placeLesson(included, cols, linkStamp?.());
      setSaved(r.problems);
      onSave(r.problems, r.links);
    } else {
      setSaved(included.map((s, i) => ({ id: `lesson-export-${i}`, title: s.title, sgf: s.sgf })));
    }
    setPhase('export');
  };
  const doExport = async () => {
    setMessage(await exportPuzzles(saved, exportName(choice, base)));
  };

  const headerTitle =
    phase === 'tree' ? 'Create lessons' : phase === 'sections' ? 'Sections' : phase === 'place' ? 'Add to' : 'Export';

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <ScreenHeader
        title={headerTitle}
        subtitle={problem.title}
        onBack={phase === 'export' ? (onDone ?? onBack) : onBack}
      />

      {phase === 'tree' && (
        <LessonTreePanel {...{ root, dims, nav, hist, setHist, bump }} seed={problem.sgf} onNext={toSections} />
      )}

      {phase === 'sections' && flow && (
        <LessonSectionsPanel {...{ flow, onChop, onEditSections }} onFlow={setFlow} onNext={() => setPhase('place')} />
      )}

      {phase === 'place' && (
        <LessonPlacePanel
          {...{ collections, choice, setChoice, newName, setNewName }}
          count={included.length}
          onSave={save}
        />
      )}

      {phase === 'export' && (
        <LessonExportPanel
          {...{ choice, message }}
          saved={saved.length}
          onExport={doExport}
          onDone={onDone ?? onBack}
        />
      )}
    </ScrollView>
  );
}

const styles = themed(() => ({
  wrap: { padding: 12, gap: 10, alignItems: 'stretch', maxWidth: 600, width: '100%', alignSelf: 'center' },
}));
