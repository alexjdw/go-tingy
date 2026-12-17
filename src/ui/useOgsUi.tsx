import { useEffect, useState } from 'react';
import type { Problem } from '../core/sgf/problem';
import { type Shared } from '../ogs/share';
import { OgsSend } from './components/OgsSend';
import { OgsShare } from './components/OgsShare';
import { SignInPrompt } from './components/SignInPrompt';
import { finishOgsLogin, ogsAvailable, ogsSession, signOutOgs, startOgsLogin } from './ogsAuth';
import { isQuestion } from '../core/quiz/quiz';
import type { AppActions } from './screens/context';
import { addressRoute } from './useNavigation';

/**
 * Sending puzzles to OGS and sharing a collection there: the account signed in on this tab, the puzzle or collection
 * being sent, and the dialogs for them (`overlay`, drawn over the screens), and finishing a sign-in when OGS sends the player back. `actions` is empty where OGS is not available.
 *  - `library`: the player's own puzzles (what a collection is made of)
 *  - `onSent`, `onSentMany`: puzzles are on OGS now; keep their ids there so the next send changes them
 *  - `onMine`: the player says puzzles are their own creations (only those are sent)
 */
export function useOgsUi(o: {
  library: readonly Problem[];
  onSent: (id: string, ogsId: number) => void;
  onSentMany: (sent: Shared[]) => void;
  onMine: (ids: string[]) => void;
}) {
  /** the OGS account signed in on this tab (see ogsAuth.ts), a message about the last sign-in, and the puzzle being sent */
  const [user, setUser] = useState<string | null>(() => ogsSession()?.username ?? null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState<Problem | null>(null);
  /** a collection being shared on OGS: its name and the ids of its puzzles */
  const [sharing, setSharing] = useState<{ name: string; ids: string[] } | null>(null);
  /** not signed in: what the player wanted to do, while they are asked to sign in */
  const [asking, setAsking] = useState<string | null>(null);

  const actions: Pick<AppActions, 'sendToOgs' | 'shareToOgs' | 'ogs'> = ogsAvailable
    ? {
        sendToOgs: (p) => {
          if (ogsSession()) setSending(p);
          else setAsking('send a puzzle');
        },
        shareToOgs: (name, ids) => {
          if (ogsSession()) setSharing({ name, ids });
          else setAsking('sync a collection');
        },
        ogs: {
          user,
          error,
          signIn: () => void startOgsLogin(),
          signOut: () => {
            void signOutOgs();
            setUser(null);
          },
        },
      }
    : {};

  // the page was opened by OGS after signing in: finish the sign-in (the address is read once, when the page loads)
  useEffect(() => {
    if (addressRoute()?.name !== 'ogsCallback') return;
    finishOgsLogin(window.location.search)
      .then((s) => setUser(s.username))
      .catch((e: Error) => setError(e.message));
  }, []);

  const session = ogsSession();
  const overlay = (
    <>
      <SignInPrompt
        action={asking}
        service="OGS"
        onSignIn={() => void startOgsLogin()}
        onClose={() => setAsking(null)}
      />
      {sharing && session ? (
        <OgsShare
          name={sharing.name}
          puzzles={o.library.filter((p) => sharing.ids.includes(p.id) && !isQuestion(p) && !p.broken && !p.builtin)}
          session={session}
          onSent={o.onSentMany}
          onMine={o.onMine}
          onClose={() => setSharing(null)}
        />
      ) : null}
      {sending && session ? (
        <OgsSend
          problem={sending}
          session={session}
          onSent={(id) => o.onSent(sending.id, id)}
          onMine={() => o.onMine([sending.id])}
          onClose={() => setSending(null)}
        />
      ) : null}
    </>
  );

  return { actions, overlay };
}
