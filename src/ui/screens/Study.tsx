import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Text } from '../components/AppText';
import type { Problem } from '../../data/samples';
import type { MarkKind } from '../../core/sgf/markup';
import { StudyEngine, chooseFlip, rollTri, type Mode } from '../../domain/study/engine';
import { hasSecondSide } from '../../domain/study/lines';
import { graphicsPoints } from '../../core/sgf/graphics';
import { allPoints, boardDims, type Point, type SgfNode } from '../../core/sgf/parser';
import { canSplitAt, splitProblem } from '../../core/sgf/split';
import { layoutTree } from '../../domain/study/treeLayout';
import { solutionDiagram } from '../../domain/study/diagram';
import type { Settings } from '../../domain/settings/types';
import { BoardView } from '../components/Board';
import { fitWidth, initialViewport } from '../../core/go/viewport';
import {
  type Attempt,
  type SelfRating,
  LEVEL_COLORS,
  reachedPaperLevel,
  worseRating,
} from '../../domain/progress/skill';
import { RatingPrompt } from '../components/RatingPrompt';
import { BoardStamps } from '../components/BoardStamps';
import { MoreActions } from '../components/MoreActions';
import { StudyHeader } from '../components/StudyHeader';
import { DiagramControls } from '../components/DiagramControls';
import { ExploreButtons, SessionButtons } from '../components/StudyStepButtons';
import { studyStatus, studySubtitle } from '../../domain/study/statusLine';
import { Fireworks } from '../components/Fireworks';
import { TreeView } from '../components/TreeView';
import type { StudyContext } from '../../domain/study/context';
import { Btn, theme, themed } from '../components/theme';
import { useArrowKeys } from '../keys';
import { playStone } from '../sound';
import { HintButton } from '../components/HintButton';
import { useHint } from './useHint';
import { useReplies } from './useReplies';
import { useZoom, zoomedTap } from '../zoom';
import { useStudyClock } from './useStudyClock';
import { useNewLearning } from './useNewLearning';

interface Props {
  problem: Problem;
  mode: Mode;
  settings: Settings;
  /** how the puzzle is studied: decides what is offered (see `src/study/context.ts`) */
  context: StudyContext;
  onExit: () => void;
  /** edit this puzzle (see `EditableStudy`) */
  onEdit?: () => void;
}

/** Height of everything above and below the board that must stay on screen: header, mode buttons, "to play" line. */
const BOARD_CHROME = 210;

