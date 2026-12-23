import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import type { Problem } from '../core/sgf/problem';
import { appLinkFor } from '../ogs/oauth';
import { type Shared } from '../ogs/share';
import { OgsAppHandoff } from './components/OgsAppHandoff';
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
  /** the page OGS sent the player to, when the Android app started the sign-in: the link that opens the app again */
  const [handoff] = useState<string | null>(() =>
    Platform.OS === 'web' && addressRoute()?.name === 'ogsCallback' ? appLinkFor(window.location.search) : null,
  );

  /** Go to OGS to sign in. In the app this is back with the session (or null if closed); on the web the page reloads. */
  const signIn = () => {
    setError('');
    startOgsLogin()
      .then((s) => {
        if (!s) return;
        setUser(s.username);
        setAsking(null);
      })
      .catch((e: Error) => setError(e.message));
  };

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
          signIn,
          signOut: () => {
            void signOutOgs();
            setUser(null);
          },
        },
      }
    : {};

  // the page was opened by OGS after signing in (the address is read once, when the page loads): when the Android app started
  // it, open the app with the answer; otherwise finish the sign-in here
  useEffect(() => {
    if (handoff) window.location.assign(handoff);
    else if (Platform.OS === 'web' && addressRoute()?.name === 'ogsCallback') {
      finishOgsLogin(window.location.search)
        .then((s) => setUser(s.username))
        .catch((e: Error) => setError(e.message));
    }
  }, [handoff]);

  const session = ogsSession();
  const overlay = (
    <>
      <SignInPrompt action={asking} service="OGS" onSignIn={signIn} onClose={() => setAsking(null)} />
      <OgsAppHandoff link={handoff} />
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
