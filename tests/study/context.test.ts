import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { StudyContext } from '../../src/domain/study/context';

/**
 * The point of StudyContext is what cannot be written. The `@ts-expect-error` lines fail `npm run typecheck` if one of
 * these combinations ever becomes legal, so this file is checked by the type checker; the runtime part only keeps the
 * test runner from calling the file empty.
 */
const none = () => {};

describe('StudyContext', () => {
  it('allows the four ways of studying a puzzle', () => {
    const all: StudyContext[] = [
      { kind: 'browse', onModeChange: none, onFlipLock: none, joseki: false, onJosekiChange: none },
      {
        kind: 'session',
        position: 1,
        total: 3,
        isLast: false,
        onResult: none,
        onNext: none,
        onSkip: none,
        joseki: false,
        onJosekiChange: none,
      },
      { kind: 'skillbuilder', onSolved: none },
      { kind: 'answer' },
    ];
    assert.deepEqual(
      all.map((c) => c.kind),
      ['browse', 'session', 'skillbuilder', 'answer'],
    );
  });

  it('does not allow a combination nobody meant', () => {
    const study = (c: StudyContext) => c;
    const session = {
      kind: 'session',
      position: 1,
      total: 1,
      isLast: true,
      onResult: none,
      onNext: none,
      onSkip: none,
    } as const;
    const made = [
      // @ts-expect-error a session does not switch modes
      study({ ...session, joseki: false, onJosekiChange: none, onModeChange: none }),
      // @ts-expect-error a Skillbuilder run has no joseki
      study({ kind: 'skillbuilder', onSolved: none, joseki: true }),
      // @ts-expect-error the answer after time is up offers nothing
      study({ kind: 'answer', onBroken: none }),
      // @ts-expect-error a session must say where it is
      study({ kind: 'session', onResult: none }),
    ];
    assert.equal(made.length, 4);
  });
});