export function Study({ problem, mode, settings, context, onExit, onEdit }: Props) {
  const browse = context.kind === 'browse' ? context : undefined;
  const session = context.kind === 'session' ? context : undefined;
  const skillbuilder = context.kind === 'skillbuilder' ? context : undefined;
  const fresh = context.kind === 'newLearning' ? context : undefined;
  const skill = browse?.skill;
  const onResult = session?.onResult;
  const onSplit = browse?.onSplit;
  const onModeChange = browse?.onModeChange;
  const flipLock = browse?.flipLock;
  const onFlipLock = browse?.onFlipLock;
  const joseki = (browse ?? session)?.joseki ?? false;
  const onJosekiChange = (browse ?? session)?.onJosekiChange;
  const { width, height: screenH } = useWindowDimensions();
  // Joseki mode: a second pass from the other side, with the same colors as the first.
  const twoSided = useMemo(
    () => joseki && mode !== 'explore' && !skillbuilder && hasSecondSide(problem.sgf),
    [joseki, mode, problem.sgf, skillbuilder],
  );
  const [side, setSide] = useState<'first' | 'second'>('first');
  // Chosen once when the puzzle loads, then kept: for every mode, restart and joseki side.
  const [flip] = useState(() => flipLock ?? chooseFlip(settings.flipColors));
  useEffect(() => onFlipLock?.(flip), []); // eslint-disable-line react-hooks/exhaustive-deps
  // Paper mode (solving only): a still diagram, solved in the head and then rated. Chosen once, like the flip.
  const [paper] = useState(
    () =>
      mode === 'unguided' &&
      !skillbuilder &&
      !fresh &&
      reachedPaperLevel(skill, settings.paperFrom) &&
      rollTri(settings.paper),
  );
  const [asking, setAsking] = useState(false);
  /** Paper mode: the diagram is turned over to show the numbered solution (double tap). */
  const [flipped, setFlipped] = useState(false);
  const lastTap = useRef(0);
  const [rating, setRating] = useState<SelfRating | null>(null);
  const [carry, setCarry] = useState<{ mistakes: number; ms: number; parMs: number; self?: SelfRating } | null>(null);
  const activeSide = twoSided ? side : 'first';
  const engine = useMemo(
    () =>
      new StudyEngine(problem.sgf, mode, {
        markChoices: paper || fresh || activeSide === 'second' ? 'off' : settings.markChoices,
        flipColors: settings.flipColors,
        side: activeSide,
        flipped: flip,
      }),
    [problem.sgf, mode, settings, activeSide, flip], // eslint-disable-line react-hooks/exhaustive-deps
  );
  /** The first side of a joseki is done, and the other side is still to play. */
  const sidePending = twoSided && side === 'first' && (paper ? rating !== null : engine.snap.status === 'solved');
  const base = useMemo(
    () =>
      initialViewport(
        [...allPoints(engine.root), ...graphicsPoints(engine.root, engine.dims)],
        engine.dims,
        engine.open,
      ),
    [engine],
  );
  const zoom = useZoom(base);
  // a tall puzzle is drawn smaller, so the "to play" line under it is on screen without scrolling
  const boardW = fitWidth(zoom.view, Math.min(width - 24, 560), screenH - BOARD_CHROME);
  const [, force] = useReducer((n: number) => n + 1, 0);
  // Explore mode walks the tree: the arrow keys (and the tree picture) step along it.
  const stepBack = useCallback(() => {
    if (engine.back()) force();
  }, [engine]);
  const stepForward = useCallback(() => {
    if (engine.forward()) force();
  }, [engine]);
  const jumpTo = useCallback(
    (node: SgfNode) => {
      if (engine.jumpTo(node)) force();
    },
    [engine],
  );
  const split = () => {
    const piece = engine.snap.node && splitProblem(problem, engine.root, engine.snap.node, engine.flipped);
    if (piece) onSplit?.(piece);
  };
  useArrowKeys(mode === 'explore' ? { onLeft: stepBack, onRight: stepForward } : null);
  const treeLayout = useMemo(
    () => (mode === 'explore' ? layoutTree(engine.root, boardDims(engine.root)) : null),
    [engine, mode],
  );
  const [flash, setFlash] = useState<'wrong' | null>(null);
  /** After the correct stamp of a diagram puzzle: the kind of mark a tap puts down. */
  const [diagramKind, setDiagramKind] = useState<MarkKind>('EY');
  const [showBook, setShowBook] = useState(false);

  const clock = useStudyClock(engine, mode);
  const { startNow } = clock;

  // Replay up to the branching point, one stone at a time.
  const phase = engine.phase;
  useEffect(() => {
    if (phase !== 'replay') return;
    const t = setInterval(() => {
      if (engine.replayStep()) playStone();
      if (engine.phase !== 'replay') {
        clearInterval(t);
        startNow();
      }
      force();
    }, 550);
    return () => clearInterval(t);
  }, [engine, phase, startNow]);

  const s = engine.snap;
  /** Paper mode, the part where the diagram is only looked at (after any given moves were clicked through). */
  const looking = paper && phase === 'play';
  useEffect(() => {
    if (!looking) return;
    zoom.reset(); // the zoom needs taps, which a still diagram does not take
    clock.begin();
  }, [looking]); // eslint-disable-line react-hooks/exhaustive-deps
  // Solve mode: a hint button that unlocks after a wait (not in Skillbuilder, which is timed and scored).
  const canHint = mode === 'unguided' && phase === 'play' && !paper && s.status !== 'solved';
  const learn = useNewLearning(engine, fresh, clock);
  // New Learning's hint button waits until its own dots are gone
  const hint = useHint(engine, canHint && !learn.dotted);
  const hints =
    phase === 'play' && (mode === 'guided' || showBook || learn.dotted)
      ? engine.bookMoves()
      : canHint
        ? hint.points
        : [];

  const shake = () => {
    setFlash('wrong');
    setTimeout(() => setFlash(null), 500);
  };

  /**
   * A side is over: solved on the board, or (paper mode) rated by the player, who gives `self`. The first side of a
   * joseki waits for the other; otherwise the result goes to Skillbuilder or the spaced-repetition session.
   */
  const finishAttempt = (ms: number, mistakes: number, self?: SelfRating) => {
    if (skillbuilder) {
      skillbuilder.onSolved({ ms, mistakes, moves: Math.max(1, engine.playerMoves) });
    } else if (fresh) {
      learn.solved(ms);
    } else if (twoSided && side === 'first') {
      setCarry({ mistakes, ms, parMs: engine.parMs(), self });
    } else if (engine.tracksSkill && session && onResult) {
      const one: Attempt = self
        ? { correct: mistakes === 0, ms, parMs: engine.parMs(), at: Date.now(), self }
        : engine.attempt(ms);
      // a joseki is one attempt over both sides: right only if both were clean, with both times added up
      const attempt: Attempt = carry
        ? {
            ...one,
            correct: one.correct && carry.mistakes === 0,
            ms: one.ms + carry.ms,
            parMs: one.parMs + carry.parMs,
            ...(carry.self || one.self ? { self: worseRating(carry.self, one.self) } : {}),
          }
        : one;
      void onResult(attempt);
    }
  };

  /** The line is solved, by the player's stone or by the reply that followed it. */
  const solved = () => {
    finishAttempt(clock.finish(), engine.mistakes);
  };

  // The engine's own steps after the player's stone: the opponent's reply, a double pass (see `handle`).
  const answerLater = useReplies(engine, { playStone, solved, force });

  const handle = (p: { x: number; y: number }) => {
    if (phase === 'replay' || engine.replyPending) return;
    if (engine.diagramStage) {
      clock.begin();
      engine.toggleDiagramMark(diagramKind, p);
      force();
      return;
    }
    if (phase === 'mark') {
      engine.toggleMark(p);
      force();
      return;
    }
    clock.begin();
    const r = engine.play(p, { deferReply: true });
    if (r === 'ok' || r === 'solved') playStone();
    if (r === 'wrong') shake();
    if (r === 'solved') solved();
    // the opponent answers a moment later, so that the reply is seen coming
    if (engine.replyPending) answerLater();
    force();
  };

  /** Paper mode: "Done" asks how it went; this takes the answer. */
  const rate = (r: SelfRating) => {
    const ms = clock.stop();
    setAsking(false);
    setRating(r);
    finishAttempt(ms, r === 'toohard' ? 1 : 0, r);
    force();
  };
  const paperDone = () => {
    setAsking(true);
  };
  const clearPaper = () => {
    clock.resume();
    setFlipped(false);
    setAsking(false);
    setRating(null);
  };
  const onTap = (p: Point) => zoomedTap(zoom, p, handle);
  const answer = useMemo(
    () => (paper && flipped ? solutionDiagram(engine.root, engine.dims) : null),
    [paper, flipped, engine],
  );
  /** Paper mode: two taps in quick succession turn the diagram over, and again turn it back. */
  const diagramTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 400) {
      lastTap.current = 0;
      setFlipped((f) => !f);
    } else lastTap.current = now;
  };

  /** Check the eyes the player marked after the correct stamp. */
  const checkEyes = () => {
    const r = engine.checkDiagram();
    if (r === 'wrong') shake();
    if (r === 'solved') {
      playStone();
      solved();
    }
    force();
  };

  const submit = () => {
    if (engine.submitMarks() === 'wrong') shake();
    force();
  };

  /** Go back to the first side, e.g. after joseki mode is switched on or off. */
  const resetSides = () => {
    clearPaper();
    setSide('first');
    setCarry(null);
    clock.reset();
    setShowBook(false);
    zoom.reset();
  };

  const otherSide = () => {
    clearPaper();
    setSide('second');
    clock.reset();
    setShowBook(false);
    zoom.reset();
  };

  const restart = () => {
    if (twoSided && side === 'second') {
      resetSides(); // a restart goes back to the first side, the way a joseki starts
      return;
    }
    clearPaper();
    engine.reset();
    hint.rearm();
    clock.reset();
    setShowBook(false);
    zoom.reset();
    force();
  };

  const status = studyStatus({
    engine,
    mode,
    sidePending,
    paper,
    rating,
    showingAnswer: !!answer,
    looking,
    asking,
  });

  const subtitle = studySubtitle({
    mode,
    session,
    side: twoSided ? side : undefined,
    elapsedMs: clock.elapsed,
    flipped: engine.flipped,
    paper,
  });

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Fireworks fire={settings.fireworks === true && s.status === 'solved' && mode !== 'explore'} />
      <StudyHeader
        title={problem.title}
        ending={!!(session || skillbuilder || fresh)}
        subtitle={subtitle}
        zoom={looking ? null : zoom}
        onExit={onExit}
      />

      {onModeChange ? (
        <View style={styles.row}>
          {(
            [
              ['guided', 'Hints'],
              ['unguided', 'Solve'],
              ['explore', 'Explore'],
            ] as [Mode, string][]
          ).map(([m, label]) => (
            <Btn key={m} label={label} kind={mode === m ? 'solid' : 'ghost'} onPress={() => onModeChange(m)} />
          ))}
        </View>
      ) : null}

      <View style={[styles.boardBox, flash === 'wrong' && styles.wrong, zoom.mode === 'armed' && styles.armed]}>
        <Pressable
          onPress={paper && phase === 'play' ? diagramTap : undefined}
          accessibilityLabel={paper && phase === 'play' ? 'Diagram: double tap to turn it over' : undefined}
        >
          <BoardView
            seed={problem.sgf}
            board={answer ? answer.board : s.board}
            view={zoom.view}
            width={boardW}
            last={answer ? null : s.last}
            hints={answer ? [] : hints}
            marks={engine.marks}
            markup={
              answer
                ? answer.numbers.map((m) => ({ kind: 'LB' as const, point: m.point, label: String(m.n) }))
                : engine.markup()
            }
            graphics={answer ? undefined : engine.graphics()}
            onPlay={onTap}
            open={engine.open}
            animKey={engine.placed}
            disabled={phase === 'replay' || looking || (s.status === 'solved' && mode !== 'explore')}
            paper={paper}
          />
        </Pressable>
        <BoardStamps solved={s.status === 'solved' && mode !== 'explore'} sample={problem.builtin} />
      </View>

      <Text style={[styles.status, s.status === 'solved' && phase === 'play' && { color: LEVEL_COLORS.green }]}>
        {status}
      </Text>
      {learn.note ? <Text style={styles.sub}>{learn.note}</Text> : null}
      {asking ? <RatingPrompt onRate={rate} /> : null}
      {s.message || engine.comment() ? <Text style={styles.comment}>{s.message || engine.comment()}</Text> : null}

      {treeLayout ? (
        <>
          <TreeView layout={treeLayout} current={s.node} onSelect={jumpTo} />
          {Platform.OS === 'web' ? (
            <Text style={styles.sub}>← → step through the moves; tap a move to go there.</Text>
          ) : null}
        </>
      ) : null}

      {engine.diagramStage ? (
        <DiagramControls
          kind={diagramKind}
          onKind={setDiagramKind}
          placed={engine.diagramCount.placed}
          onCheck={checkEyes}
        />
      ) : null}

      <View style={styles.row}>
        {looking && !asking && rating === null ? <Btn label="Done" onPress={paperDone} /> : null}
        {phase === 'mark' ? <Btn label="Submit choices" onPress={submit} disabled={engine.marks.length === 0} /> : null}
        {learn.dotted ? <Btn label="I can take it from here" onPress={learn.takeOver} /> : null}
        {paper || fresh ? null : (
          <Btn
            label="Undo"
            onPress={() => {
              engine.undo();
              force();
            }}
            disabled={!engine.canUndo}
          />
        )}
        {canHint && !learn.dotted ? (
          <HintButton left={hint.left} busy={engine.replyPending} onAsk={hint.ask} onEdit={onEdit} />
        ) : null}
        {session || skillbuilder || fresh ? null : <Btn label="Restart" onPress={restart} />}
        {onJosekiChange && mode !== 'explore' ? (
          <Btn
            label={joseki ? 'Joseki mode: on' : 'Joseki mode: off'}
            kind={joseki ? 'solid' : 'ghost'}
            accessibilityLabel={joseki ? 'Joseki mode on' : 'Joseki mode off'}
            onPress={() => {
              if (side === 'second') resetSides();
              onJosekiChange(!joseki);
            }}
          />
        ) : null}
        <MoreActions onBroken={(browse ?? session ?? fresh)?.onBroken} />
        {sidePending ? <Btn label="Other side ›" onPress={otherSide} /> : null}
        {mode === 'explore' ? (
          <ExploreButtons
            canForward={engine.canForward}
            onForward={stepForward}
            onSplit={onSplit ? split : undefined}
            canSplit={!!s.node && canSplitAt(engine.root, s.node)}
            onPass={() => {
              engine.pass();
              force();
            }}
            showBook={showBook}
            onToggleBook={() => setShowBook((v) => !v)}
          />
        ) : null}
        {session || fresh ? (
          <SessionButtons
            done={paper ? rating !== null : s.status === 'solved'}
            sidePending={sidePending}
            isLast={(session ?? fresh)!.isLast}
            onNext={() => (session ?? fresh)!.onNext()}
            onSkip={() => (session ?? fresh)!.onSkip()}
          />
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = themed(() => ({
  wrap: { padding: 12, alignItems: 'center', gap: 10 },
  sub: { color: theme.muted, fontSize: 13 },
  boardBox: { borderRadius: 8, borderWidth: 3, borderColor: 'transparent' },
  wrong: { borderColor: LEVEL_COLORS.red },
  armed: { borderColor: theme.accent },
  status: { color: theme.text, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  comment: { color: theme.text, fontSize: 15, maxWidth: 560, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
  skill: { width: '100%', maxWidth: 560, paddingHorizontal: 12 },
}));
