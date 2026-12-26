import { Platform } from 'react-native';
import { OGS_URL, OgsError, whoAmI } from '../ogs/api';
import {
  APP_STATE_PREFIX,
  type OgsSession,
  authorizeUrl,
  codeFromRedirect,
  parseSession,
  sessionFromToken,
  tokenForm,
} from '../ogs/oauth';
import { ogsFetch } from './ogsFetch';
import {
  OGS_CLIENT_ID,
  OGS_SIGN_IN_READY,
  challengeFor,
  clearSession,
  loadSession,
  openLogin,
  ogsRedirectUri,
  randomToken,
  saveSession,
} from './ogsPlatform';

export type { OgsSession };

/**
 * Signing in to OGS (online-go.com) from the web build and from the Android app: OAuth2 authorization code with PKCE, which
 * needs only a public client id (no secret; register the app at https://online-go.com/oauth2/applications/ as a public client,
 * with the redirect address `<the web app's address>/ogs-callback`). The id is set when the app is built
 * (`EXPO_PUBLIC_OGS_CLIENT_ID`); without it Importing from OGS still works (reading puzzles needs no account) but Send to OGS
 * is hidden.
 *
 * The web goes to OGS in its own tab and OGS sends it back to its page. The Android app opens OGS in the browser and OGS
 * sends the player back to the same web page, which opens the app again with the answer (OGS takes only https addresses; see
 * `appLinkFor` in src/ogs/oauth.ts). What differs between the two (random numbers, where the token is kept) is in `ogsPlatform`.
 *
 * The player signs in with the OGS account they already have: OGS shows its own sign-in page (and skips it when they are already
 * signed in to OGS in this browser), so the app never sees an OGS password. The access token lasts 30 days. It is kept on this
 * device (the browser's local storage, or the Android keystore) until it runs out or the player signs out, so they are not sent
 * to OGS again for every visit; it is only ever sent to online-go.com in an Authorization header, and signing out revokes it.
 */
export { OGS_CLIENT_ID, ogsRedirectUri };
export const ogsAvailable = OGS_SIGN_IN_READY;

const PENDING = 'ogs.pkce';

export const ogsSession = (): OgsSession | null => parseSession(loadSession(), Date.now());

/**
 * Go to OGS to sign in. On the web the player comes back to `/ogs-callback` (the page loads again, so this returns null). In the
 * app this opens the browser and returns the new session, or null when the player closed it.
 */
export async function startOgsLogin(): Promise<OgsSession | null> {
  const verifier = randomToken();
  const web = Platform.OS === 'web';
  const state = (web ? '' : APP_STATE_PREFIX) + randomToken();
  const url = authorizeUrl({
    base: OGS_URL,
    clientId: OGS_CLIENT_ID,
    redirectUri: ogsRedirectUri(),
    state,
    challenge: await challengeFor(verifier),
  });
  if (web) {
    sessionStorage.setItem(PENDING, JSON.stringify({ verifier, state }));
    window.location.assign(url);
    return null;
  }
  const back = await openLogin(url);
  return back ? completeLogin(codeFromRedirect(back, state), verifier) : null;
}

/** The player came back from OGS (`search` is the address's query): check it, trade the code for a token and keep it. */
export async function finishOgsLogin(search: string): Promise<OgsSession> {
  const saved = (() => {
    try {
      return JSON.parse(sessionStorage.getItem(PENDING) ?? 'null') as { verifier: string; state: string } | null;
    } catch {
      return null;
    }
  })();
  sessionStorage.removeItem(PENDING);
  const code = codeFromRedirect(search, saved?.state);
  // the page was reloaded or the sign-in was started somewhere else: there is nothing to finish
  if (!saved) throw new Error('The OGS sign-in did not match. Try again');
  return completeLogin(code, saved.verifier);
}

async function completeLogin(code: string, verifier: string): Promise<OgsSession> {
  let res: Response;
  try {
    res = await fetch(`${OGS_URL}/oauth2/token/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: tokenForm({ code, redirectUri: ogsRedirectUri(), clientId: OGS_CLIENT_ID, verifier }),
    });
  } catch (e) {
    throw new OgsError('Could not reach OGS (are you online?)', undefined, e);
  }
  const body = (await res.json().catch(() => ({}))) as { access_token?: unknown; expires_in?: unknown };
  if (!res.ok) throw new Error('OGS did not give a sign-in. Try again');
  const username = await whoAmI(ogsFetch, String(body.access_token));
  const session = sessionFromToken(body, username, Date.now());
  saveSession(JSON.stringify(session));
  return session;
}

/** Forget the sign-in, and ask OGS to end it too (if that fails the token still runs out by itself). */
export async function signOutOgs(): Promise<void> {
  const s = ogsSession();
  clearSession();
  if (!s) return;
  try {
    await ogsFetch(`${OGS_URL}/oauth2/revoke_token/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: s.token, client_id: OGS_CLIENT_ID }),
    });
  } catch {
    // offline: nothing more to do
  }
}
