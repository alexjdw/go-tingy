import { useEffect, useRef, useState } from 'react';
import { isQuestion } from '../core/quiz/quiz';
import { duplicateKey } from '../core/sgf/importer';
import type { Problem } from '../core/sgf/problem';
import type { OgsLink } from '../ogs/api';
import { downloadFromOgs } from '../ogs/download';
import { type SharePuzzle, type Shared, collectionLink, shareCollection } from '../ogs/share';
import type { OgsSession } from './ogsAuth';
import { ogsFetch } from './ogsFetch';

/** What the player sees of the OGS work going on (or just finished) in the background. */
export interface OgsTask {
  /** an upload (sync) or a download (import) */
  kind: 'upload' | 'download';
  /** "Sync “Name”" or "Import from OGS" */
  title: string;
  done: number;
  total: number;
  status: 'running' | 'done' | 'stopped' | 'error';
  /** what happened, once it is over */
  message: string;
  /** the OGS collection's address, for an upload */
  link?: string;
  /** the error behind a task that failed, for the report */
  failure?: unknown;
}

/** The fraction (0 to 1) of the task that is done. */
export const taskFraction = (t: OgsTask) => (t.status === 'done' ? 1 : t.total > 0 ? Math.min(1, t.done / t.total) : 0);

interface Hooks {
  /** the player's own puzzles: what a download is compared with, and what an upload is made of */
  library: readonly Problem[];
  /** puzzles are on OGS now: keep their ids */
  onSentMany: (sent: Shared[]) => void;
  /** puzzles came from OGS: add them to the library */
  onImported: (items: Problem[]) => Promise<void>;
}

/**
 * Syncing a collection to OGS and importing from it run in the background, one at a time: the player carries on with the app
 * while the indicator (`OgsTaskBadge`) shows how far it is, and opens `OgsTaskStatus` for the result. The limits of
 * `src/ogs/limiter.ts` make both slow.
 */
export function useOgsTask(h: Hooks) {
  const [task, setTask] = useState<OgsTask | null>(null);
  const stopping = useRef(false);
  const running = useRef(false);
  // the work outlives the screen that started it, so it reads the newest library when it ends
  const latest = useRef(h);
  useEffect(() => {
    latest.current = h;
  });

  // closing or reloading the page now would stop the work half way: the browser asks first
  const busy = task?.status === 'running';
  useEffect(() => {
    if (!busy || typeof window === 'undefined') return;
    const ask = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [busy]);

  const update = (patch: Partial<OgsTask>) => setTask((t) => (t ? { ...t, ...patch } : t));
  const begin = (first: OgsTask) => {
    if (running.current) return false;
    running.current = true;
    stopping.current = false;
    setTask(first);
    return true;
  };
  const end = (patch: Partial<OgsTask>) => {
    running.current = false;
    update(patch);
  };

  /** Send a collection's puzzles to OGS. False when another task is still running. */
  const sync = (name: string, puzzles: SharePuzzle[], session: OgsSession): boolean => {
    if (!begin({ kind: 'upload', title: `Sync “${name}” to OGS`, done: 0, total: 0, status: 'running', message: '' }))
      return false;
    void (async () => {
      try {
        const r = await shareCollection({
          f: ogsFetch,
          token: session.token,
          name,
          puzzles,
          onProgress: (done, total) => update({ done, total }),
          cancelled: () => stopping.current,
        });
        if (r.sent.length) latest.current.onSentMany(r.sent);
        const link = r.collectionId !== undefined ? collectionLink(r.collectionId) : undefined;
        const sent = `Sent ${r.sent.length} puzzle${r.sent.length === 1 ? '' : 's'}.`;
        if (r.error) end({ status: 'error', message: `${r.error}. ${sent}`, link, failure: r.failure });
        else if (r.stopped === 'cancelled')
          end({ status: 'stopped', message: `Stopped. ${sent} Sync again later to send the other ${r.left}.`, link });
        else end({ status: 'done', message: r.sent.length ? sent : 'Everything was on OGS already.', link });
      } catch (e) {
        // whatever went wrong, the task ends (it would stay "running" for good) and says what happened
        end({
          status: 'error',
          message: `Something went wrong while syncing: ${(e as Error)?.message ?? e}`,
          failure: e,
        });
      }
    })();
    return true;
  };

  /** Take a puzzle or collection from OGS into the library. False when another task is still running. */
  const download = (link: OgsLink, into: string | undefined, token?: string): boolean => {
    if (!begin({ kind: 'download', title: 'Import from OGS', done: 0, total: 0, status: 'running', message: '' }))
      return false;
    void (async () => {
      try {
        const r = await downloadFromOgs({
          f: ogsFetch,
          token,
          link,
          existing: new Set(latest.current.library.filter((p) => !isQuestion(p)).map((p) => duplicateKey(p.sgf))),
          into,
          onProgress: (done, total) => update({ done, total }),
          cancelled: () => stopping.current,
        });
        if (r.stopped) return end({ status: 'stopped', message: 'Stopped. Nothing was imported.' });
        if (r.problems.length) await latest.current.onImported(r.problems);
        const n = r.problems.length;
        const skipped = [
          r.duplicates ? `${r.duplicates} already in your library` : '',
          r.invalid ? `${r.invalid} could not be read` : '',
        ].filter(Boolean);
        const text = [
          n
            ? `Imported ${n} puzzle${n === 1 ? '' : 's'}${r.collection ? ` from “${r.collection}”` : ''}.`
            : 'Nothing new to import.',
          skipped.length ? `Left out: ${skipped.join(', ')}.` : '',
          ...r.notes.map((x) => `${x}.`),
        ];
        end({ status: 'done', message: text.filter(Boolean).join(' ') });
      } catch (e) {
        end({ status: 'error', message: (e as Error)?.message ?? 'Something went wrong', failure: e });
      }
    })();
    return true;
  };

  return {
    task,
    sync,
    download,
    /** ask a running task to stop after the request it is on */
    stop: () => {
      stopping.current = true;
    },
    /** forget a task that is over */
    dismiss: () => setTask((t) => (t?.status === 'running' ? t : null)),
  };
}
